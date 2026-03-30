const toggleBtn = document.getElementById('toggleBtn');
const btnText = document.getElementById('btnText');
const btnIcon = document.getElementById('btnIcon');
const statusText = document.getElementById('statusText');

async function getCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendMessage(msg) {
  const tab = await getCurrentTab();
  if (!tab?.id) return null;
  try {
    return await chrome.tabs.sendMessage(tab.id, msg);
  } catch (e) {
    // Content script may not be ready yet — inject it
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ['content.css']
    });
    try {
      return await chrome.tabs.sendMessage(tab.id, msg);
    } catch (e2) {
      return null;
    }
  }
}

toggleBtn.addEventListener('click', async () => {
  const response = await sendMessage({ action: 'togglePanel' });

  if (response?.panelOpen) {
    toggleBtn.classList.add('active');
    btnIcon.textContent = '✕';
    btnText.textContent = 'Close Control Panel';
    statusText.textContent = 'Panel is open on the page';
    statusText.className = 'status on';
  } else {
    toggleBtn.classList.remove('active');
    btnIcon.textContent = '◎';
    btnText.textContent = 'Open Control Panel';
    statusText.textContent = 'Click to start setting points';
    statusText.className = 'status';
  }
});

// Check current state on popup open
(async () => {
  const response = await sendMessage({ action: 'getState' });
  if (response?.panelOpen) {
    toggleBtn.classList.add('active');
    btnIcon.textContent = '✕';
    btnText.textContent = 'Close Control Panel';
    statusText.textContent = 'Panel is open on the page';
    statusText.className = 'status on';
  }
})();
