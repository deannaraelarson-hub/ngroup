
import React from 'react';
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
// 7. TEMPORARY CLICK DIAGNOSTIC
// ==========================================

document.addEventListener(
  'click',
  (event) => {
    console.log('DOCUMENT CLICK DETECTED');

    console.log('CLICK TARGET:', event.target);

    console.log(
      'BUTTON UNDER CLICK:',
      event.target instanceof Element
        ? event.target.closest('button')
        : null
    );
  },
  true
);

// ==========================================
// 8. WALLET APPLICATION
// ==========================================

function TeslaClaimApp() {
  const { open } = useAppKit();

  const { address, isConnected } = useAppKitAccount();

  const { caipNetwork } = useAppKitNetwork();

  const { disconnect } = useDisconnect();

  const [opening, setOpening] = React.useState(false);

  const shortAddress = address
    ? `${address.slice(0, 6)}...${address.slice(-4)}`
    : '';

  // ========================================
  // CONNECT WALLET HANDLER
  // ========================================

  const handleConnect = async () => {
    console.log('CONNECT BUTTON CLICKED');

    try {
      setOpening(true);

      console.log('OPENING APPKIT');

      await open();

      console.log('APPKIT OPEN REQUEST COMPLETED');
    } catch (error) {
      console.error('APPKIT OPEN ERROR:', error);
    } finally {
      setOpening(false);
    }
  };

  // ========================================
  // APPLICATION UI
  // ========================================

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

          <button
            type="button"
            onClick={handleConnect}
            disabled={opening}
            style={{
              width: '100%',
              padding: '14px 24px',
              background: '#171717',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              cursor: opening ? 'wait' : 'pointer',
              fontSize: '16px',
              fontWeight: 'bold',
              opacity: opening ? 0.7 : 1,
            }}
          >
            {opening ? 'Opening Wallet...' : 'Connect Wallet'}
          </button>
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
// 9. PROVIDERS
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
// 10. MOUNT APPLICATION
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
