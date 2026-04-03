import * as config from './modules/config.js';
import * as audioEngine from './modules/audio-engine.js';
import * as settings from './modules/settings.js';
import * as uiInjector from './modules/ui-injector.js';
import * as spaRouter from './modules/spa-router.js';
import * as messageHandler from './modules/message-handler.js';

// ═══════════════════════════════════════════════════
// State
// ═══════════════════════════════════════════════════
let currentFreq = 440;
let isEnabled = false;

// ═══════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════
function isYouTube() {
  return location.hostname.includes('youtube.com');
}

function isWatchPage() {
  return location.pathname === '/watch';
}

// ═══════════════════════════════════════════════════
// Apply frequency to media
// ═══════════════════════════════════════════════════
function applyFrequency(freq, enabled) {
  currentFreq = freq;
  isEnabled = enabled;
  audioEngine.setFrequency(freq, enabled);
  uiInjector.updateButtonUI(freq, enabled);
}

// ═══════════════════════════════════════════════════
// Media detection callback
// ═══════════════════════════════════════════════════
function tryConnectMedia() {
  const media = document.querySelector('video') || document.querySelector('audio');
  if (media) {
    audioEngine.connect(media);
  }
}

// ═══════════════════════════════════════════════════
// YouTube button injection
// ═══════════════════════════════════════════════════
function tryInjectButton() {
  if (!isYouTube() || !isWatchPage()) return;
  if (document.getElementById('mrt-container')) return;

  const anchor =
    document.querySelector('#owner #subscribe-button') ||
    document.querySelector('#subscribe-button') ||
    document.querySelector('#owner');

  if (!anchor) return;

  const container = document.createElement('div');
  container.id = 'mrt-container';

  uiInjector.initButton(container, currentFreq, isEnabled, (freq) => {
    isEnabled = freq !== 440;
    applyFrequency(freq, isEnabled);
    settings.saveSettings({ frequency: String(freq), enabled: isEnabled });
  });

  anchor.insertAdjacentElement('afterend', container);
}

// ═══════════════════════════════════════════════════
// Message handler integration
// ═══════════════════════════════════════════════════
messageHandler.init(({ freq, enabled }) => {
  applyFrequency(freq, enabled);
  settings.saveSettings({ frequency: String(freq), enabled });
});

// Listen for settings changes from popup/service worker
settings.onChange((changes) => {
  if (changes.frequency !== undefined || changes.enabled !== undefined) {
    const freq = parseInt(changes.frequency ?? currentFreq, 10);
    const enabled = changes.enabled ?? isEnabled;
    applyFrequency(freq, enabled);
    uiInjector.updateButtonUI(freq, enabled);
  }
});

// ═══════════════════════════════════════════════════
// SPA Router
// ═══════════════════════════════════════════════════
spaRouter.init({
  onMediaDetected: tryConnectMedia,
  onNavigation: () => {
    tryInjectButton();
    tryConnectMedia();
  }
});

// ═══════════════════════════════════════════════════
// Bootstrap
// ═══════════════════════════════════════════════════
async function bootstrap() {
  const saved = await settings.loadSettings();
  currentFreq = parseInt(saved.frequency, 10);
  isEnabled = saved.enabled;

  messageHandler.setState(currentFreq, isEnabled);

  // Initial injection
  tryInjectButton();
  tryConnectMedia();

  console.log('Music Re-Tuner v3.0 loaded.');
}

bootstrap();
