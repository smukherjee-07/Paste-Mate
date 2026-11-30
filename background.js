import DFWP, { Rules } from "./dfwp.js";
const { browser, storage } = DFWP;
let rules = new Rules();

const checkIfActive = async (tabId) => {
  await rulesReady;
  const tab = await browser.tabs.get(tabId);
  let match = false;
  try {
    match = rules.some((r) => r.test(tab.url));
  } catch {
    match = false;
  }

  if (match) {
    browser.action.setTitle({ title: "Paste Mate (active)", tabId });
    try {
      await browser.tabs.sendMessage(tab.id, { active: true });
    } catch { }
  } else {
    browser.action.setTitle({ title: "Paste Mate (inactive)", tabId });
    try {
      await browser.tabs.sendMessage(tab.id, { active: false });
    } catch { }
  }
};

const fetchRules = (cb) => {
  storage.get({ rules: [] }, ({ rules: values }) => {
    rules = Rules.deserialize(values);
    if (cb) { cb(); }
  });
};

browser.runtime.onMessage.addListener(async ({ didLoad }, sender) => {
  if (didLoad && sender.tab) {
    checkIfActive(sender.tab.id);
  }
});

browser.storage.onChanged.addListener((changes) => {
  if (!changes.rules) return;

  fetchRules(async () => {
    const tabs = await browser.tabs.query({ active: true });
    tabs.forEach(tab => checkIfActive(tab.id));
  })
});

browser.tabs.onActivated.addListener(({ tabId }) => {
  checkIfActive(tabId)
});

browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete' || changeInfo.url) {
    checkIfActive(tabId);
  }
});

const rulesReady = new Promise((resolve) => {
  fetchRules(resolve);
});
