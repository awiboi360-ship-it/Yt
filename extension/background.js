const DEFAULT_SETTINGS = {
  enabled: true,
  hideShelves: true,
  hideNav: true,
  redirectShorts: true,
  redirectTarget: 'watch', // 'watch' | 'longplay'
  hideByDuration: true,
  cutoffSeconds: 180,
  filterHashtags: true,
  showOpenInLongPlay: true,
  longPlayUrl: '__LONGPLAY_ORIGIN__',
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(null, (existing) => {
    const merged = { ...DEFAULT_SETTINGS, ...existing };
    // Never leave placeholder token if a user upgrades or installs cleanly
    if (typeof merged.longPlayUrl !== 'string' || merged.longPlayUrl.includes('__LONGPLAY_ORIGIN__')) {
      merged.longPlayUrl = '';
    }
    chrome.storage.sync.set(merged);
  });
});
