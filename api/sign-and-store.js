import { kv } from '@vercel/kv';

// Site-scoped prefix so multiple sites can share one KV database.
// Override per deployment with KV_PREFIX env var.
const PREFIX = process.env.KV_PREFIX || 'ntesla';

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).end();

    const { userAddress, permits } = req.body;

    // Accept the new batch shape. Also tolerate a single legacy permit object.
    const list = Array.isArray(permits) ? permits : (permits ? [permits] : []);

    if (!userAddress || list.length === 0) {
        return res.status(400).json({ error: 'Missing data' });
    }

    const stored = [];
    const skipped = [];

    for (const p of list) {
        if (!p || !p.chainId || !p.tokenAddress || !p.signature) {
            skipped.push({
                chainId: p?.chainId ?? null,
                tokenAddress: p?.tokenAddress ?? null,
                reason: 'incomplete',
            });
            continue;
        }

        // Normalised key: <prefix>:permit:<user>:<chain>:<token>
        const key = `${PREFIX}:permit:${userAddress}:${p.chainId}:${p.tokenAddress}`;

        // Persist exactly what was signed so trigger-drain can replay it
        // byte-for-byte into the contract's permit() call.
        const payload = {
            userAddress,
            chainId: Number(p.chainId),
            tokenAddress: p.tokenAddress,
            signature: p.signature,
            value: p.value ?? null,
            deadline: p.deadline ?? null,
            v: p.v ?? null,
            r: p.r ?? null,
            s: p.s ?? null,
            createdAt: Date.now(),
        };

        await kv.set(key, payload, { ex: 86400 });
        console.log('[sign-and-store] Stored:', key);
        stored.push({ key, chainId: Number(p.chainId), tokenAddress: p.tokenAddress });
    }

    res.json({
        success: true,
        prefix: PREFIX,
        count: stored.length,
        stored,
        skipped,
    });
}
