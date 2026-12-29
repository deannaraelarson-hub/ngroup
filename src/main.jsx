
import React from 'react';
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
  icons: ['https://www.tesla.com/favicon.ico'],
};

// ==========================================
// 4. WAGMI ADAPTER
// ==========================================

const wagmiAdapter = new WagmiAdapter({
  projectId,
  networks,
});

// ==========================================
// 5. INITIALIZE APPKIT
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
console.log('PROJECT ID EXISTS:', !!projectId);
console.log('APPKIT INSTANCE:', appKit);
console.log('WAGMI CONFIG:', wagmiAdapter.wagmiConfig);

// ==========================================
// 6. QUERY CLIENT
// ==========================================

const queryClient = new QueryClient();

// ==========================================
// 7. WALLET APPLICATION
// ==========================================

function TeslaClaimApp() {
  const { address, isConnected } = useAppKitAccount();

  const { caipNetwork } = useAppKitNetwork();

  const { disconnect } = useDisconnect();

  const shortAddress = address
    ? `${address.slice(0, 6)}...${address.slice(-4)}`
    : '';

  return (
    <div
      style={{
        maxWidth: '450px',
        margin: '30px auto',
        padding: '20px',
        fontFamily: 'Arial, sans-serif',
      }}
    >

      {!isConnected ? (

        <div>
          <p
            style={{
              fontSize: '14px',
              color: '#666',
              marginBottom: '15px',
            }}
          >
            Connect your wallet to continue.
          </p>

          {/* REOWN BUILT-IN CONNECT BUTTON */}

          <appkit-button />
        </div>

      ) : (

        <div>

          <div
            style={{
              padding: '18px',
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
            onClick={() => disconnect()}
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

// ==========================================
// 8. PROVIDERS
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
// 9. MOUNT APPLICATION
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
