let runtime;

try {
  runtime = window.browser.runtime;
} catch {
  runtime = window.chrome.runtime;
}

let active = false;

const forceBrowserDefault = function(event) {
  if (active) {
    event.stopImmediatePropagation();
  }
};

window.addEventListener('copy', forceBrowserDefault, true);
window.addEventListener('cut', forceBrowserDefault, true);
window.addEventListener('paste', forceBrowserDefault, true);

runtime.onMessage.addListener(({ active: nextActive, recheck }) => {
  if (recheck === true) {
    runtime.sendMessage({ didLoad: true });
    return;
  }
  if (typeof nextActive === 'boolean') {
    active = nextActive;
  }
});

runtime.sendMessage({ didLoad: true });
