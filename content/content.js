(() => {
  'use strict';

  // ═══════════════════════════════════════════════════
  // Configuration
  // ═══════════════════════════════════════════════════
  // Frequências apresentadas na interface
  const FREQ_LIST = [440, 174, 285, 396, 417, 432, 528, 639, 741, 852, 963];

  const FREQ_LABELS = {
    440: 'Padrão (440Hz)',
    174: 'Alívio (174Hz)',
    285: 'Regeneração (285Hz)',
    396: 'Libertação (396Hz)',
    417: 'Mudança (417Hz)',
    432: 'Natureza (432Hz)',
    528: 'Milagres (528Hz)',
    639: 'Conexão (639Hz)',
    741: 'Intuição (741Hz)',
    852: 'Espiritual (852Hz)',
    963: 'Despertar (963Hz)'
  };

  function hzToRatio(hz) {
    if (hz === 440) return 1.0;

    // Mapeamento de como devemos sintonizar o A4 (Lá) para que a escala harmônica 
    // atinja as frequências mágicas (Solfeggio) sem distorcer as vozes.
    const a4_tuning_map = {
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

    const targetA4 = a4_tuning_map[hz] || hz;
    return targetA4 / 440;
  }

  // ═══════════════════════════════════════════════════
  // State
  // ═══════════════════════════════════════════════════
  let currentFreq = 440;
  let isEnabled = false;
  let basePlaybackRate = 1.0;
  let isRateChanging = false;
  let currentRatio = 1.0;
  let lastSetRate = 1.0;
  const connectedElements = new WeakSet();

  // ═══════════════════════════════════════════════════
  // CSS Injection
  // ═══════════════════════════════════════════════════
  function injectStyles() {
    if (document.getElementById('mrt-styles')) return;
    const style = document.createElement('style');
    style.id = 'mrt-styles';
    style.textContent = `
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

      /* Dark theme (default for YouTube) */
      html[dark] #mrt-btn,
      #mrt-btn {
        background: rgba(255, 255, 255, 0.1);
        color: #f1f1f1;
      }
      html[dark] #mrt-btn:hover,
      #mrt-btn:hover {
        background: rgba(255, 255, 255, 0.2);
      }

      /* Light theme */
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
      }

      #mrt-btn.mrt-active .mrt-icon {
        color: #3ea6ff;
        text-shadow: 0 0 6px rgba(62, 166, 255, 0.4);
      }

      /* Dropdown */
      #mrt-dropdown {
        position: absolute;
        bottom: calc(100% + 8px);
        left: 50%;
        transform: translateX(-50%);
        border-radius: 12px;
        padding: 6px 0;
        min-width: 140px;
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
        background: #ffffff;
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
      html[dark] .mrt-option:hover,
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
    document.head.appendChild(style);
  }

  // ═══════════════════════════════════════════════════
  // YouTube Inline Button
  // ═══════════════════════════════════════════════════
  function isYouTube() {
    return location.hostname.includes('youtube.com');
  }

  function isWatchPage() {
    return location.pathname === '/watch';
  }

  function injectButton() {
    if (!isYouTube() || !isWatchPage()) return;
    if (document.getElementById('mrt-container')) return;

    // Find the subscribe button area
    const anchor =
      document.querySelector('#owner #subscribe-button') ||
      document.querySelector('#subscribe-button') ||
      document.querySelector('#owner');

    if (!anchor) return;

    // Build container
    const container = document.createElement('div');
    container.id = 'mrt-container';

    // Button
    const btn = document.createElement('button');
    btn.id = 'mrt-btn';
    btn.className = isEnabled ? 'mrt-active' : '';
    btn.innerHTML = `<span class="mrt-icon">\u266A</span><span id="mrt-freq-text">${currentFreq} Hz</span>`;

    // Dropdown
    const dropdown = document.createElement('div');
    dropdown.id = 'mrt-dropdown';
    dropdown.innerHTML = FREQ_LIST.map(f =>
      `<div class="mrt-option ${f === currentFreq ? 'mrt-selected' : ''}" data-freq="${f}" title="${FREQ_LABELS[f]}">${f} Hz</div>`
    ).join('');

    container.appendChild(dropdown);
    container.appendChild(btn);

    // Insert after subscribe button
    anchor.insertAdjacentElement('afterend', container);

    // -- Events --
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('mrt-open');
    });

    dropdown.addEventListener('click', (e) => {
      const option = e.target.closest('.mrt-option');
      if (!option) return;
      e.stopPropagation();

      const freq = parseInt(option.dataset.freq, 10);
      selectFrequency(freq);
      dropdown.classList.remove('mrt-open');
    });

    // Close dropdown on outside click
    document.addEventListener('click', () => {
      dropdown.classList.remove('mrt-open');
    });
  }

  function updateButtonUI() {
    const freqText = document.getElementById('mrt-freq-text');
    if (freqText) freqText.textContent = `${currentFreq} Hz`;

    const btn = document.getElementById('mrt-btn');
    if (btn) {
      btn.classList.toggle('mrt-active', isEnabled && currentFreq !== 440);
    }

    // Update dropdown selection
    document.querySelectorAll('.mrt-option').forEach(el => {
      el.classList.toggle('mrt-selected', parseInt(el.dataset.freq, 10) === currentFreq);
    });
  }

  function selectFrequency(freq) {
    currentFreq = freq;
    isEnabled = freq !== 440;

    currentRatio = isEnabled ? hzToRatio(freq) : 1.0;
    applyPitch();
    updateButtonUI();
    saveSettings();
  }

  // ═══════════════════════════════════════════════════
  // Audio Processing
  // ═══════════════════════════════════════════════════
  function findMediaElement() {
    return document.querySelector('video') || document.querySelector('audio');
  }

  function applyPitch() {
    const media = findMediaElement();
    if (!media) return;
    if (!connectedElements.has(media)) {
      initAudio(media);
    } else {
      updateMediaRate(media);
    }
  }

  function updateMediaRate(media) {
    isRateChanging = true;

    // Desativa a preservação do pitch original para permitir que
    // a alteração de velocidade modifique a afinação com qualidade máxima, sem artefato robótico.
    media.preservesPitch = (currentRatio === 1.0);
    if ('mozPreservesPitch' in media) media.mozPreservesPitch = (currentRatio === 1.0);
    if ('webkitPreservesPitch' in media) media.webkitPreservesPitch = (currentRatio === 1.0);

    const targetRate = basePlaybackRate * currentRatio;
    lastSetRate = targetRate;
    media.playbackRate = targetRate;

    setTimeout(() => { isRateChanging = false; }, 50);
  }

  function handleRateChange(e) {
    if (isRateChanging) return;
    const media = e.target;
    const actualRate = media.playbackRate;

    // Se a taxa atual é o que nós mesmos definimos, ignorar (evento atrasado da própria extensão)
    if (Math.abs(actualRate - lastSetRate) < 0.001) return;

    // O usuário ou o YouTube alterou a velocidade nativamente. Atualizamos o base rate.
    basePlaybackRate = actualRate;
    updateMediaRate(media);
  }

  function initAudio(mediaElement = null) {
    const media = mediaElement || findMediaElement();
    if (!media) return;
    if (connectedElements.has(media)) {
      updateMediaRate(media);
      return;
    }

    basePlaybackRate = media.playbackRate || 1.0;
    media.addEventListener('ratechange', handleRateChange);
    connectedElements.add(media);

    updateMediaRate(media);
    console.log('Music Re-Tuner: Audio initialized in HQ Native Mode.');
  }

  // ═══════════════════════════════════════════════════
  // Settings Persistence
  // ═══════════════════════════════════════════════════
  function loadSettings() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['frequency', 'enabled'], (result) => {
        if (result.frequency) {
          currentFreq = parseInt(result.frequency, 10);
        }
        if (result.enabled !== undefined) {
          isEnabled = result.enabled;
        }
        resolve();
      });
    });
  }

  function saveSettings() {
    chrome.storage.local.set({
      frequency: String(currentFreq),
      enabled: isEnabled
    });
  }

  // ═══════════════════════════════════════════════════
  // Message Listener (communication with popup)
  // ═══════════════════════════════════════════════════
  chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    if (request.action === 'updateFrequency') {
      const freq = parseInt(request.frequency, 10);
      const enabled = request.enabled;

      currentFreq = freq;
      isEnabled = enabled;

      currentRatio = enabled ? hzToRatio(freq) : 1.0;
      applyPitch();
      updateButtonUI();

      sendResponse({ status: 'updated' });
      return true; // async response
    }

    if (request.action === 'getStatus') {
      const media = findMediaElement();
      const isInit = media ? connectedElements.has(media) : false;
      sendResponse({ initialized: isInit, pitch: currentFreq, enabled: isEnabled });
    }
  });

  // ═══════════════════════════════════════════════════
  // Observers
  // ═══════════════════════════════════════════════════

  // Single throttled observer para reagir a mutacoes sem congelar a UI
  let observerTimer = null;
  const domObserver = new MutationObserver(() => {
    if (observerTimer) return;

    // Executa as checagens no máximo a cada 1000ms
    observerTimer = setTimeout(() => {
      observerTimer = null;

      const media = findMediaElement();
      if (media && !connectedElements.has(media)) {
        initAudio();
      }

      if (isYouTube() && isWatchPage() && !document.getElementById('mrt-container')) {
        injectButton();
      }
    }, 1000);
  });

  // Listener nativo do YouTube para navegação (faster than waiting for DOM mutations via interval)
  window.addEventListener('yt-navigate-finish', () => {
    setTimeout(() => {
      injectButton();
      const media = findMediaElement();
      if (media && !connectedElements.has(media)) {
        initAudio();
      }
    }, 1000);
  });

  // ═══════════════════════════════════════════════════
  // Bootstrap
  // ═══════════════════════════════════════════════════
  async function bootstrap() {
    await loadSettings();
    injectStyles();

    // Setup ratio
    currentRatio = isEnabled ? hzToRatio(currentFreq) : 1.0;

    // Start observer
    domObserver.observe(document.body, { childList: true, subtree: true });

    // Initial injection attempts
    injectButton();
    initAudio();

    // Periodic fallback: ensure button is present and audio is connected
    setInterval(() => {
      if (isYouTube() && isWatchPage() && !document.getElementById('mrt-container')) {
        injectButton();
      }
      const media = findMediaElement();
      if (media && !connectedElements.has(media)) {
        initAudio();
      }
    }, 3000);

    console.log('Music Re-Tuner content script loaded.');
  }

  bootstrap();
})();
