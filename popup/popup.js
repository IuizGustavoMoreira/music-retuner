// Config duplicado no popup pois chrome.extensions não suportam imports cross-context
// Mantido em sync com content/modules/config.js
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

document.addEventListener('DOMContentLoaded', () => {
  const frequencySelect = document.getElementById('frequencySelect');
  const enabledToggle = document.getElementById('enabledToggle');
  const statusIndicator = document.getElementById('statusIndicator');
  const connectionStatus = document.getElementById('connectionStatus');
  const errorBanner = document.getElementById('errorBanner');
  const errorMessage = document.getElementById('errorMessage');

  // Generate options dynamically from config
  frequencySelect.innerHTML = FREQ_LIST
    .map(f => `<option value="${f}">${f} Hz — ${FREQ_LABELS[f]}</option>`)
    .join('');

  // Load saved settings
  chrome.storage.local.get(['frequency', 'enabled'], (result) => {
    if (result.frequency) frequencySelect.value = result.frequency;
    if (result.enabled !== undefined) {
      enabledToggle.checked = result.enabled;
      updateStatusIndicator(result.enabled);
    } else {
      enabledToggle.checked = true;
      updateStatusIndicator(true);
    }
    checkConnection();
  });

  // Event listeners
  frequencySelect.addEventListener('change', saveAndApplySettings);
  enabledToggle.addEventListener('change', () => {
    updateStatusIndicator(enabledToggle.checked);
    saveAndApplySettings();
  });

  function updateStatusIndicator(isEnabled) {
    statusIndicator.classList.toggle('active', isEnabled);
  }

  function showConnectionStatus(text, isError) {
    connectionStatus.textContent = text;
    connectionStatus.classList.toggle('error', isError);
  }

  function showBanner(message) {
    errorBanner.style.display = 'flex';
    errorMessage.textContent = message;
  }

  function hideBanner() {
    errorBanner.style.display = 'none';
  }

  async function checkConnection() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        showConnectionStatus('Nenhuma aba ativa', false);
        return;
      }

      try {
        const response = await chrome.tabs.sendMessage(tab.id, { action: 'getStatus' });
        if (response && response.initialized) {
          showConnectionStatus('Conectado', false);
          statusIndicator.classList.add('connected');
        } else if (response && response.hasMedia) {
          showConnectionStatus('Mídia detectada', false);
        } else {
          showConnectionStatus('Aguardando mídia', false);
        }
        hideBanner();
      } catch {
        showConnectionStatus('Script não carregado', true);
        showBanner('A extensão não está ativa nesta aba. Tente recarregar a página.');
      }
    } catch {
      showConnectionStatus('Erro', true);
    }
  }

  async function saveAndApplySettings() {
    const frequency = frequencySelect.value;
    const enabled = enabledToggle.checked;

    hideBanner();

    chrome.storage.local.set({ frequency, enabled }, () => {
      chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        if (!tabs[0]) return;
        try {
          await chrome.tabs.sendMessage(tabs[0].id, {
            action: 'updateFrequency',
            frequency,
            enabled
          });
          hideBanner();
        } catch {
          showBanner('Não foi possível aplicar a frequência. Recarregue a página.');
        }
      });
    });
  }
});
