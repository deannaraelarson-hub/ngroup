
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
    'VITE_REOWN_PROJECT_ID is missing. Check your Vercel Environment Variables.'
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
  const [connectionNotice, setConnectionNotice] = React.useState('');

  const openingRef = React.useRef(false);

  // Keep the latest handler available to the HTML button listener.
  const walletOpenHandlerRef = React.useRef(null);

  // ========================================
  // 9. WALLET DIAGNOSTICS
  // ========================================

  React.useEffect(() => {
    console.log('WALLET DIAGNOSTICS:', {
      status,
      isConnected,
      address,
      connector: connector?.name,
    });
  }, [status, isConnected, address, connector]);

  // ========================================
  // 10. CONNECTION STATUS NOTICE
  // ========================================

  React.useEffect(() => {
    let timeout;

    if (status === 'connecting' || status === 'reconnecting') {
      setConnectionNotice('Waiting for wallet connection...');

      timeout = window.setTimeout(() => {
        setConnectionNotice(
          'The wallet is taking longer than expected. Check your wallet app or browser and try reconnecting.'
        );
      }, 15000);
    } else {
      setConnectionNotice('');
    }

    return () => {
      if (timeout) {
        window.clearTimeout(timeout);
      }
    };
  }, [status]);

  // ========================================
  // 11. OPEN CONNECT OR ACCOUNT VIEW
  // ========================================

  const handleWalletOpen = React.useCallback(async () => {
    if (openingRef.current) {
      return;
    }

    try {
      openingRef.current = true;
      setOpening(true);
      setErrorMessage('');

      const walletIsConnected =
        status === 'connected' && Boolean(address);

      if (walletIsConnected) {
        console.log('WALLET ALREADY CONNECTED:', address);
        console.log('OPENING REOWN ACCOUNT VIEW');

        await open({
          view: 'Account',
        });
      } else {
        console.log('OPENING REOWN CONNECT VIEW');
        console.log('CURRENT WALLET STATUS:', status);

        await open({
          view: 'Connect',
        });
      }
    } catch (error) {
      console.error('REOWN OPEN ERROR:', error);

      setErrorMessage(
        getErrorMessage(
          error,
          'Unable to open the wallet connection panel.'
        )
      );
    } finally {
      openingRef.current = false;
      setOpening(false);
    }
  }, [open, status, address]);

  // Keep the event listener connected to the latest handler.
  React.useEffect(() => {
    walletOpenHandlerRef.current = handleWalletOpen;
  }, [handleWalletOpen]);

  // ========================================
  // 12. LISTEN FOR EXISTING HTML BUTTON
  // ========================================

  React.useEffect(() => {
    const listener = () => {
      console.log('CONNECT BUTTON CLICK DETECTED');

      if (walletOpenHandlerRef.current) {
        walletOpenHandlerRef.current();
      }
    };

    window.addEventListener('open-wallet-modal', listener);

    console.log('WALLET EVENT LISTENER ATTACHED');

    return () => {
      window.removeEventListener('open-wallet-modal', listener);
      console.log('WALLET EVENT LISTENER REMOVED');
    };
  }, []);

  // ========================================
  // 13. WALLET INFORMATION
  // ========================================

  const shortAddress = address
    ? address.slice(0, 6) + '...' + address.slice(-4)
    : '';

  const networkName = caipNetwork?.name || 'Unknown';

  const activeChainId =
    chainId ?? caipNetwork?.id ?? 'Unknown';

  const walletIsConnected =
    status === 'connected' && Boolean(address);

  const canDisconnect =
    walletIsConnected || Boolean(address) || Boolean(connector);

  // ========================================
  // 14. UPDATE EXISTING HTML BUTTON
  // ========================================

  React.useEffect(() => {
    const button = document.getElementById('claimBtn');

    if (!button) {
      console.warn('HTML BUTTON #claimBtn NOT FOUND');
      return;
    }

    if (walletIsConnected) {
      button.textContent = 'Connected: ' + shortAddress;
      button.dataset.walletConnected = 'true';
    } else if (status === 'connecting' || status === 'reconnecting') {
      button.textContent = 'Reconnect Wallet';
      button.dataset.walletConnected = 'false';
    } else {
      button.textContent = opening
        ? 'Opening Wallet...'
        : 'Connect Wallet';

      button.dataset.walletConnected = 'false';
    }

    console.log('WALLET STATUS:', status);
  }, [walletIsConnected, shortAddress, opening, status]);

  // ========================================
  // 15. DISCONNECT WALLET
  // ========================================

  const handleDisconnect = async () => {
    if (disconnecting) {
      return;
    }

    if (!canDisconnect) {
      setErrorMessage('There is no connected wallet to disconnect.');
      return;
    }

    try {
      setDisconnecting(true);
      setErrorMessage('');

      console.log('DISCONNECTING WALLET...');
      console.log('CURRENT CONNECTOR:', connector?.name);
      console.log('CURRENT STATUS:', status);

      await disconnectAsync();

      console.log('WALLET DISCONNECTED SUCCESSFULLY');

      setErrorMessage('');
      setConnectionNotice('');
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
  // 16. BUTTON STYLES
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
    cursor: opening ? 'wait' : 'pointer',
    opacity: opening ? 0.75 : 1,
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

  const cardStyle = {
    padding: '18px',
    border: '1px solid #dddddd',
    borderRadius: '10px',
    background: '#ffffff',
    overflowWrap: 'anywhere',
  };

  // ========================================
  // 17. APPLICATION UI
  // ========================================

  return (
    <div
      style={{
        display: 'block',
        width: '100%',
        maxWidth: '450px',
        margin: '30px auto',
        padding: '20px',
        fontFamily: 'Arial, sans-serif',
        color: '#222222',
      }}
    >
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0 }}>
          Tesla Rewards Wallet
        </h3>

        <p>
          <strong>Connection Status:</strong> {status}
        </p>

        {walletIsConnected ? (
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
            {status === 'reconnecting'
              ? 'Attempting to restore your previous wallet connection...'
              : status === 'connecting'
                ? 'Waiting for wallet approval...'
                : 'No wallet is currently connected.'}
          </p>
        )}
      </div>

      {/* ALWAYS VISIBLE CONNECT / ACCOUNT BUTTON */}

      <button
        type="button"
        onClick={handleWalletOpen}
        disabled={opening}
        style={primaryButtonStyle}
      >
        {opening
          ? 'Opening Wallet...'
          : walletIsConnected
            ? 'Manage Wallet Connection'
            : status === 'reconnecting'
              ? 'Reconnect Wallet'
              : 'Connect Wallet'}
      </button>

      {/* ALWAYS VISIBLE DISCONNECT BUTTON */}

      <button
        type="button"
        onClick={handleDisconnect}
        disabled={!canDisconnect || disconnecting}
        style={disconnectButtonStyle}
      >
        {disconnecting
          ? 'Disconnecting...'
          : canDisconnect
            ? 'Disconnect Wallet'
            : 'No Wallet Connected'}
      </button>

      {/* CONNECTION NOTICE */}

      {connectionNotice && (
        <p
          role="status"
          aria-live="polite"
          style={{
            marginTop: '12px',
            padding: '10px',
            background: '#fff3cd',
            color: '#856404',
            borderRadius: '8px',
            fontSize: '13px',
            overflowWrap: 'anywhere',
          }}
        >
          {connectionNotice}
        </p>
      )}

      {/* ERROR MESSAGE */}

      {errorMessage && (
        <p
          role="alert"
          aria-live="assertive"
          style={{
            marginTop: '15px',
            padding: '10px',
            background: '#f8d7da',
            color: '#721c24',
            borderRadius: '8px',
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
// 18. PROVIDERS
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
// 19. MOUNT APPLICATION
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
