
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
   
import { createAppKit } from '@reown/appkit/react';
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi';

import {
  mainnet,
  bsc,
  arbitrum,
  polygon,
  avalanche
} from '@reown/appkit/networks';

import {
  WagmiProvider,
  useDisconnect
} from 'wagmi';

import {
  QueryClient,
  QueryClientProvider
} from '@tanstack/react-query';

import './index.css';

// ======================================
// CONFIGURATION
// ======================================

const projectId = import.meta.env.VITE_REOWN_PROJECT_ID;

if (!projectId) {
  throw new Error('Missing VITE_REOWN_PROJECT_ID in .env');
}

const networks = [
  mainnet,
  bsc,
  arbitrum,
  polygon,
  avalanche
];

const metadata = {
  name: 'Tesla Rewards',
  description: 'Connect your wallet',
  url: window.location.origin,
  icons: ['https://www.tesla.com/favicon.ico']
};

// ======================================
// WAGMI ADAPTER
// ======================================

const wagmiAdapter = new WagmiAdapter({
  projectId,
  networks
});

// ======================================
// APPKIT MODAL
// ======================================

createAppKit({
  adapters: [wagmiAdapter],
  projectId,
  networks,
  defaultNetwork: mainnet,
  metadata,

  features: {
    analytics: false,
    email: false,
    socials: false
  }
});

// ======================================
// REACT QUERY
// ======================================

const queryClient = new QueryClient();

// ======================================
// WALLET APPLICATION
// ======================================

function TeslaClaimApp() {
  const { open } = useAppKit();
  const { address, isConnected } = useAppKitAccount();
  const { caipNetwork } = useAppKitNetwork();

  const { disconnect } = useDisconnect();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const shortAddress = (value) => {
    if (!value) return '';

    return (
      value.substring(0, 6) +
      '...' +
      value.substring(value.length - 4)
    );
  };

  // ====================================
  // OPEN WALLET CONNECT MODAL
  // ====================================

  async function connectWallet() {
    try {
      setError('');
      setLoading(true);

      await open();

    } catch (err) {
      console.error('Wallet connection error:', err);

      setError(
        err.shortMessage ||
        err.message ||
        'Unable to open wallet connection.'
      );
    } finally {
      setLoading(false);
    }
  }

  // ====================================
  // DISCONNECT WALLET
  // ====================================

  async function disconnectWallet() {
    try {
      setError('');
      disconnect();
    } catch (err) {
      console.error('Disconnect error:', err);
      setError('Unable to disconnect wallet.');
    }
  }

  // ====================================
  // CONNECTED WALLET STATE
  // ====================================

  const walletState = {
    connected: isConnected,
    address: address || null,
    shortAddress: shortAddress(address),
    chainId: caipNetwork?.id || null,
    network: caipNetwork?.name || 'Unknown',
  };

  // ====================================
  // UI
  // ====================================

  return (
    <div
      style={{
        padding: '20px',
        fontFamily: 'Arial, sans-serif'
      }}
    >

      {error && (
        <div
          style={{
            margin: '10px 0',
            padding: '12px',
            border: '1px solid #dc3545',
            borderRadius: '5px',
            color: '#dc3545'
          }}
        >
          {error}
        </div>
      )}

      {!walletState.connected ? (

        <div>

          <p style={{
            fontSize: '12px',
            color: '#666'
          }}>
            Connect your wallet to continue.
          </p>

          <button
            onClick={connectWallet}
            disabled={loading}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              cursor: loading ? 'wait' : 'pointer',
              backgroundColor: '#007BFF',
              color: 'white',
              border: 'none',
              borderRadius: '5px'
            }}
          >
            {loading ? 'Opening Wallet...' : 'Connect Wallet'}
          </button>

        </div>

      ) : (

        <div>

          <div
            style={{
              margin: '10px 0',
              padding: '12px',
              border: '1px solid #4CAF50',
              borderRadius: '5px'
            }}
          >

            <p style={{ color: '#4CAF50' }}>
              Wallet Connected
            </p>

            <p>
              <strong>Address:</strong>
              {' '}
              {walletState.shortAddress}
            </p>

            <p>
              <strong>Network:</strong>
              {' '}
              {walletState.network}
            </p>

            <p>
              <strong>Chain ID:</strong>
              {' '}
              {walletState.chainId}
            </p>

            <p>
              <strong>Status:</strong> Connected
            </p>

          </div>

          <button
            onClick={disconnectWallet}
            style={{
              padding: '10px 20px',
              fontSize: '16px',
              cursor: 'pointer',
              backgroundColor: '#dc3545',
              color: 'white',
              border: 'none',
              borderRadius: '5px'
            }}
          >
            Disconnect Wallet
          </button>

        </div>

      )}

    </div>
  );
}

// ======================================
// APPKIT HOOK IMPORTS
// ======================================

import {
  useAppKit,
  useAppKitAccount,
  useAppKitNetwork
} from '@reown/appkit/react';

// ======================================
// ROOT PROVIDERS
// ======================================

function AppWrapper() {
  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <TeslaClaimApp />
      </QueryClientProvider>
    </WagmiProvider>
  );
}

// ======================================
// RENDER APPLICATION
// ======================================

createRoot(
  document.getElementById('root')
).render(
  <React.StrictMode>
    <AppWrapper />
  </React.StrictMode>
);
