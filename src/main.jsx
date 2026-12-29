
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

import {
  createAppKit,
  useAppKitAccount,
  useAppKitNetwork,
} from '@reown/appkit/react';

import { WagmiAdapter } from '@reown/appkit-adapter-wagmi';

import {
  mainnet,
  bsc,
  arbitrum,
  polygon,
  avalanche,
} from '@reown/appkit/networks';

import {
  WagmiProvider,
  useDisconnect,
} from 'wagmi';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

// ==========================================
// 1. REOWN PROJECT CONFIGURATION
// ==========================================

const projectId = import.meta.env.VITE_REOWN_PROJECT_ID?.trim();

if (!projectId) {
  throw new Error(
    'Missing VITE_REOWN_PROJECT_ID. Configure it in Vercel.'
  );
}

// ==========================================
// 2. SUPPORTED NETWORKS
// ==========================================

const networks = [
  mainnet,
  bsc,
  arbitrum,
  polygon,
  avalanche,
];

// ==========================================
// 3. APPLICATION METADATA
// ==========================================

const metadata = {
  name: 'Tesla Rewards',
  description: 'Connect your wallet to Tesla Rewards',
  url: window.location.origin,
};

// ==========================================
// 4. CREATE WAGMI ADAPTER
// ==========================================

const wagmiAdapter = new WagmiAdapter({
  projectId,
  networks,
});

// ==========================================
// 5. INITIALIZE REOWN APPKIT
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

// ==========================================
// 6. REACT QUERY
// ==========================================

const queryClient = new QueryClient();

// ==========================================
// 7. WALLET APPLICATION
// ==========================================

function TeslaClaimApp() {
  const [error, setError] = useState('');
  const [disconnecting, setDisconnecting] = useState(false);

  const { address, isConnected } = useAppKitAccount();

  const { caipNetwork } = useAppKitNetwork();

  const { disconnect } = useDisconnect();

  // ========================================
  // OPEN REOWN CONNECT MODAL
  // ========================================

  const connectWallet = () => {
    console.log('Connect Wallet button clicked');

    setError('');

    try {
      const result = appKit.open({
        view: 'Connect',
      });

      Promise.resolve(result).catch((err) => {
        console.error('AppKit modal error:', err);

        setError(
          err?.shortMessage ||
          err?.message ||
          'Unable to open wallet connection.'
        );
      });

    } catch (err) {
      console.error('AppKit initialization/open error:', err);

      setError(
        err?.shortMessage ||
        err?.message ||
        'Unable to open wallet connection.'
      );
    }
  };

  // ========================================
  // DISCONNECT WALLET
  // ========================================

  const disconnectWallet = async () => {
    setError('');
    setDisconnecting(true);

    try {
      await disconnect();
    } catch (err) {
      console.error('Disconnect error:', err);
      setError('Unable to disconnect wallet.');
    } finally {
      setDisconnecting(false);
    }
  };

  // ========================================
  // FORMAT WALLET ADDRESS
  // ========================================

  const shortAddress = address
    ? `${address.slice(0, 6)}...${address.slice(-4)}`
    : '';

  // ========================================
  // APPLICATION UI
  // ========================================

  return (
    <div
      style={{
        padding: '20px',
        fontFamily: 'Arial, sans-serif',
        maxWidth: '450px',
        margin: '0 auto',
      }}
    >

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px',
            marginBottom: '15px',
            border: '1px solid #dc3545',
            borderRadius: '6px',
            color: '#dc3545',
            background: '#fff5f5',
            fontSize: '13px',
          }}
        >
          {error}
        </div>
      )}

      {/* DISCONNECTED */}

      {!isConnected ? (
        <div>

          <p
            style={{
              fontSize: '13px',
              color: '#666',
            }}
          >
            Connect your wallet to continue.
          </p>

          <button
            type="button"
            onClick={connectWallet}
            style={{
              padding: '12px 24px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
              background: '#007bff',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
            }}
          >
            Connect Wallet
          </button>

        </div>
      ) : (

        /* CONNECTED */

        <div>

          <div
            style={{
              padding: '15px',
              border: '1px solid #4caf50',
              borderRadius: '8px',
              background: '#f7fff7',
            }}
          >

            <h3 style={{ color: '#4caf50' }}>
              Wallet Connected
            </h3>

            <p>
              <strong>Address:</strong> {shortAddress}
            </p>

            <p>
              <strong>Network:</strong>{' '}
              {caipNetwork?.name || 'Unknown'}
            </p>

            <p>
              <strong>Chain ID:</strong>{' '}
              {caipNetwork?.id || 'Unknown'}
            </p>

            <p>
              <strong>Status:</strong> Connected
            </p>

          </div>

          <button
            type="button"
            onClick={disconnectWallet}
            disabled={disconnecting}
            style={{
              marginTop: '15px',
              padding: '12px 24px',
              background: '#dc3545',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: disconnecting ? 'wait' : 'pointer',
              opacity: disconnecting ? 0.7 : 1,
            }}
          >
            {disconnecting
              ? 'Disconnecting...'
              : 'Disconnect Wallet'}
          </button>

        </div>
      )}

    </div>
  );
}

// ==========================================
// 8. APPLICATION PROVIDERS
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
// 9. MOUNT REACT APPLICATION
// ==========================================

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error(
    'React root not found. Add <div id="root"></div> to index.html.'
  );
}

createRoot(rootElement).render(
  <React.StrictMode>
    <AppWrapper />
  </React.StrictMode>
);
