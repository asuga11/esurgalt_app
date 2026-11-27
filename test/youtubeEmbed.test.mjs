import assert from 'node:assert/strict';
import { test } from 'node:test';
import { youtubeEmbedUrl, youtubeErrorMessage } from '../src/services/youtubeEmbed.js';

test('builds an IFrame API URL with the app origin and a validated video ID', () => {
  const embed = new URL(youtubeEmbedUrl('TJnNbOfcBM4', 'http://localhost:8081'));
  assert.equal(embed.pathname, '/embed/TJnNbOfcBM4');
  assert.equal(embed.searchParams.get('origin'), 'http://localhost:8081');
  assert.equal(embed.searchParams.get('enablejsapi'), '1');
  assert.equal(youtubeEmbedUrl('not-a-video-id?extra=1', 'https://example.test'), null);
});

test('distinguishes restricted videos and startup errors', () => {
  assert.equal(youtubeErrorMessage(101), youtubeErrorMessage(150));
  assert.match(youtubeErrorMessage(100), /олдсонгүй/);
  assert.match(youtubeErrorMessage(153), /YouTube дээр нээгээрэй/);
  assert.match(youtubeErrorMessage(), /Дахин оролдох/);
});
