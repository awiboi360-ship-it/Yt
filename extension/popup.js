const DEFAULT_SETTINGS = {
  enabled: true,
  hideShelves: true,
  hideNav: true,
  redirectShorts: true,
  redirectTarget: 'watch',
  hideByDuration: true,
  cutoffSeconds: 180,
  filterHashtags: true,
  showOpenInLongPlay: true,
  longPlayUrl: '__LONGPLAY_ORIGIN__',
};

const els = {
  enabled: document.getElementById('enabled'),
  hideShelves: document.getElementById('hideShelves'),
  hideNav: document.getElementById('hideNav'),
  redirectShorts: document.getElementById('redirectShorts'),
  redirectTarget: document.getElementById('redirectTarget'),
  redirectTargetRow: document.getElementById('redirectTargetRow'),
  filterHashtags: document.getElementById('filterHashtags'),
  hideByDuration: document.getElementById('hideByDuration'),
  cutoffSeconds: document.getElementById('cutoffSeconds'),
  cutoffRow: document.getElementById('cutoffRow'),
  showOpenInLongPlay: document.getElementById('showOpenInLongPlay'),
  longPlayUrl: document.getElementById('longPlayUrl'),
  stats: document.getElementById('stats'),
  openApp: document.getElementById('openApp'),
};

function syncConditionalRows(settings) {
  els.redirectTargetRow.style.opacity = settings.redirectShorts ? '1' : '0.45';
  els.redirectTarget.disabled = !settings.redirectShorts;
  els.cutoffRow.style.opacity = settings.hideByDuration ? '1' : '0.45';
  els.cutoffSeconds.disabled = !settings.hideByDuration;
  els.openApp.disabled = !settings.longPlayUrl || !/^https?:\/\//i.test(settings.longPlayUrl);
}

function save(patch) {
  chrome.storage.sync.set(patch);
  chrome.storage.sync.get(null, (s) => syncConditionalRows({ ...DEFAULT_SETTINGS, ...s }));
}

chrome.storage.sync.get(null, (stored) => {
  const settings = { ...DEFAULT_SETTINGS, ...stored };
  if (typeof settings.longPlayUrl !== 'string' || settings.longPlayUrl.includes('__LONGPLAY_ORIGIN__')) {
    settings.longPlayUrl = '';
  }

  els.enabled.checked = Boolean(settings.enabled);
  els.hideShelves.checked = Boolean(settings.hideShelves);
  els.hideNav.checked = Boolean(settings.hideNav);
  els.redirectShorts.checked = Boolean(settings.redirectShorts);
  els.redirectTarget.value = settings.redirectTarget || 'watch';
  els.filterHashtags.checked = Boolean(settings.filterHashtags);
  els.hideByDuration.checked = Boolean(settings.hideByDuration);
  els.cutoffSeconds.value = String(settings.cutoffSeconds || 180);
  els.showOpenInLongPlay.checked = Boolean(settings.showOpenInLongPlay);
  els.longPlayUrl.value = settings.longPlayUrl || '';
  syncConditionalRows(settings);
});

els.enabled.addEventListener('change', (e) => save({ enabled: e.target.checked }));
els.hideShelves.addEventListener('change', (e) => save({ hideShelves: e.target.checked }));
els.hideNav.addEventListener('change', (e) => save({ hideNav: e.target.checked }));
els.redirectShorts.addEventListener('change', (e) => save({ redirectShorts: e.target.checked }));
els.redirectTarget.addEventListener('change', (e) => save({ redirectTarget: e.target.value }));
els.filterHashtags.addEventListener('change', (e) => save({ filterHashtags: e.target.checked }));
els.hideByDuration.addEventListener('change', (e) => save({ hideByDuration: e.target.checked }));
els.cutoffSeconds.addEventListener('change', (e) => save({ cutoffSeconds: Number(e.target.value) }));
els.showOpenInLongPlay.addEventListener('change', (e) => save({ showOpenInLongPlay: e.target.checked }));

let urlTimer;
els.longPlayUrl.addEventListener('input', (e) => {
  clearTimeout(urlTimer);
  const val = e.target.value.trim();
  urlTimer = setTimeout(() => save({ longPlayUrl: val }), 250);
});

els.openApp.addEventListener('click', () => {
  const url = els.longPlayUrl.value.trim();
  if (/^https?:\/\//i.test(url)) {
    chrome.tabs.create({ url });
  }
});

// Query active YouTube tab for live hidden Shorts count
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs && tabs[0];
  if (!tab || !tab.id || !tab.url || !tab.url.includes('youtube.com')) {
    els.stats.textContent = 'Open YouTube to see live Shorts filtering stats.';
    return;
  }
  chrome.tabs.sendMessage(tab.id, { type: 'LP_GET_STATS' }, (res) => {
    if (chrome.runtime.lastError || !res) {
      els.stats.textContent = 'Refresh your YouTube tab to activate filtering.';
      return;
    }
    const n = Number(res.hiddenCount || 0);
    els.stats.textContent =
      n === 1
        ? '1 Short hidden on this tab.'
        : `${n} Shorts hidden on this tab.`;
  });
});
