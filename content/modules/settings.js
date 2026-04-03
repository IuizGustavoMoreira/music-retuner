// ═══════════════════════════════════════════════════
// Settings — Wrapper promisificado para chrome.storage
// ═══════════════════════════════════════════════════

const DEFAULTS = {
  frequency: '440',
  enabled: true
};

let listeners = [];

export async function loadSettings() {
  try {
    const result = await chrome.storage.local.get(Object.keys(DEFAULTS));
    return { ...DEFAULTS, ...result };
  } catch (err) {
    console.warn('Failed to load settings:', err);
    return { ...DEFAULTS };
  }
}

export async function saveSettings(settings) {
  try {
    await chrome.storage.local.set(settings);
    emitChange(settings);
  } catch (err) {
    console.warn('Failed to save settings:', err);
  }
}

export function onChange(callback) {
  listeners.push(callback);
  return () => { listeners = listeners.filter(l => l !== callback); };
}

function emitChange(changes) {
  listeners.forEach(cb => cb(changes));
}

// Listen for changes from other contexts (popup ↔ content script ↔ service worker)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    const flatChanges = {};
    for (const [key, { newValue }] of Object.entries(changes)) {
      flatChanges[key] = newValue;
    }
    emitChange(flatChanges);
  }
});
