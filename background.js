import DFWP, { Rules } from "./dfwp.js";
const { browser, storage } = DFWP;
let rules = new Rules();
let readAgain = false;
let rulesRead = null;
let rulesRevision = 0;

const readStoredRules = () => new Promise((resolve, reject) => {
  let settled = false;
  const finish = (result, error) => {
    if (settled) return;
    settled = true;
    const apiError = browser.runtime.lastError;
    if (error || apiError) {
      reject(error || new Error(apiError.message));
    } else {
      resolve(Array.isArray(result && result.rules) ? result.rules : []);
    }
  };

  try {
    const request = storage.get({ rules: [] }, result => finish(result));
    if (request && typeof request.then === 'function') {
      request.then(result => finish(result), error => finish(undefined, error));
    }
  } catch (error) {
    finish(undefined, error);
  }
});

const startRulesRead = () => {
  const read = async () => {
    while (readAgain) {
      readAgain = false;
      try {
        rules = Rules.deserialize(await readStoredRules());
      } catch (error) {
        rules = new Rules();
        console.error('Paste Mate could not read website rules; protection is inactive until rules can be loaded.', error);
      }
      rulesRevision += 1;
    }
  };

  const pending = read();
  rulesRead = pending.finally(() => {
    rulesRead = null;
    if (readAgain) startRulesRead();
  });
  return rulesRead;
};

const refreshRules = () => {
  readAgain = true;
  return rulesRead || startRulesRead();
};

const getLatestRules = async () => {
  while (true) {
    if (!rulesRead && readAgain) startRulesRead();
    const pending = rulesRead;
    if (pending) await pending;
    if (!rulesRead && !readAgain) {
      return { currentRules: rules, revision: rulesRevision };
    }
  }
};

const sendFrameState = async ({ tabId, frameId, documentId, url }) => {
  if (!Number.isInteger(tabId) || !Number.isInteger(frameId)) return;

  while (true) {
    const { currentRules, revision } = await getLatestRules();
    const active = typeof url === 'string' && currentRules.some(rule => rule.test(url));
    if (revision !== rulesRevision || rulesRead || readAgain) continue;

    if (frameId === 0) {
      void updateTabTitle(tabId);
    }

    const target = documentId ? { documentId } : { frameId };
    try {
      await browser.tabs.sendMessage(tabId, { active }, target);
    } catch { }

    if (revision === rulesRevision && !rulesRead && !readAgain) return;
  }
};

const updateTabTitle = async (tabId) => {
  while (true) {
    const { currentRules, revision } = await getLatestRules();
    let tab;
    try {
      tab = await browser.tabs.get(tabId);
    } catch {
      return;
    }
    if (!tab) return;

    const active = typeof tab.url === 'string' && currentRules.some(rule => rule.test(tab.url));
    if (revision !== rulesRevision || rulesRead || readAgain) continue;

    let currentTab;
    try {
      currentTab = await browser.tabs.get(tabId);
    } catch {
      return;
    }
    if (!currentTab || currentTab.url !== tab.url || revision !== rulesRevision || rulesRead || readAgain) continue;

    try {
      await browser.action.setTitle({
        title: 'Paste Mate (' + (active ? 'active' : 'inactive') + ')',
        tabId
      });
    } catch {
      return;
    }
    return;
  }
};
const recheckFrames = async () => {
  let tabs;
  try {
    tabs = await browser.tabs.query({});
  } catch (error) {
    console.error('Paste Mate could not list tabs for a rules refresh.', error);
    return;
  }

  await Promise.all(tabs.map(async tab => {
    try {
      await browser.tabs.sendMessage(tab.id, { recheck: true });
    } catch { }
  }));
};

browser.runtime.onMessage.addListener((message, sender) => {
  if (message && message.didLoad === true && sender && sender.tab) {
    void sendFrameState({
      tabId: sender.tab.id,
      frameId: sender.frameId,
      documentId: sender.documentId,
      url: sender.url
    });
  }
});

browser.storage.onChanged.addListener((changes) => {
  if (!changes.rules) return;
  void refreshRules().then(recheckFrames);
});

browser.tabs.onActivated.addListener(({ tabId }) => {
  void updateTabTitle(tabId);
});

browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete' || changeInfo.url) {
    void updateTabTitle(tabId);
  }
});

void refreshRules().then(recheckFrames);
