/**
 * Multi-Point Auto Clicker — Background Service Worker
 * Icon click → directly toggles panel on active tab (no popup)
 */

'use strict';

// ── Icon click → toggle panel directly ──────────────────
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;
  if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) return;

  try {
    // Try sending toggle message to existing content script
    await chrome.tabs.sendMessage(tab.id, { action: 'togglePanel' });
  } catch (e) {
    // Content script not injected yet — inject then toggle
    try {
      await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content.css'] });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      setTimeout(async () => {
        try {
          await chrome.tabs.sendMessage(tab.id, { action: 'togglePanel' });
        } catch (e2) {}
      }, 200);
    } catch (e3) {}
  }
});

// ── Tab navigation: resume session after page load ───────
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;
  if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) return;

  try {
    const key = 'session_' + tabId;
    const result = await chrome.storage.session.get(key);
    const session = result[key];
    if (!session || !session.running) return;

    await chrome.scripting.insertCSS({ target: { tabId }, files: ['content.css'] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });

    setTimeout(async () => {
      try {
        await chrome.tabs.sendMessage(tabId, { action: 'resumeSession', session });
      } catch (e) {
        setTimeout(async () => {
          try { await chrome.tabs.sendMessage(tabId, { action: 'resumeSession', session }); } catch (e2) {}
        }, 800);
      }
    }, 400);
  } catch (e) {}
});

// ── Message relay ────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab?.id;

  if (msg.action === 'openTab') {
    chrome.tabs.create({ url: msg.url, active: false });
    sendResponse({ ok: true });
    return true;
  }

  if (!tabId) { sendResponse({}); return true; }

  (async () => {
    try {
      const key = 'session_' + tabId;
      if (msg.action === 'saveSession') {
        await chrome.storage.session.set({ [key]: msg.session });
        sendResponse({ ok: true });
      } else if (msg.action === 'clearSession') {
        await chrome.storage.session.remove(key);
        sendResponse({ ok: true });
      } else if (msg.action === 'getSession') {
        const result = await chrome.storage.session.get(key);
        sendResponse({ session: result[key] || null });
      } else {
        sendResponse({});
      }
    } catch (e) {
      sendResponse({ error: e.message });
    }
  })();

  return true;
});
