import React from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { color as C } from '@/theme/tokens';
import { notify } from '@/lib/dialog';

/** "intent://pay?x#Intent;scheme=upi;…;end" is how Android pages open other apps: turn it into "upi://pay?x". */
function appLink(url: string): string {
  const scheme = /#Intent;.*?scheme=([^;]+)/.exec(url)?.[1];
  return scheme ? url.replace(/^intent:/, `${scheme}:`).replace(/#Intent;.*$/, '') : url;
}

/** Razorpay's secure page, inside the payment sheet. UPI apps open on top and come back here. */
export function PayPage({ url }: { url: string }) {
  return (
    <WebView
      source={{ uri: url }}
      originWhitelist={['*']}
      setSupportMultipleWindows={false}
      startInLoadingState
      renderLoading={() => (
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface }}>
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      )}
      onShouldStartLoadWithRequest={(r) => {
        if (/^(https?|about|data|blob):/.test(r.url)) return true;
        Linking.openURL(appLink(r.url)).catch(() => notify("That app isn't on this phone", 'Please choose another way to pay.'));
        return false;
      }}
      style={{ flex: 1 }}
    />
  );
}
