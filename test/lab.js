// Register capture listeners in the head, before the page body is parsed.
document.addEventListener('paste', event => event.preventDefault(), true);
window.addEventListener('paste', event => event.preventDefault(), true);
document.addEventListener('cut', event => event.preventDefault(), true);
window.addEventListener('cut', event => event.preventDefault(), true);

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('paste-element').addEventListener('paste', event => event.preventDefault());
  document.addEventListener('paste', event => event.preventDefault());

  document.getElementById('cut-element').addEventListener('cut', event => event.preventDefault());
  document.addEventListener('cut', event => event.preventDefault());

  document.querySelectorAll('input').forEach(input => {
    input.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') {
        event.preventDefault();
      }
    });
    input.addEventListener('beforeinput', event => {
      if (event.inputType === 'insertFromPaste') {
        event.preventDefault();
      }
    });
  });

  document.getElementById('informational').addEventListener('contextmenu', event => event.preventDefault());
  document.getElementById('informational').addEventListener('selectstart', event => event.preventDefault());
});
