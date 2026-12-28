import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { HIDDEN_WEBVIEW_PROPS, HIDDEN_WEBVIEW_STYLE } from './TypedWebView';
import { TypedWebView, WebViewHandle } from './TypedWebView';
import { hostOf, MICROSOFT_LOGIN_HOST, PORTAL_HOST } from '../services/portal/config';
import {
  attachBridge,
  BRIDGE_READY_PROBE,
  bridgeStartUrl,
  handleBridgeMessage,
  isBridgeReady,
  markBridgeError,
  markBridgeLoading,
  reloadBridge,
} from '../services/portal/bridge';
import { restoreSavedSession } from '../services/portal/auth';
import { useAuthStore } from '../store/useAuthStore';
import { useNetworkStore } from '../store/useNetworkStore';

/**
 * Where the hidden page may go: the portal, and Microsoft's sign-in page (the portal sends it there
 * when the session has expired; the bridge then heads back by itself). Nothing else ever loads in it:
 * no ads, no outside redirects, and no other app opened from it.
 */
const BRIDGE_HOSTS = new Set([PORTAL_HOST, MICROSOFT_LOGIN_HOST]);
const mayLoad = (url: string) => url === 'about:blank' || (url.startsWith('https://') && BRIDGE_HOSTS.has(hostOf(url) ?? ''));

/** Lets Home's entrance play before the WebView starts up and competes for the first frames. */
const MOUNT_DELAY_MS = 380;

/**
 * Mounts the hidden portal page only while signed in and not offline, after a short delay and once
 * saved cookies are back, so it loads signed in. Requests made before then wait for it
 * (bridgeFetch → waitUntilReady). Offline it's unmounted: no dead error page holding memory.
 */
export function PortalBridgeHost() {
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  const offline = useNetworkStore((s) => s.status === 'offline');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!signedIn) {
      setReady(false);
      return;
    }
    let alive = true;
    const delay = new Promise((resolve) => setTimeout(resolve, MOUNT_DELAY_MS));
    Promise.all([delay, restoreSavedSession()]).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [signedIn]);

  return signedIn && ready && !offline ? <BridgeWebView /> : null;
}

function BridgeWebView() {
  const ref = useRef<WebViewHandle>(null);
  // Read once: later moves between the light and full page go through reloadBridge.
  const [uri] = useState(bridgeStartUrl);

  useEffect(() => attachBridge((js) => ref.current?.injectJavaScript(js)), []);

  // A drop shorter than the offline debounce keeps this mounted; if the page died meanwhile, reload it.
  useEffect(
    () =>
      useNetworkStore.subscribe((s, prev) => {
        if (s.status === 'online' && prev.status !== 'online' && !isBridgeReady()) reloadBridge('light');
      }),
    [],
  );

  return (
    <View {...HIDDEN_WEBVIEW_PROPS} style={HIDDEN_WEBVIEW_STYLE}>
      <TypedWebView
        ref={ref}
        source={{ uri }}
        injectedJavaScript={BRIDGE_READY_PROBE}
        onMessage={(e) => handleBridgeMessage(e.nativeEvent.data, hostOf(e.nativeEvent.url))}
        // Every address goes through mayLoad: a narrower whitelist would hand the rest to the phone to open.
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={(req) => req.isTopFrame === false || mayLoad(req.url)}
        setSupportMultipleWindows={false}
        onLoadStart={markBridgeLoading}
        onError={(e) => {
          // A cancelled load (we navigated away ourselves) isn't a failure.
          const { code, description } = e.nativeEvent;
          if (code === -999 || /ERR_ABORTED/i.test(description ?? '')) return;
          markBridgeError();
        }}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        incognito={false}
      />
    </View>
  );
}
