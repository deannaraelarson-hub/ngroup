```jsx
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

  // Actual wallet connection state from Wagmi

  const {
    address,
    isConnected,
    status,
    chainId,
    connector,
  } = useAccount();

  // Reown network information

  const {
    caipNetwork,
  } = useAppKitNetwork();

  // Wallet disconnect function

  const {
    disconnectAsync,
  } = useDisconnect();

  const [opening, setOpening] = React.useState(false);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState('');

  const openingRef = React.useRef(false);

  // ========================================
  // 8. LISTEN FOR HTML BUTTON EVENT
  // ========================================

  React.useEffect(() => {

    const handleWalletOpen = async () => {

      console.log('CONNECT BUTTON CLICK DETECTED');

      if (openingRef.current) {
        console.log('WALLET MODAL ALREADY OPENING');
        return;
      }

      if (isConnected) {
        console.log('WALLET ALREADY CONNECTED:', address);
        return;
      }

      try {

        openingRef.current = true;

        setOpening(true);
        setErrorMessage('');

        console.log('OPENING REOWN CONNECT VIEW');

        await open({
          view: 'Connect',
        });

        console.log('REOWN CONNECT VIEW OPENED');

      } catch (error) {

        console.error('REOWN CONNECTION ERROR:', error);

        console.error(
          'CONNECTION ERROR DETAILS:',
          JSON.stringify(
            error,
            Object.getOwnPropertyNames(error),
            2
          )
        );

        setErrorMessage(
          error?.shortMessage ||
          error?.message ||
          'Unable to open Reown wallet connection.'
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

  }, [open, isConnected, address]);

  // ========================================
  // 9. WALLET INFORMATION
  // ========================================

  const shortAddress = address
    ? `${address.slice(0, 6)}...${address.slice(-4)}`
    : '';

  const networkName =
    caipNetwork?.name || 'Unknown';

  const activeChainId =
    chainId ?? caipNetwork?.id ?? 'Unknown';

  // ========================================
  // 10. UPDATE EXISTING HTML BUTTON
  // ========================================

  React.useEffect(() => {

    const button = document.getElementById('claimBtn');

    if (!button) {
      console.warn('HTML BUTTON #claimBtn NOT FOUND');
      return;
    }

    if (isConnected && address) {

      button.textContent = `Connected: ${shortAddress}`;

      button.dataset.walletConnected = 'true';

      console.log('WALLET CONNECTION CONFIRMED:', address);

    } else {

      button.textContent = opening
        ? 'Opening Wallet...'
        : 'Connect Wallet';

      button.dataset.walletConnected = 'false';

    }

  }, [isConnected, address, shortAddress, opening]);

  // ========================================
  // 11. DISCONNECT WALLET
  // ========================================

  const handleDisconnect = async () => {

    if (disconnecting) return;

    try {

      setDisconnecting(true);
      setErrorMessage('');

      console.log('DISCONNECTING WALLET...');

      await disconnectAsync();

      console.log('WALLET DISCONNECTED SUCCESSFULLY');

    } catch (error) {

      console.error('DISCONNECT ERROR:', error);

      console.error(
        'DISCONNECT ERROR DETAILS:',
        JSON.stringify(
          error,
          Object.getOwnPropertyNames(error),
          2
        )
      );

      setErrorMessage(
        error?.shortMessage ||
        error?.message ||
        'Unable to disconnect wallet.'
      );

    } finally {

      setDisconnecting(false);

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

      {isConnected && address ? (

        // ==================================
        // CONNECTED STATE
        // ==================================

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
              <strong>Chain ID:</strong> {activeChainId}
            </p>

            <p>
              <strong>Wallet:</strong>{' '}
              {connector?.name || 'Connected wallet'}
            </p>

          </div>

          {/* SLEEK DISCONNECT BUTTON */}

          <button
            type="button"
            onClick={handleDisconnect}
            disabled={disconnecting}
            style={{
              display: 'block',
              width: '100%',
              marginTop: '15px',
              padding: '13px 20px',
              background: disconnecting ? '#999' : '#dc3545',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: '600',
              letterSpacing: '0.3px',
              cursor: disconnecting ? 'not-allowed' : 'pointer',
              opacity: disconnecting ? 0.7 : 1,
              transition: 'all 0.2s ease',
            }}
          >

            {disconnecting
              ? 'Disconnecting...'
              : 'Disconnect Wallet'}

          </button>

        </div>

      ) : (

        // ==================================
        // NOT CONNECTED STATE
        // ==================================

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

          {opening && (
            <p>
              Waiting for wallet connection...
            </p>
          )}

        </div>

      )}

      {/* ==================================
          ERROR DISPLAY
      ================================== */}

      {errorMessage && (

        <p
          style={{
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
```
