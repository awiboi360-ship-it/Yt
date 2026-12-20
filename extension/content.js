(() => {
  'use strict';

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

  const SHORT_HASHTAG_RE = /(?:^|\s)#(?:shorts?|youtubeshorts?|ytshorts?|verticalvideo)(?:\b|$)/i;
  const CARD_SELECTORS = [
    'ytd-rich-item-renderer',
    'ytd-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-playlist-video-renderer',
    'ytm-video-with-context-renderer',
    'ytm-compact-video-renderer',
  ].join(',');

  let settings = { ...DEFAULT_SETTINGS };
  if (settings.longPlayUrl.includes('__LONGPLAY_ORIGIN__')) {
    settings.longPlayUrl = '';
  }

  let hiddenCount = 0;
  let rafScheduled = false;

  function applyRootClasses() {
    const root = document.documentElement;
    if (!root) return;
    root.classList.toggle('lp-enabled', Boolean(settings.enabled));
    root.classList.toggle('lp-hide-shelves', Boolean(settings.enabled && settings.hideShelves));
    root.classList.toggle('lp-hide-nav', Boolean(settings.enabled && settings.hideNav));
  }

  function parseDurationBadge(text) {
    if (!text) return 0;
    const cleaned = text.trim();
    if (!/^\d{1,2}(?::\d{2}){1,2}$/.test(cleaned)) return 0;
    const parts = cleaned.split(':').map((n) => Number(n));
    if (parts.some((n) => Number.isNaN(n))) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return 0;
  }

  function extractCardDuration(card) {
    const badge = card.querySelector(
      'ytd-thumbnail-overlay-time-status-renderer #text, span.badge-shape-wiz__text, .thumbnail-overlay-time-status-renderer'
    );
    if (!badge) return 0;
    return parseDurationBadge(badge.textContent || '');
  }

  function isShortCard(card) {
    // 1. Direct /shorts/ link inside card
    const shortsLink = card.querySelector('a[href^="/shorts/"], a[href*="youtube.com/shorts/"]');
    if (shortsLink) return true;

    // 2. Explicit SHORTS badge text
    const overlayBadge = card.querySelector(
      'ytd-thumbnail-overlay-time-status-renderer[overlay-style="SHORTS"]'
    );
    if (overlayBadge) return true;

    // 3. Duration cutoff filter
    if (settings.hideByDuration && settings.cutoffSeconds > 0) {
      const duration = extractCardDuration(card);
      if (duration > 0 && duration <= settings.cutoffSeconds) {
        return true;
      }
    }

    // 4. Hashtag check in video title
    if (settings.filterHashtags) {
      const titleEl = card.querySelector('#video-title, h3, .media-item-headline');
      const titleText = titleEl ? titleEl.textContent || '' : '';
      if (SHORT_HASHTAG_RE.test(titleText)) {
        const duration = extractCardDuration(card);
        if (duration === 0 || duration <= Math.max(190, settings.cutoffSeconds)) {
          return true;
        }
      }
    }

    return false;
  }

  function hideShortsTabsFallback() {
    if (!settings.enabled || !settings.hideNav) return;
    const tabs = document.querySelectorAll('yt-tab-shape, tp-yt-paper-tab');
    for (const tab of tabs) {
      const text = (tab.textContent || '').trim().toLowerCase();
      if (text === 'shorts') {
        tab.setAttribute('data-lp-hidden', 'short');
      }
    }
    const chips = document.querySelectorAll('yt-chip-cloud-chip-renderer');
    for (const chip of chips) {
      const text = (chip.textContent || '').trim().toLowerCase();
      if (text === 'shorts') {
        chip.setAttribute('data-lp-hidden', 'short');
      }
    }
  }

  function scanAndFilter() {
    rafScheduled = false;
    applyRootClasses();

    // Clear previous flags if disabled
    if (!settings.enabled) {
      document.querySelectorAll('[data-lp-hidden="short"]').forEach((el) => {
        el.removeAttribute('data-lp-hidden');
      });
      hiddenCount = 0;
      removeOpenButton();
      return;
    }

    const cards = document.querySelectorAll(CARD_SELECTORS);
    let count = 0;
    for (const card of cards) {
      if (isShortCard(card)) {
        if (card.getAttribute('data-lp-hidden') !== 'short') {
          card.setAttribute('data-lp-hidden', 'short');
        }
        count++;
      } else if (card.getAttribute('data-lp-hidden') === 'short') {
        card.removeAttribute('data-lp-hidden');
      }
    }

    // Count hidden Shorts shelves too
    const shelves = document.querySelectorAll(
      'ytd-rich-shelf-renderer[is-shorts], ytd-reel-shelf-renderer, ytm-reel-shelf-renderer'
    );
    count += shelves.length;

    hiddenCount = count;
    hideShortsTabsFallback();
    syncOpenInLongPlayButton();
  }

  function scheduleScan() {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(scanAndFilter);
  }

  function getCurrentWatchVideoId() {
    if (location.pathname !== '/watch') return '';
    return new URLSearchParams(location.search).get('v') || '';
  }

  function buildLongPlayUrl(videoId) {
    const base = (settings.longPlayUrl || '').trim().replace(/\/+$/, '');
    if (!base) return '';
    if (!/^https?:\/\//i.test(base)) return '';
    return videoId ? `${base}/?watch=${encodeURIComponent(videoId)}` : base;
  }

  function maybeRedirectShort() {
    if (!settings.enabled || !settings.redirectShorts) return;
    const match = location.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{6,20})/);
    if (!match) return;
    const videoId = match[1];

    if (settings.redirectTarget === 'longplay') {
      const lpUrl = buildLongPlayUrl(videoId);
      if (lpUrl) {
        location.replace(lpUrl);
        return;
      }
    }

    const target = `${location.origin}/watch?v=${encodeURIComponent(videoId)}`;
    if (location.href !== target) {
      location.replace(target);
    }
  }

  function removeOpenButton() {
    const existing = document.getElementById('lp-open-button');
    if (existing) existing.remove();
  }

  function syncOpenInLongPlayButton() {
    const videoId = getCurrentWatchVideoId();
    const lpUrl = buildLongPlayUrl(videoId);

    if (!settings.enabled || !settings.showOpenInLongPlay || !videoId || !lpUrl) {
      removeOpenButton();
      return;
    }

    const actionsRow = document.querySelector(
      'ytd-watch-metadata #owner, ytd-watch-metadata #top-level-buttons-computed'
    );
    if (!actionsRow) return;

    let btn = document.getElementById('lp-open-button');
    if (!btn) {
      btn = document.createElement('a');
      btn.id = 'lp-open-button';
      btn.target = '_blank';
      btn.rel = 'noopener noreferrer';
      btn.textContent = 'Open in LongPlay';
      btn.title = 'Watch this video inside LongPlay with zero distractions';
      actionsRow.appendChild(btn);
    }
    btn.href = lpUrl;
  }

  function loadSettings() {
    if (typeof chrome !== 'undefined' && chrome.storage?.sync) {
      chrome.storage.sync.get(null, (stored) => {
        settings = { ...DEFAULT_SETTINGS, ...stored };
        if (typeof settings.longPlayUrl !== 'string' || settings.longPlayUrl.includes('__LONGPLAY_ORIGIN__')) {
          settings.longPlayUrl = '';
        }
        applyRootClasses();
        maybeRedirectShort();
        scheduleScan();
      });

      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'sync') return;
        for (const [key, change] of Object.entries(changes)) {
          settings[key] = change.newValue;
        }
        applyRootClasses();
        maybeRedirectShort();
        scheduleScan();
      });
    } else {
      applyRootClasses();
    }
  }

  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.type === 'LP_GET_STATS') {
        sendResponse({ hiddenCount, url: location.href });
      }
    });
  }

  // Apply classes immediately before first paint to prevent Shorts flash
  applyRootClasses();
  loadSettings();
  maybeRedirectShort();

  window.addEventListener('yt-navigate-finish', () => {
    maybeRedirectShort();
    scheduleScan();
  });
  window.addEventListener('popstate', () => {
    maybeRedirectShort();
    scheduleScan();
  });

  // Watch for dynamically appended YouTube feeds
  const observer = new MutationObserver(() => {
    scheduleScan();
  });

  const startObserver = () => {
    if (!document.body) {
      requestAnimationFrame(startObserver);
      return;
    }
    observer.observe(document.body, { childList: true, subtree: true });
    scheduleScan();
  };
  startObserver();
})();
