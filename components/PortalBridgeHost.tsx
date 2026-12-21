import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { HIDDEN_WEBVIEW_PROPS, HIDDEN_WEBVIEW_STYLE } from './TypedWebView';
import { TypedWebView, WebViewHandle } from './TypedWebView';
import { PORTAL_ORIGIN, PORTAL_PATHS } from '../services/portal/config';
import {
  attachBridge,
  BRIDGE_READY_PROBE,
  handleBridgeMessage,
  markBridgeLoading,
} from '../services/portal/bridge';
import { restoreSavedSession } from '../services/portal/auth';
import { useAuthStore } from '../store/useAuthStore';

/** Lets Home's entrance play before the WebView starts up and competes for the first frames. */
const MOUNT_DELAY_MS = 380;

/**
 * Mounts the hidden portal page only while signed in, after a short delay and once saved cookies are
 * back, so it loads signed in. Requests made before then wait for it (bridgeFetch → waitUntilReady).
 */
export function PortalBridgeHost() {
  const signedIn = useAuthStore((s) => s.isAuthenticated);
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

  return signedIn && ready ? <BridgeWebView /> : null;
}

function BridgeWebView() {
  const ref = useRef<WebViewHandle>(null);

  useEffect(() => attachBridge((js) => ref.current?.injectJavaScript(js)), []);

  return (
    <View {...HIDDEN_WEBVIEW_PROPS} style={HIDDEN_WEBVIEW_STYLE}>
      <TypedWebView
        ref={ref}
        source={{ uri: `${PORTAL_ORIGIN}${PORTAL_PATHS.login}` }}
        injectedJavaScript={BRIDGE_READY_PROBE}
        onMessage={(e) => handleBridgeMessage(e.nativeEvent.data)}
        onLoadStart={markBridgeLoading}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        incognito={false}
      />
    </View>
  );
}
