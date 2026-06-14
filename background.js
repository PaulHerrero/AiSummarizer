chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);

function notifyPageChanged(tabId) {
  chrome.runtime.sendMessage({ action: 'activePageChanged', tabId }).catch(() => {});
}

chrome.tabs.onActivated.addListener(({ tabId }) => notifyPageChanged(tabId));
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.status === 'complete' || changeInfo.url)) notifyPageChanged(tabId);
});
