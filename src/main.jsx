
import React from 'react';
import { createRoot } from 'react-dom/client';

import {
  createAppKit,
  useAppKit,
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
// 8. WALLET APPLICATION
// ==========================================

function TeslaClaimApp() {
  const { open } = useAppKit();

  const {
    address,
    isConnected,
    status,
    chainId,
    connector,
  } = useAccount();

  const { caipNetwork } = useAppKitNetwork();

  const { disconnectAsync } = useDisconnect();

  const [opening, setOpening] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState('');

  const openingRef = React.useRef(false);

  // ========================================
  // 9. OPEN CONNECT OR ACCOUNT VIEW
  // ========================================

  const handleWalletOpen = React.useCallback(async () => {
    if (openingRef.current) {
      return;
    }

    try {
      openingRef.current = true;
      setOpening(true);
      setErrorMessage('');

      if (isConnected) {
        console.log('WALLET ALREADY CONNECTED:', address);
        console.log('OPENING REOWN ACCOUNT VIEW');

        await open({
          view: 'Account',
        });
      } else {
        console.log('OPENING REOWN CONNECT VIEW');

        await open({
          view: 'Connect',
        });
      }
    } catch (error) {
      console.error('REOWN ERROR:', error);

      setErrorMessage(
        getErrorMessage(
          error,
          'Unable to open the wallet panel.'
        )
      );
    } finally {
      openingRef.current = false;
      setOpening(false);
    }
  }, [open, isConnected, address]);

  // ========================================
  // 10. LISTEN FOR EXISTING HTML BUTTON
  // ========================================

  React.useEffect(() => {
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
  // 11. WALLET INFORMATION
  // ========================================

  const shortAddress = address
    ? address.slice(0, 6) + '...' + address.slice(-4)
    : '';

  const networkName = caipNetwork?.name || 'Unknown';

  const activeChainId =
    chainId ?? caipNetwork?.id ?? 'Unknown';

  // ========================================
  // 12. UPDATE EXISTING HTML BUTTON
  // ========================================

  React.useEffect(() => {
    const button = document.getElementById('claimBtn');

    if (!button) {
      console.warn('HTML BUTTON #claimBtn NOT FOUND');
      return;
    }

    if (isConnected && address) {
      button.textContent = 'Connected: ' + shortAddress;
      button.dataset.walletConnected = 'true';
    } else {
      button.textContent = opening
        ? 'Opening Wallet...'
        : 'Connect Wallet';

      button.dataset.walletConnected = 'false';
    }

    console.log('WALLET STATUS:', status);
  }, [isConnected, address, shortAddress, opening, status]);

  // ========================================
  // 13. DISCONNECT WALLET
  // ========================================

  const handleDisconnect = async () => {
    if (disconnecting) {
      return;
    }

    if (!isConnected) {
      setErrorMessage('There is no connected wallet to disconnect.');
      return;
    }

    try {
      setDisconnecting(true);
      setErrorMessage('');

      console.log('DISCONNECTING WALLET...');
      console.log('CURRENT CONNECTOR:', connector?.name);

      await disconnectAsync();

      console.log('WALLET DISCONNECTED SUCCESSFULLY');

      setErrorMessage('');
    } catch (error) {
      console.error('DISCONNECT ERROR:', error);

      setErrorMessage(
        getErrorMessage(
          error,
          'Unable to disconnect wallet. Please try again.'
        )
      );
    } finally {
      setDisconnecting(false);
    }
  };

  // ========================================
  // 14. BUTTON STYLES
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
    cursor: 'pointer',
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

  // ========================================
  // 15. APPLICATION UI
  // ========================================

  return (
    <div
      style={{
        maxWidth: '450px',
        margin: '30px auto',
        padding: '20px',
        fontFamily: 'Arial, sans-serif',
        color: '#222222',
      }}
    >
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
          <strong>Connection Status:</strong> {status}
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
        disabled={opening}
        style={primaryButtonStyle}
      >
        {opening
          ? 'Opening Wallet...'
          : isConnected
            ? 'Manage Wallet Connection'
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
// 16. PROVIDERS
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
// 17. MOUNT APPLICATION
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
