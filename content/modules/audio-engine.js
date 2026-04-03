// ═══════════════════════════════════════════════════
// Audio Engine — MediaElement tracking e pitch manipulation
// ═══════════════════════════════════════════════════

import { hzToRatio } from './config.js';

const connectedElements = new WeakSet();
let currentRatio = 1.0;
let basePlaybackRate = 1.0;
let isRateChanging = false;
let lastSetRate = 1.0;
let onStateChange = null;

function findMediaElement() {
  return document.querySelector('video') || document.querySelector('audio');
}

function setPreservesPitch(media, enabled) {
  media.preservesPitch = enabled;
  if ('mozPreservesPitch' in media) media.mozPreservesPitch = enabled;
  if ('webkitPreservesPitch' in media) media.webkitPreservesPitch = enabled;
}

function applyToMedia(media) {
  isRateChanging = true;
  const shouldPreservePitch = currentRatio === 1.0;

  setPreservesPitch(media, shouldPreservePitch);
  lastSetRate = basePlaybackRate * currentRatio;
  media.playbackRate = lastSetRate;

  setTimeout(() => { isRateChanging = false; }, 50);
}

function handleRateChange(e) {
  if (isRateChanging) return;
  const media = e.target;
  const actualRate = media.playbackRate;

  // Ignorar se é o rate que nós mesmos definimos
  if (Math.abs(actualRate - lastSetRate) < 0.001) return;

  // Usuário ou YouTube alterou a velocidade — recalcula o base rate
  basePlaybackRate = actualRate;
  applyToMedia(media);
}

export function connect(mediaElement) {
  if (!mediaElement) return false;
  if (connectedElements.has(mediaElement)) {
    applyToMedia(mediaElement);
    return true;
  }

  basePlaybackRate = mediaElement.playbackRate || 1.0;
  mediaElement.addEventListener('ratechange', handleRateChange);
  connectedElements.add(mediaElement);
  applyToMedia(mediaElement);

  onStateChange?.({ initialized: true });
  console.log('Music Re-Tuner: Audio initialized.');
  return true;
}

export function setFrequency(freq, enabled) {
  currentRatio = enabled ? hzToRatio(freq) : 1.0;

  const media = findMediaElement();
  if (media && connectedElements.has(media)) {
    applyToMedia(media);
  }

  return { connected: !!media && connectedElements.has(media), ratio: currentRatio };
}

export function getMediaState() {
  const media = findMediaElement();
  const initialized = media ? connectedElements.has(media) : false;
  return {
    initialized,
    hasMedia: !!media,
    baseRate: basePlaybackRate,
    currentRatio
  };
}

export function onAudioStateChange(callback) {
  onStateChange = callback;
}
