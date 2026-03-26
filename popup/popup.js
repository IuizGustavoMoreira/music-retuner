document.addEventListener('DOMContentLoaded', () => {
    const frequencySelect = document.getElementById('frequencySelect');
    const enabledToggle = document.getElementById('enabledToggle');
    const statusIndicator = document.getElementById('statusIndicator');

    // Load saved settings
    chrome.storage.local.get(['frequency', 'enabled'], (result) => {
        if (result.frequency) {
            frequencySelect.value = result.frequency;
        }
        if (result.enabled !== undefined) {
            enabledToggle.checked = result.enabled;
            updateStatusIndicator(result.enabled);
        } else {
            // Default enabled
            enabledToggle.checked = true;
            updateStatusIndicator(true);
        }
    });

    // Event Listeners
    frequencySelect.addEventListener('change', () => {
        saveAndApplySettings();
    });

    enabledToggle.addEventListener('change', () => {
        updateStatusIndicator(enabledToggle.checked);
        saveAndApplySettings();
    });

    function updateStatusIndicator(isEnabled) {
        if (isEnabled) {
            statusIndicator.classList.add('active');
        } else {
            statusIndicator.classList.remove('active');
        }
    }

    function saveAndApplySettings() {
        const frequency = frequencySelect.value;
        const enabled = enabledToggle.checked;

        // Save to storage
        chrome.storage.local.set({ frequency, enabled }, () => {
            console.log('Settings saved');
        });

        // Send to current tab
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    action: "updateFrequency",
                    frequency: frequency,
                    enabled: enabled
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        // Content script might not be loaded yet (e.g. on chrome:// pages)
                        console.log("Could not send message to tab: ", chrome.runtime.lastError.message);
                    } else {
                        console.log("Message sent to tab, response:", response);
                    }
                });
            }
        });
    }
});
