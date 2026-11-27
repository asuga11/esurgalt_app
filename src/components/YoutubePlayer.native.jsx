import React, { useEffect, useMemo, useRef } from 'react';
import { applicationId } from 'expo-application';
import { WebView } from 'react-native-webview';
import { youtubeEmbedUrl, youtubeErrorMessage, youtubeLoadTimeout } from '../services/youtubeEmbed';

const origin = applicationId ? `https://${applicationId.toLowerCase()}` : undefined;

export default function YoutubePlayer({ videoId, title, onError }) {
  const uri = youtubeEmbedUrl(videoId, origin);
  const startup = useRef(null);
  const source = useMemo(() => {
    if (!uri) return null;
    return {
      baseUrl: origin ? `${origin}/` : undefined,
      html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
        <meta name="referrer" content="strict-origin-when-cross-origin">
        <style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block;background:#020617}</style>
        <script>
          var frameReady = false;
          var apiReady = false;
          var player;
          function notify(type, code) { window.ReactNativeWebView.postMessage(JSON.stringify({type: type, code: code})); }
          function onYouTubeIframeAPIReady() {
            apiReady = true;
            startPlayer();
          }
          function startPlayer() {
            if (!frameReady || !apiReady || player) return;
            player = new YT.Player('video', {events: {
              onReady: function () { notify('ready'); },
              onError: function (event) { notify('error', event.data); }
            }});
          }
          var api = document.createElement('script');
          api.src = 'https://www.youtube.com/iframe_api';
          api.onerror = function () { notify('error'); };
          document.head.appendChild(api);
        </script></head><body><iframe id="video" title="YouTube" referrerpolicy="strict-origin-when-cross-origin" src="${uri.replaceAll('&', '&amp;')}"
          allow="encrypted-media; picture-in-picture; fullscreen" onload="frameReady = true; startPlayer();" onerror="notify('error');"></iframe></body></html>`,
    };
  }, [uri]);

  useEffect(() => {
    if (!uri) {
      onError(youtubeErrorMessage(100));
      return;
    }
    startup.current = setTimeout(() => onError(youtubeErrorMessage()), youtubeLoadTimeout);
    return () => clearTimeout(startup.current);
  }, [uri, onError]);

  const fail = (code) => {
    clearTimeout(startup.current);
    onError(youtubeErrorMessage(code));
  };

  if (!source) return null;
  return (
    <WebView source={source} accessibilityLabel={title}
      style={{ flex: 1, backgroundColor: '#020617' }} originWhitelist={['*']}
      scrollEnabled={false} allowsInlineMediaPlayback allowsFullscreenVideo
      javaScriptEnabled domStorageEnabled
      onShouldStartLoadWithRequest={({ url, isTopFrame }) => isTopFrame === false || url === `${origin}/` || url === uri || url === 'about:blank'}
      onMessage={({ nativeEvent }) => {
        try {
          const message = JSON.parse(nativeEvent.data);
          if (message?.type === 'ready') clearTimeout(startup.current);
          if (message?.type === 'error') fail(message.code);
        } catch { /* Ignore non-player messages. */ }
      }}
      onError={() => fail()}
      onHttpError={({ nativeEvent }) => {
        if (nativeEvent.url === uri || nativeEvent.url === `${origin}/`) fail();
      }} />
  );
}
