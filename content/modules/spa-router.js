// ═══════════════════════════════════════════════════
// SPA Router — Unified watcher para navegação do YouTube
// Consolida MutationObserver + yt-navigate-finish em um único controle
// ═══════════════════════════════════════════════════

let onMediaFound = null;
let onNavigateFinish = null;
let checkTimer = null;

function throttleCheck() {
  if (checkTimer) return;
  checkTimer = setTimeout(() => {
    checkTimer = null;
    onMediaFound?.();
  }, 1000);
}

const observer = new MutationObserver(throttleCheck);

window.addEventListener('yt-navigate-finish', () => {
  setTimeout(() => {
    onMediaFound?.();
    onNavigateFinish?.();
  }, 1000);
});

export function init({ onMediaDetected, onNavigation }) {
  onMediaFound = onMediaDetected;
  onNavigateFinish = onNavigation;
  observer.observe(document.body, { childList: true, subtree: true });
}
