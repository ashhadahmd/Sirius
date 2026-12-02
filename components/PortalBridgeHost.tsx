import React, { useEffect, useRef } from 'react';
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

export function PortalBridgeHost() {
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
