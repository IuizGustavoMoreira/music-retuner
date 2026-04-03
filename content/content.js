(() => {
  'use strict';

  // ═══════════════════════════════════════════════════
  // Config — frequências e mapeamento de afinação
  // ═══════════════════════════════════════════════════

  const FREQ_LIST = [440, 174, 285, 396, 417, 432, 528, 639, 741, 852, 963];

  const FREQ_LABELS = {
    440: 'Padrão (440Hz)',
    174: 'Alívio da Dor (174Hz)',
    285: 'Regeneração (285Hz)',
    396: 'Libertação do Medo (396Hz)',
    417: 'Transmutação (417Hz)',
    432: 'Natureza / Cura (432Hz)',
    528: 'Reparação / Milagres (528Hz)',
    639: 'Conexão Relacional (639Hz)',
    741: 'Despertar da Intuição (741Hz)',
    852: 'Ordem Espiritual (852Hz)',
    963: 'Despertar (963Hz)'
  };

  const A4_TUNING_MAP = {
    174: 438.45,
    285: 430.82,
    396: 444.97,
    417: 441.76,
    432: 432.00,
    528: 444.00,
    639: 430.70,
    741: 440.58,
    852: 426.00,
    963: 432.00
  };

  function hzToRatio(hz) {
    if (hz === 440) return 1.0;
    const targetA4 = A4_TUNING_MAP[hz] || hz;
    return targetA4 / 440;
  }

  // ═══════════════════════════════════════════════════
  // Settings — chrome.storage wrapper
  // ═══════════════════════════════════════════════════

  const DEFAULTS = { frequency: '440', enabled: true };
  let settingsListeners = [];

  async function loadSettings() {
    try {
      const result = await chrome.storage.local.get(Object.keys(DEFAULTS));
      return { ...DEFAULTS, ...result };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function saveSettings(settings) {
    chrome.storage.local.set(settings, () => {
      const flat = {};
      for (const [k, v] of Object.entries(settings)) flat[k] = v;
      emitSettingsChange(flat);
    });
  }

  function onSettingsChange(callback) {
    settingsListeners.push(callback);
    return () => { settingsListeners = settingsListeners.filter(l => l !== callback); };
  }

  function emitSettingsChange(changes) {
    settingsListeners.forEach(cb => cb(changes));
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') {
      const flat = {};
      for (const [key, { newValue }] of Object.entries(changes)) {
        flat[key] = newValue;
      }
      emitSettingsChange(flat);
    }
  });

  // ═══════════════════════════════════════════════════
  // Audio Engine — MediaElement tracking e pitch
  // ═══════════════════════════════════════════════════

  const connectedElements = new WeakSet();
  let currentRatio = 1.0;
  let basePlaybackRate = 1.0;
  let isRateChanging = false;
  let lastSetRate = 1.0;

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
    if (Math.abs(actualRate - lastSetRate) < 0.001) return;
    basePlaybackRate = actualRate;
    applyToMedia(media);
  }

  function connectMedia(mediaElement) {
    if (!mediaElement) return false;
    if (connectedElements.has(mediaElement)) {
      applyToMedia(mediaElement);
      return true;
    }
    basePlaybackRate = mediaElement.playbackRate || 1.0;
    mediaElement.addEventListener('ratechange', handleRateChange);
    connectedElements.add(mediaElement);
    applyToMedia(mediaElement);
    console.log('Music Re-Tuner: Audio initialized.');
    return true;
  }

  function setAudioFrequency(freq, enabled) {
    currentRatio = enabled ? hzToRatio(freq) : 1.0;
    const media = findMediaElement();
    if (media && connectedElements.has(media)) {
      applyToMedia(media);
    }
    return { connected: !!media && connectedElements.has(media), ratio: currentRatio };
  }

  function getMediaState() {
    const media = findMediaElement();
    const initialized = media ? connectedElements.has(media) : false;
    return { initialized, hasMedia: !!media, baseRate: basePlaybackRate, currentRatio };
  }

  // ═══════════════════════════════════════════════════
  // UI Injector — Botão inline + estilos
  // ═══════════════════════════════════════════════════

  const CSS = `
    #mrt-container {
      position: relative;
      display: inline-flex;
      align-items: center;
      margin-left: 8px;
      vertical-align: middle;
      z-index: 500;
    }

    #mrt-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 0 16px;
      height: 36px;
      border: none;
      border-radius: 18px;
      font-size: 14px;
      font-family: 'Roboto', Arial, sans-serif;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.2s;
      user-select: none;
    }

    html[dark] #mrt-btn,
    #mrt-btn {
      background: rgba(255, 255, 255, 0.1);
      color: #f1f1f1;
    }
    #mrt-btn:hover {
      background: rgba(255, 255, 255, 0.2);
    }
    html:not([dark]) #mrt-btn {
      background: rgba(0, 0, 0, 0.05);
      color: #0f0f0f;
    }
    html:not([dark]) #mrt-btn:hover {
      background: rgba(0, 0, 0, 0.1);
    }

    #mrt-btn .mrt-icon {
      font-size: 16px;
      color: #ff4e45;
      line-height: 1;
      transition: all 0.3s ease;
    }
    #mrt-btn.mrt-active .mrt-icon {
      color: #3ea6ff;
      text-shadow: 0 0 6px rgba(62, 166, 255, 0.4);
    }

    #mrt-dropdown {
      position: absolute;
      bottom: calc(100% + 8px);
      left: 50%;
      border-radius: 12px;
      padding: 6px 0;
      min-width: 160px;
      z-index: 10000;
      overflow: hidden;
      opacity: 0;
      pointer-events: none;
      transform: translateX(-50%) translateY(8px);
      transition: opacity 0.15s ease, transform 0.15s ease;
    }
    #mrt-dropdown.mrt-open {
      opacity: 1;
      pointer-events: auto;
      transform: translateX(-50%) translateY(0);
    }
    html[dark] #mrt-dropdown,
    #mrt-dropdown {
      background: #1f1f1f;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
    }
    html:not([dark]) #mrt-dropdown {
      background: #fff;
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
    }

    .mrt-option {
      padding: 10px 16px;
      font-size: 14px;
      font-family: 'Roboto', Arial, sans-serif;
      cursor: pointer;
      transition: background 0.12s;
      white-space: nowrap;
    }
    html[dark] .mrt-option,
    .mrt-option {
      color: #e1e1e1;
    }
    .mrt-option:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    html:not([dark]) .mrt-option {
      color: #0f0f0f;
    }
    html:not([dark]) .mrt-option:hover {
      background: rgba(0, 0, 0, 0.05);
    }
    .mrt-option.mrt-selected {
      background: #3ea6ff !important;
      color: #fff !important;
    }
  `;

  let stylesInjected = false;
  let isDropdownOpen = false;

  function injectStyles() {
    if (stylesInjected || document.getElementById('mrt-styles')) return;
    const style = document.createElement('style');
    style.id = 'mrt-styles';
    style.textContent = CSS;
    document.head.appendChild(style);
    stylesInjected = true;
  }

  function buildButton(freqText) {
    const btn = document.createElement('button');
    btn.id = 'mrt-btn';
    btn.innerHTML = `<span class="mrt-icon">\u266A</span><span id="mrt-freq-text">${freqText}</span>`;
    return btn;
  }

  function buildDropdown(currentFreq, onSelect) {
    const dropdown = document.createElement('div');
    dropdown.id = 'mrt-dropdown';
    dropdown.innerHTML = FREQ_LIST.map(f =>
      `<div class="mrt-option ${f === currentFreq ? 'mrt-selected' : ''}" data-freq="${f}" title="${FREQ_LABELS[f]}">${f} Hz</div>`
    ).join('');

    dropdown.addEventListener('click', (e) => {
      const option = e.target.closest('.mrt-option');
      if (!option) return;
      e.stopPropagation();
      const freq = parseInt(option.dataset.freq, 10);
      onSelect(freq);
    });

    return dropdown;
  }

  function closeDropdown() {
    document.getElementById('mrt-dropdown')?.classList.remove('mrt-open');
    isDropdownOpen = false;
  }

  function injectButton(container, currentFreq, enabled, onSelect) {
    injectStyles();

    const dropdown = buildDropdown(currentFreq, onSelect);
    const btn = buildButton(`${currentFreq} Hz`);
    btn.classList.toggle('mrt-active', enabled && currentFreq !== 440);

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      isDropdownOpen = !isDropdownOpen;
      dropdown.classList.toggle('mrt-open', isDropdownOpen);
    });

    container.appendChild(dropdown);
    container.appendChild(btn);
  }

  function updateButtonUI(freq, enabled) {
    const freqText = document.getElementById('mrt-freq-text');
    if (freqText) freqText.textContent = `${freq} Hz`;
    const btn = document.getElementById('mrt-btn');
    if (btn) btn.classList.toggle('mrt-active', enabled && freq !== 440);
    document.querySelectorAll('.mrt-option').forEach(el => {
      el.classList.toggle('mrt-selected', parseInt(el.dataset.freq, 10) === freq);
    });
  }

  document.addEventListener('click', closeDropdown);

  // ═══════════════════════════════════════════════════
  // SPA Router — Unified watcher
  // ═══════════════════════════════════════════════════

  let onMediaDetected = null;
  let onNavigation = null;
  let checkTimer = null;

  function throttleCheck() {
    if (checkTimer) return;
    checkTimer = setTimeout(() => {
      checkTimer = null;

      // Limpar containers orfãos na navegação SPA
      const oldContainers = document.querySelectorAll('#mrt-container');
      oldContainers.forEach(c => {
        if (!c.closest('#owner, #below')) c.remove();
      });

      onMediaDetected?.();
    }, 1000);
  }

  const domObserver = new MutationObserver(throttleCheck);

  window.addEventListener('yt-navigate-finish', () => {
    setTimeout(() => {
      onMediaDetected?.();
      onNavigation?.();
    }, 1000);
  });

  function initSpaRouter(cbMedia, cbNav) {
    onMediaDetected = cbMedia;
    onNavigation = cbNav;
    domObserver.observe(document.body, { childList: true, subtree: true });
  }

  // ═══════════════════════════════════════════════════
  // Message Handler
  // ═══════════════════════════════════════════════════

  let onMessageUpdate = null;
  let msgFreq = 440;
  let msgEnabled = false;

  chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    if (request.action === 'updateFrequency') {
      msgFreq = parseInt(request.frequency, 10);
      msgEnabled = request.enabled;
      onMessageUpdate?.({ freq: msgFreq, enabled: msgEnabled });
      sendResponse({ status: 'updated' });
    }
    if (request.action === 'getStatus') {
      const mediaState = getMediaState();
      sendResponse({
        initialized: mediaState.initialized,
        hasMedia: mediaState.hasMedia,
        pitch: msgFreq,
        enabled: msgEnabled
      });
    }
  });

  // ═══════════════════════════════════════════════════
  // Main Application
  // ═══════════════════════════════════════════════════

  let currentFreq = 440;
  let isEnabled = false;

  function isYouTube() {
    return location.hostname.includes('youtube.com');
  }

  function isWatchPage() {
    return location.pathname === '/watch';
  }

  function applyFrequency(freq, enabled) {
    currentFreq = freq;
    isEnabled = enabled;
    msgFreq = freq;
    msgEnabled = enabled;
    setAudioFrequency(freq, enabled);
    updateButtonUI(freq, enabled);
  }

  function tryConnectMedia() {
    const media = findMediaElement();
    if (media) connectMedia(media);
  }

  function tryInjectButton() {
    if (!isYouTube() || !isWatchPage()) return;

    // Limpar TODOS os containers orfãos (YouTube SPA recreates #owner)
    const allContainers = document.querySelectorAll('#mrt-container');
    let existingValid = false;
    allContainers.forEach(c => {
      if (c.closest('#owner')) {
        existingValid = true;
      } else {
        c.remove();
      }
    });
    if (existingValid) return;

    const anchor =
      document.querySelector('#owner #subscribe-button') ||
      document.querySelector('#subscribe-button') ||
      document.querySelector('#owner');

    if (!anchor) return;

    const container = document.createElement('div');
    container.id = 'mrt-container';

    injectButton(container, currentFreq, isEnabled, (freq) => {
      const newEnabled = freq !== 440;
      applyFrequency(freq, newEnabled);
      saveSettings({ frequency: String(freq), enabled: newEnabled });
    });

    anchor.insertAdjacentElement('afterend', container);
  }

  // Message handler integration
  onMessageUpdate = ({ freq, enabled }) => {
    applyFrequency(freq, enabled);
    saveSettings({ frequency: String(freq), enabled });
  };

  // Settings change listener
  onSettingsChange((changes) => {
    if (changes.frequency !== undefined || changes.enabled !== undefined) {
      const freq = parseInt(changes.frequency ?? currentFreq, 10);
      const enabled = changes.enabled ?? isEnabled;
      applyFrequency(freq, enabled);
      updateButtonUI(freq, enabled);
    }
  });

  // SPA Router
  initSpaRouter(tryConnectMedia, () => {
    tryInjectButton();
    tryConnectMedia();
  });

  // Bootstrap
  async function bootstrap() {
    const saved = await loadSettings();
    currentFreq = parseInt(saved.frequency, 10);
    isEnabled = saved.enabled;
    msgFreq = currentFreq;
    msgEnabled = isEnabled;

    tryInjectButton();
    tryConnectMedia();

    console.log('Music Re-Tuner v3.0 loaded.');
  }

  bootstrap();
})();
