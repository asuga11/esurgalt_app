import React, { useEffect, useRef } from 'react';
import { youtubeEmbedUrl, youtubeErrorMessage, youtubeLoadTimeout } from '../services/youtubeEmbed';

let apiPromise;

function loadPlayerApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT.Player);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const previousReady = window.onYouTubeIframeAPIReady;
    const cleanup = () => {
      clearTimeout(timer);
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previousReady;
      script.onerror = null;
    };
    const fail = () => {
      cleanup();
      script.remove();
      reject(new Error('YouTube IFrame API unavailable'));
    };
    const ready = () => {
      if (window.YT?.Player) {
        cleanup();
        resolve(window.YT.Player);
      } else {
        fail();
      }
      previousReady?.();
    };
    const timer = setTimeout(fail, youtubeLoadTimeout);
    window.onYouTubeIframeAPIReady = ready;
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = fail;
    document.head.appendChild(script);
  }).catch((error) => {
    apiPromise = undefined;
    throw error;
  });

  return apiPromise;
}

export default function YoutubePlayer({ videoId, title, onError }) {
  const host = useRef(null);

  useEffect(() => {
    const container = host.current;
    const src = youtubeEmbedUrl(videoId, window.location.origin);
    if (!src) {
      onError(youtubeErrorMessage(100));
      return;
    }

    let active = true;
    let failed = false;
    let player;
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.src = src;
    frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.style.cssText = 'display:block;width:100%;height:100%;border:0';

    const fail = (code) => {
      if (!active || failed) return;
      failed = true;
      clearTimeout(timeout);
      onError(youtubeErrorMessage(code));
    };
    const timeout = setTimeout(fail, youtubeLoadTimeout);
    const frameReady = new Promise((resolve, reject) => {
      frame.onload = resolve;
      frame.onerror = reject;
    });
    container.appendChild(frame);
    Promise.all([loadPlayerApi(), frameReady]).then(([Player]) => {
      if (!active || failed) return;
      player = new Player(frame, {
        events: {
          onReady: () => clearTimeout(timeout),
          onError: ({ data }) => fail(data),
        },
      });
    }).catch(() => fail());

    return () => {
      active = false;
      clearTimeout(timeout);
      frame.onload = null;
      frame.onerror = null;
      player?.destroy();
      frame.remove();
    };
  }, [videoId, title, onError]);

  return <div ref={host} style={{ width: '100%', height: '100%' }} />;
}
