// ═══════════════════════════════════════════════════
// Message Handler — chrome.runtime.onMessage
// ═══════════════════════════════════════════════════

import * as audioEngine from './audio-engine.js';
import * as settings from './settings.js';

let onUpdateFrequency = null;
let currentFreq = 440;
let isEnabled = false;

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === 'updateFrequency') {
    currentFreq = parseInt(request.frequency, 10);
    isEnabled = request.enabled;

    // Emit event for main module to handle UI + storage
    onUpdateFrequency?.({ freq: currentFreq, enabled: isEnabled });

    sendResponse({ status: 'updated' });
  }

  if (request.action === 'getStatus') {
    const mediaState = audioEngine.getMediaState();
    sendResponse({
      initialized: mediaState.initialized,
      hasMedia: mediaState.hasMedia,
      pitch: currentFreq,
      enabled: isEnabled
    });
  }
});

export function init(onUpdate) {
  onUpdateFrequency = onUpdate;
}

export function getState() {
  return { freq: currentFreq, enabled: isEnabled };
}

export function setState(freq, enabled) {
  currentFreq = freq;
  isEnabled = enabled;
}
