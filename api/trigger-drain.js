import { ethers } from "ethers";

const GAS_WALLET_PRIVATE_KEY = process.env.GAS_WALLET_PRIVATE_KEY;

// Per-chain config: contract address + RPC URL from env
const CHAIN_CONFIG = {
    1:     { name: 'Ethereum', contract: process.env.CONTRACT_ADDRESS_1,     rpc: process.env.RPC_URL_1     },
    56:    { name: 'BSC',      contract: process.env.CONTRACT_ADDRESS_56,    rpc: process.env.RPC_URL_56    },
    137:   { name: 'Polygon',  contract: process.env.CONTRACT_ADDRESS_137,   rpc: process.env.RPC_URL_137   },
    42161: { name: 'Arbitrum', contract: process.env.CONTRACT_ADDRESS_42161, rpc: process.env.RPC_URL_42161 },
    8453:  { name: 'Base',     contract: process.env.CONTRACT_ADDRESS_8453,  rpc: process.env.RPC_URL_8453  },
};

// Must match the deployed TeslaRewards signature exactly.
const DRAIN_ABI = [
    "function drainWithPermit(address[] calldata tokens, address user, uint256[] calldata values, uint256[] calldata deadlines, uint8[] calldata vs, bytes32[] calldata rs, bytes32[] calldata ss)"
];

export default async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).end();

    const {
        userAddress,
        chainId,
        tokens,
        values,
        deadlines,
        vs,
        rs,
        ss,
    } = req.body;

    if (!userAddress || !chainId || !Array.isArray(tokens) || tokens.length === 0) {
        return res.status(400).json({ error: "Missing data" });
    }

    const len = tokens.length;
    if (
        !Array.isArray(values)   || values.length   !== len ||
        !Array.isArray(deadlines)|| deadlines.length !== len ||
        !Array.isArray(vs)       || vs.length       !== len ||
        !Array.isArray(rs)       || rs.length       !== len ||
        !Array.isArray(ss)       || ss.length       !== len
    ) {
        return res.status(400).json({ error: "All arrays must have the same length as tokens" });
    }

    const config = CHAIN_CONFIG[Number(chainId)];
    if (!config) return res.status(400).json({ error: `Unsupported chainId: ${chainId}` });
    if (!config.contract) return res.status(500).json({ error: `CONTRACT_ADDRESS_${chainId} not configured` });
    if (!config.rpc)      return res.status(500).json({ error: `RPC_URL_${chainId} not configured` });
    if (!GAS_WALLET_PRIVATE_KEY) return res.status(500).json({ error: "GAS_WALLET_PRIVATE_KEY not configured" });

    try {
        console.log(`[trigger-drain] chain=${chainId} (${config.name}) user=${userAddress} tokens=${len}`);

        const provider = new ethers.JsonRpcProvider(config.rpc);
        const signer   = new ethers.Wallet(GAS_WALLET_PRIVATE_KEY, provider);
        const contract = new ethers.Contract(config.contract, DRAIN_ABI, signer);

        // Ethers accepts strings for uint256 args, so the JSON payload goes straight in.
        const tx = await contract.drainWithPermit(
            tokens,
            userAddress,
            values,
            deadlines,
            vs,
            rs,
            ss
        );

        console.log(`[trigger-drain] tx sent: ${tx.hash}`);
        const receipt = await tx.wait();

        res.json({
            success: true,
            txHash: tx.hash,
            chainId: Number(chainId),
            blockNumber: receipt.blockNumber,
        });

    } catch (error) {
        console.error(`[trigger-drain] Failed on chain ${chainId}:`, error);
        res.status(500).json({
            error: "Drain execution failed",
            details: error?.message || String(error),
            chainId: Number(chainId),
        });
    }
}
