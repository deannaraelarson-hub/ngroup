// api/visit.js
// Server-side visitor analysis. Grabs real IP from request headers, resolves geo,
// scores bot-likelihood, then forwards the message to your EXISTING /api/telegram.

const BOT_UA_RE =
  /(bot|crawler|crawl|spider|slurp|semrush|ahrefs|petal|yandex|baiduspider|googlebot|bingbot|duckduckbot|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot|discordbot|applebot|headlesschrome|phantomjs|slimerjs|casperjs|selenium|puppeteer|playwright|nightmare|jsdom|node\.js|curl|wget|python|go-http|java\/|okhttp|axios|postman|insomnia|libwww|scrapy)/i;

/* ---------------------------------------------------------------- IP ---- */
function getClientIP(req) {
  const h = req.headers || {};
  if (h['cf-connecting-ip']) return h['cf-connecting-ip'].trim();
  if (h['x-real-ip']) return h['x-real-ip'].trim();
  if (h['x-forwarded-for']) {
    const first = String(h['x-forwarded-for']).split(',')[0].trim();
    if (first) return first;
  }
  const sock = req.socket && req.socket.remoteAddress;
  return sock ? sock.replace(/^::ffff:/, '') : null;
}

function isPrivateIP(ip) {
  return /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|::1|fe80:|fc|fd)/i.test(ip || '');
}

/* --------------------------------------------------------------- GEO ---- */
async function lookupGeo(ip) {
  // Primary: ipwho.is (gives geo + security flags: proxy/vpn/tor/hosting)
  try {
    const r = await fetch(`https://ipwho.is/${ip}?security=1`, {
      signal: AbortSignal.timeout(4000),
    });
    const d = await r.json();
    if (d && d.success !== false) {
      return {
        city: d.city || null,
        region: d.region || null,
        country: d.country || null,
        countryCode: d.country_code || null,
        timezone: (d.timezone && d.timezone.id) || null,
        isp: (d.connection && (d.connection.isp || d.connection.org)) || null,
        asn: d.connection && d.connection.asn ? 'AS' + d.connection.asn : null,
        security: d.security || {},
      };
    }
  } catch (e) {
    console.warn('[visit] ipwho.is failed:', e.message);
  }

  // Fallback: ipapi.co
  try {
    const r = await fetch(`https://ipapi.co/${ip}/json/`, {
      signal: AbortSignal.timeout(4000),
    });
    const d = await r.json();
    if (d && !d.error) {
      return {
        city: d.city || null,
        region: d.region || null,
        country: d.country_name || null,
        countryCode: d.country_code || null,
        timezone: d.timezone || null,
        isp: d.org || null,
        asn: d.asn || null,
        security: {},
      };
    }
  } catch (e) {
    console.warn('[visit] ipapi.co failed:', e.message);
  }

  return {
    city: null, region: null, country: null, countryCode: null,
    timezone: null, isp: null, asn: null, security: {},
  };
}

/* --------------------------------------------------------- BOT SCORING -- */
function analyzeBot(req, client, geo, ip) {
  const ua = req.headers['user-agent'] || '';
  const signals = [];
  let score = 0;
  const add = (pts, label) => { score += pts; signals.push({ pts, label }); };

  /* Server-side signals (client can't hide these) */
  const botMatch = ua.match(BOT_UA_RE);
  if (botMatch) add(50, `Bot UA keyword: "${botMatch[1]}"`);
  if (/HeadlessChrome/i.test(ua)) add(60, 'HeadlessChrome UA');
  if (!ua) add(40, 'Missing User-Agent');

  if (!req.headers['accept-language']) add(15, 'Missing Accept-Language');
  const accept = req.headers['accept'] || '';
  if (!accept || !/text\/html|application\/xhtml/.test(accept)) {
    add(10, 'Unexpected Accept header');
  }
  if (!req.headers['sec-fetch-site'] && !req.headers['sec-fetch-mode']) {
    add(8, 'No Sec-Fetch-* headers');
  }
  if (/Chrome\//.test(ua) && !/Edg|OPR|CriOS/.test(ua)) {
    if (!req.headers['sec-ch-ua']) add(10, 'Chrome UA but no sec-ch-ua');
  }

  /* IP intelligence */
  const sec = geo.security || {};
  if (sec.proxy) add(25, 'IP flagged as proxy');
  if (sec.vpn) add(30, 'IP flagged as VPN');
  if (sec.tor) add(50, 'IP is Tor exit node');
  if (sec.hosting) add(20, 'IP is datacenter/hosting');
  if (sec.crawler) add(45, 'IP flagged as crawler');
  if (ip && isPrivateIP(ip)) add(5, 'Private IP');

  /* Client-supplied signals */
  if (client.webdriver === true) add(60, 'navigator.webdriver = true');

  const [sw, sh] = String(client.screen || '0x0').split('x').map(Number);
  if (!sw || !sh) add(25, 'Screen size 0x0');

  if (client.tz && geo.timezone &&
      client.tz.toLowerCase() !== geo.timezone.toLowerCase()) {
    add(20, `TZ mismatch (browser=${client.tz} vs ip=${geo.timezone})`);
  }

  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  if (mobileUA && client.touch === false) add(15, 'Mobile UA but no touch');

  score = Math.max(0, Math.min(100, score));

  let verdict;
  if (score >= 60)      verdict = { key: 'BOT',        emoji: '🤖', label: 'BOT' };
  else if (score >= 30) verdict = { key: 'LIKELY_BOT', emoji: '🕷️', label: 'LIKELY BOT' };
  else if (score >= 12) verdict = { key: 'SUSPICIOUS', emoji: '⚠️', label: 'SUSPICIOUS' };
  else                  verdict = { key: 'HUMAN',      emoji: '✅', label: 'HUMAN' };

  return { score, verdict, signals };
}

/* ----------------------------------------------------------- MESSAGE ---- */
function esc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function parseUA(ua) {
  const r = { os: 'Unknown', browser: 'Unknown', device: 'Desktop' };
  if (/Windows NT 10/.test(ua)) r.os = 'Windows 10/11';
  else if (/Windows/.test(ua)) r.os = 'Windows';
  else if (/Mac OS X/.test(ua)) r.os = 'macOS';
  else if (/Android/.test(ua)) r.os = 'Android';
  else if (/iPhone|iPad|iPod/.test(ua)) r.os = 'iOS';
  else if (/Linux/.test(ua)) r.os = 'Linux';

  let m;
  if ((m = ua.match(/Edg\/([\d.]+)/))) r.browser = 'Edge ' + m[1].split('.')[0];
  else if ((m = ua.match(/OPR\/([\d.]+)/))) r.browser = 'Opera ' + m[1].split('.')[0];
  else if ((m = ua.match(/Firefox\/([\d.]+)/))) r.browser = 'Firefox ' + m[1].split('.')[0];
  else if ((m = ua.match(/Chrome\/([\d.]+)/))) r.browser = 'Chrome ' + m[1].split('.')[0];
  else if ((m = ua.match(/Version\/([\d.]+).*Safari/))) r.browser = 'Safari ' + m[1].split('.')[0];

  if (/iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))) r.device = 'Tablet';
  else if (/Mobi|iPhone|iPod|Android/.test(ua)) r.device = 'Mobile';
  return r;
}

function formatMessage({ ip, geo, req, client, analysis }) {
  const ua = req.headers['user-agent'] || '';
  const uaInfo = parseUA(ua);
  const v = analysis.verdict;
  const L = [];
  const p = (s) => L.push(s);

  p(`🛰️ <b>VISITOR</b> · ${v.emoji} <b>${esc(v.label)}</b> (${analysis.score}/100)`);
  p('━━━━━━━━━━━━━━━━━━━━━');
  p(`🌐 IP: <code>${esc(ip || 'Unknown')}</code>`);

  const loc = [geo.city, geo.region, geo.country].filter(Boolean).join(', ');
  p(`📍 ${esc(loc || 'Unknown')}${geo.countryCode ? ' (' + esc(geo.countryCode) + ')' : ''}`);

  if (geo.isp || geo.asn) p(`🏢 ${esc([geo.isp, geo.asn].filter(Boolean).join(' · '))}`);

  if (geo.timezone) {
    const tzFlag = client.tz
      ? (client.tz.toLowerCase() === geo.timezone.toLowerCase() ? ' ✅' : ' ⚠️ mismatch')
      : '';
    p(`🏳️ TZ: ${esc(geo.timezone)}${tzFlag}`);
  }

  p('');
  p(`🖥️ ${esc(uaInfo.device)} · ${esc(uaInfo.browser)} · ${esc(uaInfo.os)}`);

  if (client.screen) {
    p(`📱 ${esc(client.screen)}${client.cores ? ' · ' + client.cores + 'c' : ''}${client.touch ? ' · touch' : ''}`);
  }
  if (client.lang) p(`🗣️ ${esc(client.lang)}`);
  p(`🎯 webdriver: ${client.webdriver ? 'YES' : 'no'}`);

  if (analysis.signals.length) {
    p('');
    p('🚨 <b>Signals:</b>');
    for (const s of analysis.signals.slice(0, 6)) {
      p(`• <b>+${s.pts}</b> ${esc(s.label)}`);
    }
  }

  p('');
  p(`📄 ${esc(req.headers.referer || 'direct')} → ${esc((client.url || '').split('?')[0])}`);
  p(`⏰ ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`);

  let msg = L.join('\n');
  if (msg.length > 3900) msg = msg.slice(0, 3860) + '\n…<i>(truncated)</i>';
  return msg;
}

/* ----------------------------------------- FORWARD TO /api/telegram ----- */
async function forwardToTelegram(req, message) {
  // Build absolute URL to the existing /api/telegram endpoint
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const base = process.env.PUBLIC_BASE_URL || `${proto}://${host}`;
  const url = `${base}/api/telegram`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.warn('[visit] /api/telegram failed:', res.status, detail);
      return false;
    }
    return true;
  } catch (e) {
    console.warn('[visit] forward error:', e.message);
    return false;
  }
}

/* ------------------------------------------------------------ HANDLER -- */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }

  try {
    const ip = getClientIP(req);
    if (!ip) return res.status(400).json({ error: 'No client IP' });

    const client = req.body || {};
    const geo = await lookupGeo(ip);
    const analysis = analyzeBot(req, client, geo, ip);

    const message = formatMessage({ ip, geo, req, client, analysis });
    const sent = await forwardToTelegram(req, message);

    console.log(`[visit] ${analysis.verdict.key} score=${analysis.score} ip=${ip} sent=${sent}`);

    return res.status(200).json({
      ok: true,
      verdict: analysis.verdict.key,
      score: analysis.score,
      sent,
    });
  } catch (e) {
    console.error('[visit] critical:', e);
    return res.status(500).json({ error: 'Internal error' });
  }
}