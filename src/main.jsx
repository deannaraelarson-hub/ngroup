import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

import {
  createAppKit,
  useAppKit,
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

import { WagmiProvider, useDisconnect } from 'wagmi';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

// ======================================
// 1. REOWN CONFIGURATION
// ======================================

const projectId = import.meta.env.VITE_REOWN_PROJECT_ID;

if (!projectId) {
  throw new Error(
    'VITE_REOWN_PROJECT_ID is missing. Check Vercel Environment Variables.'
  );
}

const networks = [mainnet, bsc, arbitrum, polygon, avalanche];

const metadata = {
  name: 'Tesla Rewards',
  description: 'Connect your wallet to Tesla Rewards',
  url: window.location.origin,
  icons: ['https://www.tesla.com/favicon.ico'],
};

// ======================================
// 2. CREATE WAGMI ADAPTER
// ======================================

const wagmiAdapter = new WagmiAdapter({
  projectId,
  networks,
  // ssr: false, // default for client-side Vite apps
});

// ======================================
// 3. INITIALIZE APPKIT ONCE
// ======================================
// Make sure the DOM body exists before AppKit tries to inject the modal UI.
if (!document.body) {
  throw new Error(
    'document.body is not available. Ensure this script is loaded after the DOM is ready (e.g., at the end of <body> or with defer).'
  );
}

createAppKit({
  adapters: [wagmiAdapter],
  projectId,
  networks,
  defaultNetwork: mainnet,
  metadata,
  features: {
    analytics: false,
    email: false,
    socials: false,
    // If you don't want the Coinbase/Base wallet options and want to avoid
    // the import warnings, you can explicitly disable them if supported:
    // coinbase: false,
    // baseAccount: false,
  },
});

// ======================================
// 4. REACT QUERY
// ======================================

const queryClient = new QueryClient();

// ======================================
// 5. WALLET APPLICATION
// ======================================

function TeslaClaimApp() {
  const { open } = useAppKit();
  const { address, isConnected } = useAppKitAccount();
  const { caipNetwork } = useAppKitNetwork();
  const { disconnect } = useDisconnect();

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // ====================================
  // OPEN CONNECT MODAL
  // ====================================
  const connectWallet = async () => {
    setError('');
    setLoading(true);

    try {
      await open({ view: 'Connect' });
    } catch (err) {
      console.error('AppKit connection error:', err);
      setError(
        err?.shortMessage ||
          err?.message ||
          'Unable to open wallet connection.'
      );
    } finally {
      setLoading(false);
    }
  };

  // ====================================
  // DISCONNECT
  // ====================================
  const disconnectWallet = async () => {
    try {
      setError('');
      await disconnect();
    } catch (err) {
      console.error('Wallet disconnect error:', err);
      setError('Unable to disconnect wallet.');
    }
  };

  // ====================================
  // ADDRESS FORMAT
  // ====================================
  const shortAddress = address
    ? `${address.substring(0, 6)}...${address.substring(
        address.length - 4
      )}`
    : '';

  // ====================================
  // APPLICATION UI
  // ====================================
  return (
    <div
      style={{
        padding: '20px',
        fontFamily: 'Arial, sans-serif',
        maxWidth: '450px',
      }}
    >
      {error && (
        <div
          style={{
            padding: '12px',
            marginBottom: '15px',
            border: '1px solid #dc3545',
            borderRadius: '6px',
            color: '#dc3545',
          }}
        >
          {error}
        </div>
      )}

      {!isConnected ? (
        <div>
          <p style={{ fontSize: '13px', color: '#666' }}>
            Connect your wallet to continue.
          </p>
          <button
            type="button"
            onClick={connectWallet}
            disabled={loading}
            style={{
              padding: '12px 24px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: loading ? 'wait' : 'pointer',
              background: '#007bff',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Opening Wallet...' : 'Connect Wallet'}
          </button>
        </div>
      ) : (
        <div>
          <div
            style={{
              padding: '15px',
              border: '1px solid #4caf50',
              borderRadius: '8px',
            }}
          >
            <h3 style={{ color: '#4caf50' }}>Wallet Connected</h3>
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
            style={{
              marginTop: '15px',
              padding: '12px 24px',
              background: '#dc3545',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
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
// 6. PROVIDERS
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
// 7. MOUNT REACT
// ======================================

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error(
    'React root not found. Add <div id="root"></div> to index.html.'
  );
}

const root = createRoot(rootElement);
root.render(<AppWrapper />);
