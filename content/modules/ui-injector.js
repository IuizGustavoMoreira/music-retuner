// ═══════════════════════════════════════════════════
// UI Injector — Botão inline do YouTube + estilos
// ═══════════════════════════════════════════════════

import { FREQ_LIST, FREQ_LABELS } from './config.js';

let onFrequencySelect = null;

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
  if (stylesInjected || document.getElementById('mrt-styles')) {
    return;
  }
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
    closeDropdown();
    onSelect(freq);
  });

  return dropdown;
}

function closeDropdown() {
  const dropdown = document.getElementById('mrt-dropdown');
  dropdown?.classList.remove('mrt-open');
  isDropdownOpen = false;
}

export function initButton(container, currentFreq, enabled, onSelect) {
  injectStyles();

  if (document.getElementById('mrt-container')) {
    return;
  }

  onFrequencySelect = onSelect;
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

export function updateButtonUI(freq, enabled) {
  const freqText = document.getElementById('mrt-freq-text');
  if (freqText) freqText.textContent = `${freq} Hz`;

  const btn = document.getElementById('mrt-btn');
  if (btn) {
    btn.classList.toggle('mrt-active', enabled && freq !== 440);
  }

  document.querySelectorAll('.mrt-option').forEach(el => {
    el.classList.toggle('mrt-selected', parseInt(el.dataset.freq, 10) === freq);
  });
}

// Close dropdown on outside click
document.addEventListener('click', closeDropdown);
