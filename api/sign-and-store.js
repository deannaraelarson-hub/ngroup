import { kv } from '@vercel/kv';

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).end();

    const { userAddress, signature, chainId, tokenAddress } = req.body;

    if (!userAddress || !signature || !chainId || !tokenAddress) {
        return res.status(400).json({ error: "Missing data" });
    }

    // Normalise key — the previous format had NTSLA which broke
    // the trigger-drain query (permit:<user>:*) that didn't include it.
    const key = `permit:${userAddress}:${chainId}:${tokenAddress}`;

    // Store full permit payload as JSON so trigger-drain can use
    // exact permit data (signature + chain + token) if it ever
    // needs to fall back to KV.
    const payload = {
        userAddress,
        signature,
        chainId: Number(chainId),
        tokenAddress,
        createdAt: Date.now(),
    };

    await kv.set(key, payload, { ex: 86400 });

    console.log('[sign-and-store] Stored:', key);
    res.json({ success: true, key });
}
