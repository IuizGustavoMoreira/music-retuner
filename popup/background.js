// ═══════════════════════════════════════════════════
// Background Service Worker — Single Source of Truth
// ═══════════════════════════════════════════════════

const DEFAULTS = {
  frequency: '432',
  enabled: true
};

// Inicializar settings no startup
async function initSettings() {
  const result = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const settings = { ...DEFAULTS, ...result };
  await chrome.storage.local.set(settings);
}

// Broadcast settings para todos os content scripts
async function broadcastSettings(changes) {
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    try {
      await chrome.tabs.sendMessage(tab.id, {
        action: 'updateFrequency',
        frequency: changes.frequency || (await chrome.storage.local.get('frequency')).frequency,
        enabled: changes.enabled !== undefined ? changes.enabled : (await chrome.storage.local.get('enabled')).enabled
      }).catch(() => {});
    } catch {}
  }
}

// Sync cross-device
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    const flatChanges = {};
    for (const [key, { newValue }] of Object.entries(changes)) {
      flatChanges[key] = newValue;
    }
    broadcastSettings(flatChanges);
  }
});

// Alarm para verificar tabs ativas periodicamente
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'media-check') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
    if (tab) {
      chrome.tabs.sendMessage(tab.id, { action: 'getStatus' }).catch(() => {});
    }
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  await initSettings();
  chrome.alarms.create('media-check', { periodInMinutes: 5 });
});

initSettings();
chrome.alarms.create('media-check', { periodInMinutes: 5 });
