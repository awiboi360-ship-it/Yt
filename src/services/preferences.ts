import { MutedChannel, ShortsCutoffSeconds, UserPreferences, VideoItem } from '../types/youtube';

const STORAGE_PREFIX = 'longplay_prefs_v1_';
const THEME_KEY = 'longplay_theme_v1';
const MAX_HISTORY = 120;

export function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark') {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage access errors
  }
  applyThemeToDocument(theme);
}

export function applyThemeToDocument(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function createDefaultPreferences(theme: 'light' | 'dark' = getInitialTheme()): UserPreferences {
  return {
    shortsCutoffSeconds: 180,
    filterShortHashtags: true,
    hideLiveStreams: false,
    mutedChannels: [],
    hiddenVideoIds: [],
    watchHistory: [],
    channelAffinity: {},
    categoryAffinity: {},
    preferredTopics: [],
    theme,
  };
}

export function loadUserPreferences(uid: string): UserPreferences {
  const defaults = createDefaultPreferences();
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    const validCutoffs: ShortsCutoffSeconds[] = [60, 90, 180, 300, 600];
    const cutoff = validCutoffs.includes(parsed.shortsCutoffSeconds as ShortsCutoffSeconds)
      ? (parsed.shortsCutoffSeconds as ShortsCutoffSeconds)
      : defaults.shortsCutoffSeconds;

    return {
      shortsCutoffSeconds: cutoff,
      filterShortHashtags:
        typeof parsed.filterShortHashtags === 'boolean'
          ? parsed.filterShortHashtags
          : defaults.filterShortHashtags,
      hideLiveStreams:
        typeof parsed.hideLiveStreams === 'boolean'
          ? parsed.hideLiveStreams
          : defaults.hideLiveStreams,
      mutedChannels: Array.isArray(parsed.mutedChannels) ? parsed.mutedChannels : [],
      hiddenVideoIds: Array.isArray(parsed.hiddenVideoIds) ? parsed.hiddenVideoIds.slice(-300) : [],
      watchHistory: Array.isArray(parsed.watchHistory) ? parsed.watchHistory.slice(0, MAX_HISTORY) : [],
      channelAffinity:
        parsed.channelAffinity && typeof parsed.channelAffinity === 'object'
          ? parsed.channelAffinity
          : {},
      categoryAffinity:
        parsed.categoryAffinity && typeof parsed.categoryAffinity === 'object'
          ? parsed.categoryAffinity
          : {},
      preferredTopics: Array.isArray(parsed.preferredTopics) ? parsed.preferredTopics : [],
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : defaults.theme,
    };
  } catch {
    return defaults;
  }
}

export function saveUserPreferences(uid: string, prefs: UserPreferences) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordWatchSignal(prefs: UserPreferences, video: VideoItem): UserPreferences {
  const entry = {
    videoId: video.id,
    title: video.title,
    channelId: video.channelId,
    channelTitle: video.channelTitle,
    thumbnail: video.thumbnail,
    durationSeconds: video.durationSeconds,
    durationFormatted: video.durationFormatted,
    viewCount: video.viewCount,
    publishedAt: video.publishedAt,
    categoryId: video.categoryId,
    watchedAt: Date.now(),
  };

  const nextHistory = [
    entry,
    ...prefs.watchHistory.filter((item) => item.videoId !== video.id),
  ].slice(0, MAX_HISTORY);

  const nextChannelAffinity = {
    ...prefs.channelAffinity,
    [video.channelId]: (prefs.channelAffinity[video.channelId] || 0) + 1.5,
  };

  const nextCategoryAffinity = video.categoryId
    ? {
        ...prefs.categoryAffinity,
        [video.categoryId]: (prefs.categoryAffinity[video.categoryId] || 0) + 1,
      }
    : prefs.categoryAffinity;

  return {
    ...prefs,
    watchHistory: nextHistory,
    channelAffinity: nextChannelAffinity,
    categoryAffinity: nextCategoryAffinity,
  };
}

export function recordRatingSignal(
  prefs: UserPreferences,
  video: VideoItem,
  rating: 'like' | 'dislike' | 'none'
): UserPreferences {
  const delta = rating === 'like' ? 4 : rating === 'dislike' ? -5 : 0;
  if (delta === 0) return prefs;

  const nextChannelAffinity = {
    ...prefs.channelAffinity,
    [video.channelId]: Math.max(-15, Math.min(40, (prefs.channelAffinity[video.channelId] || 0) + delta)),
  };

  const nextCategoryAffinity = video.categoryId
    ? {
        ...prefs.categoryAffinity,
        [video.categoryId]: Math.max(-10, Math.min(30, (prefs.categoryAffinity[video.categoryId] || 0) + delta * 0.5)),
      }
    : prefs.categoryAffinity;

  return {
    ...prefs,
    channelAffinity: nextChannelAffinity,
    categoryAffinity: nextCategoryAffinity,
  };
}

export function muteChannel(prefs: UserPreferences, channel: MutedChannel): UserPreferences {
  if (prefs.mutedChannels.some((c) => c.id === channel.id)) return prefs;
  return {
    ...prefs,
    mutedChannels: [...prefs.mutedChannels, channel],
  };
}

export function unmuteChannel(prefs: UserPreferences, channelId: string): UserPreferences {
  return {
    ...prefs,
    mutedChannels: prefs.mutedChannels.filter((c) => c.id !== channelId),
  };
}

export function hideVideo(prefs: UserPreferences, video: VideoItem): UserPreferences {
  const hiddenVideoIds = prefs.hiddenVideoIds.includes(video.id)
    ? prefs.hiddenVideoIds
    : [...prefs.hiddenVideoIds, video.id].slice(-300);

  return {
    ...prefs,
    hiddenVideoIds,
    channelAffinity: {
      ...prefs.channelAffinity,
      [video.channelId]: Math.max(-15, (prefs.channelAffinity[video.channelId] || 0) - 2),
    },
  };
}
