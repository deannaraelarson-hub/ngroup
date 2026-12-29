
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
// 7. WALLET APPLICATION
// ==========================================

function TeslaClaimApp() {
  const { open } = useAppKit();

  const {
    address,
    isConnected,
    status,
  } = useAppKitAccount();

  const {
    caipNetwork,
  } = useAppKitNetwork();

  const {
    disconnect,
  } = useDisconnect();

  const [opening, setOpening] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState('');

  // Prevent repeated wallet-opening requests.
  const openingRef = React.useRef(false);

  // ========================================
  // 8. LISTEN FOR THE HTML BUTTON EVENT
  // ========================================

  React.useEffect(() => {
    const handleWalletOpen = async () => {
      console.log('CONNECT BUTTON CLICK DETECTED');

      if (openingRef.current) {
        console.log('WALLET CONNECTION ALREADY OPENING');
        return;
      }

      if (isConnected) {
        console.log('WALLET IS ALREADY CONNECTED');
        return;
      }

      try {
        openingRef.current = true;

        setOpening(true);
        setErrorMessage('Opening wallet connection...');

        console.log('CALLING REOWN APPKIT OPEN');

        await open();

        console.log('REOWN APPKIT OPEN COMPLETED');

        setErrorMessage('');

      } catch (error) {
        console.error('REOWN APPKIT OPEN FAILED:', error);

        setErrorMessage(
          error?.message || 'Reown could not open the wallet modal.'
        );

      } finally {
        openingRef.current = false;
        setOpening(false);
      }
    };

    window.addEventListener(
      'open-wallet-modal',
      handleWalletOpen
    );

    console.log('WALLET EVENT LISTENER ATTACHED');

    return () => {
      window.removeEventListener(
        'open-wallet-modal',
        handleWalletOpen
      );

      console.log('WALLET EVENT LISTENER REMOVED');
    };
  }, [open, isConnected]);

  // ========================================
  // 9. WALLET INFORMATION
  // ========================================

  const shortAddress = address
    ? address.slice(0, 6) + '...' + address.slice(-4)
    : '';

  const networkName = caipNetwork?.name || 'Unknown';

  const chainId = caipNetwork?.id ?? 'Unknown';

  // ========================================
  // 10. UPDATE EXISTING HTML BUTTON
  // ========================================

  React.useEffect(() => {
    const button = document.getElementById('claimBtn');

    if (!button) {
      console.warn('Connect button #claimBtn not found.');
      return;
    }

    if (isConnected && shortAddress) {
      button.textContent = 'Connected: ' + shortAddress;
    } else {
      button.textContent = opening
        ? 'Opening Wallet...'
        : 'Connect Wallet';
    }
  }, [isConnected, shortAddress, opening]);

  // ========================================
  // 11. DISCONNECT WALLET
  // ========================================

  const handleDisconnect = async () => {
    try {
      await disconnect();

      setErrorMessage('');

      console.log('WALLET DISCONNECTED');

    } catch (error) {
      console.error('DISCONNECT ERROR:', error);

      setErrorMessage(
        error?.message || 'Unable to disconnect wallet.'
      );
    }
  };

  // ========================================
  // 12. APPLICATION STATUS UI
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
      {isConnected ? (
        <div>
          <div
            style={{
              padding: '18px',
              border: '1px solid #4caf50',
              borderRadius: '8px',
              background: '#f7fff7',
              overflowWrap: 'anywhere',
            }}
          >
            <h3 style={{ color: '#4caf50' }}>
              Wallet Connected
            </h3>

            <p>
              <strong>Status:</strong> {status}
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
              <strong>Chain ID:</strong> {chainId}
            </p>
          </div>

          <button
            type="button"
            onClick={handleDisconnect}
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
      ) : (
        <div>
          <p
            style={{
              fontSize: '14px',
              color: '#666',
            }}
          >
            Connect your wallet to continue.
          </p>

          <p>
            <strong>Connection Status:</strong> {status}
          </p>
        </div>
      )}

      {errorMessage && (
        <p style={{ color: '#dc3545' }}>
          {errorMessage}
        </p>
      )}
    </div>
  );
}

// ==========================================
// 13. PROVIDERS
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
// 14. MOUNT APPLICATION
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
