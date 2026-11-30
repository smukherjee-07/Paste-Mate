const preventFor = id => event => {
  if (event.target instanceof Element && event.target.id === id) {
    event.preventDefault();
  }
};

// These capture-phase blockers are limited to their labelled inputs.
document.addEventListener('paste', preventFor('paste-doc-capture'), true);
window.addEventListener('paste', preventFor('paste-window-capture'), true);
document.addEventListener('cut', preventFor('cut-doc-capture'), true);
window.addEventListener('cut', preventFor('cut-window-capture'), true);

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('paste-element').addEventListener('paste', event => event.preventDefault());
  document.addEventListener('paste', preventFor('paste-doc-bubble'));

  document.getElementById('cut-element').addEventListener('cut', event => event.preventDefault());
  document.addEventListener('cut', preventFor('cut-doc-bubble'));

  document.getElementById('paste-keydown').addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') {
      event.preventDefault();
    }
  });
  document.getElementById('paste-beforeinput').addEventListener('beforeinput', event => {
    if (event.inputType === 'insertFromPaste') {
      event.preventDefault();
    }
  });

  document.getElementById('informational').addEventListener('contextmenu', event => event.preventDefault());
  document.getElementById('informational').addEventListener('selectstart', event => event.preventDefault());
});
