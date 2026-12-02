import type { ComponentType, RefAttributes } from 'react';
import type { ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewProps } from 'react-native-webview/lib/WebView';

/** The imperative methods we use on a WebView ref. */
export type WebViewHandle = {
  injectJavaScript: (script: string) => void;
};

export const TypedWebView = WebView as unknown as ComponentType<WebViewProps & RefAttributes<WebViewHandle>>;

export const HIDDEN_WEBVIEW_PROPS = {
  pointerEvents: 'none',
  importantForAccessibility: 'no-hide-descendants',
  accessibilityElementsHidden: true,
} as const;

export const HIDDEN_WEBVIEW_STYLE: ViewStyle = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0, zIndex: -1 };
