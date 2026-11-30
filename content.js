let runtime;

try {
  runtime = window.browser.runtime;
} catch {
  runtime = window.chrome.runtime;
}

const forceBrowserDefault = function(e){
  e.stopImmediatePropagation();
  return true;
};

runtime.onMessage.addListener(({ active }) => {
  if (active) {
    window.addEventListener('copy', forceBrowserDefault, true);
    window.addEventListener('cut', forceBrowserDefault, true);
    window.addEventListener('paste', forceBrowserDefault, true);
  } else {
    window.removeEventListener('copy', forceBrowserDefault, true);
    window.removeEventListener('cut', forceBrowserDefault, true);
    window.removeEventListener('paste', forceBrowserDefault, true);
  }
});

runtime.sendMessage({ didLoad: true });
