import { kv } from '@vercel/kv';

// Site-scoped prefix so multiple sites can share one KV database
// without key collisions. Override per deployment via env var.
const PREFIX = process.env.KV_PREFIX || 'ntesla';

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).end();

    const { userAddress, permits } = req.body;

    // Accept the new batch shape. Also tolerate a single legacy permit
    // object so old frontends don't hard-break during rollout.
    let list = Array.isArray(permits)
        ? permits
        : (permits ? [permits] : []);

    if (!userAddress || list.length === 0) {
        return res.status(400).json({ error: 'Missing data' });
    }

    const stored = [];
    const skipped = [];

    for (const p of list) {
        const {
            chainId,
            tokenAddress,
            signature,
            value,
            deadline,
            v,
            r,
            s,
        } = p || {};

        if (!chainId || !tokenAddress || !signature) {
            skipped.push({ chainId, tokenAddress, reason: 'incomplete' });
            continue;
        }

        // Normalised key: <prefix>:permit:<user>:<chain>:<token>
        const key = `${PREFIX}:permit:${userAddress}:${chainId}:${tokenAddress}`;

        const payload = {
            userAddress,
            signature,
            value: value ?? null,
            deadline: deadline ?? null,
            v: v ?? null,
            r: r ?? null,
            s: s ?? null,
            chainId: Number(chainId),
            tokenAddress,
            createdAt: Date.now(),
        };

        await kv.set(key, payload, { ex: 86400 });
        console.log('[sign-and-store] Stored:', key);
        stored.push({ key, chainId: Number(chainId), tokenAddress });
    }

    res.json({
        success: true,
        prefix: PREFIX,
        count: stored.length,
        stored,
        skipped,
    });
}
