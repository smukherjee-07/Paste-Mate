import DFWP, { Rule, Rules, RuleView, local } from "./dfwp.js";
const { browser, storage } = DFWP;

document.addEventListener('DOMContentLoaded', () => {
  const scratchpad = document.querySelector('#scratchpad-text');
  const scratchpadCount = document.querySelector('#scratchpad-count');
  const scratchpadStatus = document.querySelector('#scratchpad-status');
  const scratchpadCopyStatus = document.querySelector('#scratchpad-copy-status');
  const scratchpadClear = document.querySelector('#scratchpad-clear');
  const scratchpadButtons = document.querySelectorAll('.scratchpad-actions button');
  let saveTimer;
  let clearTimer;
  let clearArmed = false;
  let scratchpadLoaded = false;
  let revision = 0;
  let savedRevision = 0;
  let saveQueue = Promise.resolve();

  const updateCount = () => {
    scratchpadCount.textContent = `${Array.from(scratchpad.value).length} characters`;
  };

  const persistScratchpad = () => {
    if (!scratchpadLoaded || revision === savedRevision) return Promise.resolve();

    const saveRevision = revision;
    const value = {
      version: 1,
      text: scratchpad.value,
      updatedAt: new Date().toISOString()
    };
    scratchpadStatus.textContent = 'Saving…';

    const write = saveQueue.then(() => local.set({ scratchpad: value }));
    saveQueue = write.catch(() => {});
    return write.then(() => {
      if (saveRevision === revision) {
        savedRevision = saveRevision;
        scratchpadStatus.textContent = 'Saved';
      }
    }).catch(() => {
      if (saveRevision === revision) {
        scratchpadStatus.textContent = "Couldn't save";
      }
    });
  };

  const enableScratchpad = () => {
    scratchpad.disabled = false;
    scratchpadButtons.forEach(button => { button.disabled = false; });
  };

  const flushScratchpad = () => {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    return persistScratchpad();
  };

  scratchpad.addEventListener('input', () => {
    revision += 1;
    updateCount();
    scratchpadStatus.textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = undefined;
      persistScratchpad();
    }, 400);
  });

  local.get({ scratchpad: { version: 1, text: '', updatedAt: null } }).then(({ scratchpad: value }) => {
    scratchpad.value = value && value.version === 1 && typeof value.text === 'string' ? value.text : '';
    updateCount();
    scratchpadLoaded = true;
    scratchpadStatus.textContent = 'Saved';
    enableScratchpad();
  }).catch(() => {
    scratchpadLoaded = true;
    scratchpadStatus.textContent = "Couldn't load";
    enableScratchpad();
  });

  document.querySelector('#scratchpad-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(scratchpad.value);
      scratchpadCopyStatus.textContent = 'Copied';
    } catch {
      const temporary = document.createElement('textarea');
      temporary.value = scratchpad.value;
      temporary.setAttribute('readonly', '');
      temporary.style.position = 'fixed';
      temporary.style.opacity = '0';
      document.body.appendChild(temporary);
      temporary.select();
      try {
        if (!document.execCommand('copy')) throw new Error('Copy failed');
        scratchpadCopyStatus.textContent = 'Copied';
      } catch {
        scratchpadCopyStatus.textContent = 'Copy failed';
      }
      temporary.remove();
    }
  });

  document.querySelector('#scratchpad-select').addEventListener('click', () => {
    scratchpad.focus();
    scratchpad.select();
  });

  const resetClearButton = () => {
    clearArmed = false;
    scratchpadClear.textContent = 'Clear';
    clearTimeout(clearTimer);
  };

  scratchpadClear.addEventListener('click', () => {
    if (clearArmed) {
      resetClearButton();
      scratchpad.value = '';
      scratchpad.dispatchEvent(new Event('input', { bubbles: true }));
      scratchpad.focus();
      return;
    }

    clearArmed = true;
    scratchpadClear.textContent = 'Confirm clear';
    clearTimer = setTimeout(resetClearButton, 3000);
  });

  window.addEventListener('pagehide', flushScratchpad);

  const add = document.querySelector('.add');
  const cancel = document.querySelector('.cancel');
  const container = document.querySelector('.container');
  const form = document.querySelector('.form');
  const options = document.querySelector('.options');
  const siteHost = document.querySelector('#site-host');
  const siteStatus = document.querySelector('#site-status');
  const siteToggle = document.querySelector('#site-toggle');
  const toggleLabel = document.querySelector('#site-toggle-label');
  const rulesStatus = document.querySelector('#rules-status');
  let rules = new Rules();
  let tab;
  let hostname = '';
  let rulesDirty = false;
  let siteSavePending = false;

  const currentHostRules = () => hostname
    ? rules.filter(rule => Rule.normalizeHostname(rule.value) === hostname)
    : [];

  const renderSiteState = (message = '') => {
    const enabled = currentHostRules().length > 0;
    siteToggle.setAttribute('aria-checked', String(enabled));
    siteToggle.setAttribute('aria-label', `${enabled ? 'Disable' : 'Enable'} protection for ${hostname || 'this site'}`);
    toggleLabel.textContent = enabled ? 'On' : 'Off';
    if (message) {
      siteStatus.textContent = message;
    } else if (rulesDirty) {
      siteStatus.textContent = 'Save or cancel rule edits before toggling.';
    } else {
      siteStatus.textContent = enabled ? 'Copy, cut and paste are enabled here.' : 'Copy, cut and paste protection is off.';
    }
    siteToggle.disabled = !hostname || rulesDirty || siteSavePending;
    add.disabled = !hostname || rulesDirty || siteSavePending || enabled;
    add.title = enabled ? 'A rule for this hostname is already listed.' : '';
  };

  const attachRemoveSave = (row) => {
    const remove = row.querySelector('.delete');
    if (!remove) return;

    remove.addEventListener('click', async () => {
      rulesDirty = true;
      renderSiteState();
      const error = rules.validationError();
      if (error) {
        rulesStatus.textContent = error;
        window.alert(error);
        return;
      }
      try {
        await storage.set({ rules: rules.serialize() });
        window.close();
      } catch {
        rulesStatus.textContent = "Couldn't save website rules.";
      }
    });
  };

  const renderRules = () => {
    container.replaceChildren();
    if (!tab || !tab.url) return;
    const matching = rules.filter(rule => rule.test(tab.url));
    matching.forEach(rule => {
      new RuleView(rule, rules).render(container, '#existing');
      attachRemoveSave(container.lastElementChild);
    });
  };

  container.addEventListener('input', () => {
    rulesDirty = true;
    renderSiteState();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const error = rules.validationError();
    if (error) {
      window.alert(error);
      return;
    }
    rulesStatus.textContent = 'Saving…';
    try {
      await storage.set({ rules: rules.serialize() });
      rulesStatus.textContent = 'Saved';
      window.close();
    } catch {
      rulesStatus.textContent = "Couldn't save rules.";
    }
  });

  add.addEventListener('click', () => {
    if (!hostname || currentHostRules().length) return;
    const rule = new Rule(hostname);
    rules.add(rule);
    new RuleView(rule, rules).render(container, '#new');
    rulesDirty = true;
    renderSiteState();
  });

  siteToggle.addEventListener('click', async () => {
    if (!hostname || rulesDirty || siteSavePending) return;

    const previous = new Rules(rules.array.map(rule => new Rule(rule.value)));
    const enable = currentHostRules().length === 0;
    if (enable) {
      rules.add(new Rule(hostname));
    } else {
      currentHostRules().forEach(rule => rules.delete(rule));
    }

    siteSavePending = true;
    renderSiteState('Saving protection setting…');
    let statusMessage;
    try {
      await storage.set({ rules: rules.serialize() });
      rulesDirty = false;
      renderRules();
      statusMessage = enable ? 'Protection enabled for this site.' : 'Protection disabled for this site.';
    } catch {
      rules = previous;
      renderRules();
      statusMessage = "Couldn't update protection.";
    } finally {
      siteSavePending = false;
      renderSiteState(statusMessage);
    }
  });

  cancel.addEventListener('click', () => {
    window.close();
  });

  options.addEventListener('click', () => {
    browser.runtime.openOptionsPage();
  });

  storage.get({ rules: [] }, ({ rules: values }) => {
    rules = Rules.deserialize(values);

    browser.tabs.query({ active: true, windowId: browser.windows.WINDOW_ID_CURRENT }, ([activeTab]) => {
      tab = activeTab;
      try {
        const url = new URL(tab && tab.url);
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          hostname = Rule.normalizeHostname(url.hostname) || '';
        }
      } catch { }

      if (!hostname) {
        siteHost.textContent = 'Unavailable on this page';
        siteStatus.textContent = 'Protection rules work on regular websites.';
        siteToggle.disabled = true;
        add.disabled = true;
        add.title = 'This page does not have a supported hostname.';
        renderRules();
        return;
      }

      siteHost.textContent = hostname;
      renderRules();
      renderSiteState();
      if (currentHostRules().length) {
        add.disabled = true;
        add.title = 'A rule for this hostname is already listed.';
      }
    });
  });
});
