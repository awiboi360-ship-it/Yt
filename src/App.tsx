import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AppView,
  ChannelSummary,
  CommentItem,
  EXPLORE_TOPICS,
  PlaylistSummary,
  UserPreferences,
  VideoItem,
  YouTubeApiError,
} from './types/youtube';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/auth';
import {
  applyThemeToDocument,
  createDefaultPreferences,
  getInitialTheme,
  hideVideo,
  loadUserPreferences,
  muteChannel,
  recordRatingSignal,
  recordWatchSignal,
  saveThemePreference,
  saveUserPreferences,
  unmuteChannel,
} from './services/preferences';
import {
  addVideoToPlaylist,
  applyFeedFilters,
  createPlaylist,
  getChannelDetails,
  getChannelRawVideos,
  getLikedRawVideos,
  getMyChannel,
  getMyPlaylists,
  getPlaylistRawVideos,
  getPopularRawVideos,
  getSubscriptionRawVideos,
  getSubscriptions,
  getVideoById,
  getVideoComments,
  getVideoRating,
  postComment,
  rankPersonalizedHomeFeed,
  rateVideo,
  removeVideoFromPlaylist,
  searchRawVideos,
  subscribeToChannel,
  unsubscribeFromChannel,
} from './services/youtube';
import { formatCutoffLabel } from './utils/format';
import { SignedOutLanding } from './components/SignedOutLanding';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { VideoCard } from './components/VideoCard';
import { VideoGridSkeleton } from './components/VideoGridSkeleton';
import { WatchView } from './components/WatchView';
import { ChannelView } from './components/ChannelView';
import { PlaylistsModal } from './components/PlaylistsModal';
import { FilterPreferencesDrawer } from './components/FilterPreferencesDrawer';
import { ConfirmModal } from './components/ConfirmModal';
import { ExtensionModal } from './components/ExtensionModal';

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  action: () => Promise<void> | void;
}

export default function App() {
  // Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Layout & preferences
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getInitialTheme());
  const [prefs, setPrefs] = useState<UserPreferences>(() => createDefaultPreferences(getInitialTheme()));
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [extensionOpen, setExtensionOpen] = useState(false);
  const pendingWatchIdRef = useRef<string | null>(
    typeof window !== 'undefined'
      ? (() => {
          const params = new URLSearchParams(window.location.search);
          const id = params.get('watch') || params.get('v') || '';
          return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
        })()
      : null
  );

  // Navigation
  const [view, setView] = useState<AppView>('home');
  const [prevView, setPrevView] = useState<AppView>('home');
  const [homeFilter, setHomeFilter] = useState<'all' | 'subs' | string>('all');
  const [exploreTopicId, setExploreTopicId] = useState('all');

  // Account data
  const [myChannel, setMyChannel] = useState<ChannelSummary | null>(null);
  const [subscriptions, setSubscriptions] = useState<ChannelSummary[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);

  // Raw video pools (filtered dynamically when prefs change!)
  const [subRawVideos, setSubRawVideos] = useState<VideoItem[]>([]);
  const [popularRawVideos, setPopularRawVideos] = useState<VideoItem[]>([]);
  const [likedRawVideos, setLikedRawVideos] = useState<VideoItem[]>([]);
  const [exploreRawVideos, setExploreRawVideos] = useState<VideoItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [feedError, setFeedError] = useState<{ message: string; kind?: string } | null>(null);

  // Search state
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [searchOrder, setSearchOrder] = useState<'relevance' | 'date' | 'viewCount' | 'rating'>('relevance');
  const [searchDuration, setSearchDuration] = useState<'any' | 'medium' | 'long'>('any');
  const [searchRawVideosList, setSearchRawVideosList] = useState<VideoItem[]>([]);
  const [searchNextPageToken, setSearchNextPageToken] = useState<string | undefined>();
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Active playlist view
  const [activePlaylist, setActivePlaylist] = useState<PlaylistSummary | null>(null);
  const [playlistRawVideos, setPlaylistRawVideos] = useState<VideoItem[]>([]);
  const [playlistLoading, setPlaylistLoading] = useState(false);

  // Active channel view
  const [activeChannel, setActiveChannel] = useState<ChannelSummary | null>(null);
  const [channelRawVideos, setChannelRawVideos] = useState<VideoItem[]>([]);
  const [channelLoading, setChannelLoading] = useState(false);
  const [subBusy, setSubBusy] = useState(false);

  // Watch view
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [watchChannel, setWatchChannel] = useState<ChannelSummary | null>(null);
  const [videoRating, setVideoRating] = useState<'like' | 'dislike' | 'none'>('none');
  const [ratingBusy, setRatingBusy] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [commentsNextPageToken, setCommentsNextPageToken] = useState<string | undefined>();

  // Modals & toast
  const [playlistModalVideo, setPlaylistModalVideo] = useState<VideoItem | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  // Apply theme to <html> element
  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: 'light' | 'dark' = prev === 'dark' ? 'light' : 'dark';
      saveThemePreference(next);
      setPrefs((p) => {
        const updated: UserPreferences = { ...p, theme: next };
        if (user) saveUserPreferences(user.uid, updated);
        return updated;
      });
      return next;
    });
  }, [user]);

  const updatePrefs = useCallback(
    (updater: (prev: UserPreferences) => UserPreferences) => {
      setPrefs((prev) => {
        const next = updater(prev);
        if (user) saveUserPreferences(user.uid, next);
        return next;
      });
    },
    [user]
  );

  // Centralized error handler that catches 401 token expiry
  const handleApiError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof YouTubeApiError) {
        if (err.kind === 'auth_expired') {
          clearAccessToken();
          setToken(null);
          setNeedsAuth(true);
          setAuthNotice('Your YouTube session expired. Please sign in again.');
          return;
        }
        notify(err.message);
        return;
      }
      notify(err instanceof Error ? err.message : fallbackMessage);
    },
    [notify]
  );

  // Initialize auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        const loaded = loadUserPreferences(signedInUser.uid);
        setPrefs(loaded);
        setTheme(loaded.theme);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Fetch core account & feed data once authenticated
  const loadCoreFeeds = useCallback(
    async (accessToken: string) => {
      setFeedLoading(true);
      setFeedError(null);

      try {
        const [channelRes, subsRes, playlistsRes, popularRes, likedRes] =
          await Promise.allSettled([
            getMyChannel(accessToken),
            getSubscriptions(accessToken, 2),
            getMyPlaylists(accessToken),
            getPopularRawVideos(accessToken, undefined, 50),
            getLikedRawVideos(accessToken, 50),
          ]);

        // If any call hit 401, abort immediately and prompt re-auth
        const rejected = [channelRes, subsRes, playlistsRes, popularRes, likedRes].find(
          (r) => r.status === 'rejected'
        ) as PromiseRejectedResult | undefined;

        if (rejected?.reason instanceof YouTubeApiError && rejected.reason.kind === 'auth_expired') {
          handleApiError(rejected.reason, 'Session expired.');
          return;
        }

        // If ALL core calls failed, show clear inline error screen
        const allFailed =
          subsRes.status === 'rejected' &&
          popularRes.status === 'rejected' &&
          likedRes.status === 'rejected';

        if (allFailed) {
          const reason = popularRes.reason || subsRes.reason;
          setFeedError({
            message:
              reason instanceof Error
                ? reason.message
                : 'Could not load your YouTube feed. Please try again.',
            kind: reason instanceof YouTubeApiError ? reason.kind : 'unknown',
          });
          setFeedLoading(false);
          return;
        }

        if (channelRes.status === 'fulfilled') setMyChannel(channelRes.value);
        if (playlistsRes.status === 'fulfilled') setPlaylists(playlistsRes.value);
        if (popularRes.status === 'fulfilled') {
          setPopularRawVideos(popularRes.value);
          setExploreRawVideos(popularRes.value);
        }
        if (likedRes.status === 'fulfilled') setLikedRawVideos(likedRes.value);

        if (subsRes.status === 'fulfilled') {
          setSubscriptions(subsRes.value);
          // Fetch real recent uploads from user's subscriptions using low-quota UU... trick
          if (subsRes.value.length > 0) {
            try {
              const uploads = await getSubscriptionRawVideos(accessToken, subsRes.value, 24, 4);
              setSubRawVideos(uploads);
            } catch (subFeedErr) {
              if (subFeedErr instanceof YouTubeApiError && subFeedErr.kind === 'auth_expired') {
                handleApiError(subFeedErr, 'Session expired.');
                return;
              }
            }
          } else {
            setSubRawVideos([]);
          }
        }
      } finally {
        setFeedLoading(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    if (!needsAuth && token) {
      void loadCoreFeeds(token);
    }
  }, [needsAuth, token, loadCoreFeeds]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      const loaded = loadUserPreferences(result.user.uid);
      setPrefs(loaded);
      setTheme(loaded.theme);
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      setView('home');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthNotice('Sign-in was cancelled. Try again whenever you are ready.');
      } else if (code === 'auth/popup-blocked') {
        setAuthNotice('Pop-up was blocked by your browser. Allow pop-ups for this site and retry.');
      } else {
        setAuthNotice(err?.message || 'Could not sign in with Google. Please try again.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setMyChannel(null);
    setSubscriptions([]);
    setPlaylists([]);
    setSubRawVideos([]);
    setPopularRawVideos([]);
    setLikedRawVideos([]);
    setExploreRawVideos([]);
    setSearchRawVideosList([]);
    setActiveVideo(null);
    setActiveChannel(null);
    setActivePlaylist(null);
    setNeedsAuth(true);
    setView('home');
  };

  // Subscription lookup map
  const subscriptionByChannelId = useMemo(() => {
    const map = new Map<string, ChannelSummary>();
    for (const sub of subscriptions) {
      map.set(sub.id, sub);
    }
    return map;
  }, [subscriptions]);

  // Filtered feeds (recompute instantaneously when Shorts cutoff or hidden items change!)
  const homeFeed = useMemo(() => {
    const ranked = rankPersonalizedHomeFeed(subRawVideos, popularRawVideos, likedRawVideos, prefs);
    let sourceList = ranked;
    if (homeFilter === 'subs') {
      sourceList = subRawVideos;
    } else if (homeFilter !== 'all') {
      sourceList = ranked.filter((v) => v.categoryId === homeFilter);
    }
    return applyFeedFilters(sourceList, prefs);
  }, [subRawVideos, popularRawVideos, likedRawVideos, prefs, homeFilter]);

  const subsFeed = useMemo(() => applyFeedFilters(subRawVideos, prefs), [subRawVideos, prefs]);
  const exploreFeed = useMemo(
    () => applyFeedFilters(exploreRawVideos, prefs),
    [exploreRawVideos, prefs]
  );
  const searchFeed = useMemo(
    () => applyFeedFilters(searchRawVideosList, prefs),
    [searchRawVideosList, prefs]
  );
  const likedFeed = useMemo(
    () => applyFeedFilters(likedRawVideos, prefs),
    [likedRawVideos, prefs]
  );
  const playlistFeed = useMemo(
    () => applyFeedFilters(playlistRawVideos, prefs),
    [playlistRawVideos, prefs]
  );
  const channelFeed = useMemo(
    () => applyFeedFilters(channelRawVideos, prefs),
    [channelRawVideos, prefs]
  );

  // History converted to VideoItem[]
  const historyVideos = useMemo<VideoItem[]>(
    () =>
      prefs.watchHistory.map((h) => ({
        id: h.videoId,
        title: h.title,
        description: '',
        channelId: h.channelId,
        channelTitle: h.channelTitle,
        publishedAt: h.publishedAt,
        thumbnail: h.thumbnail,
        durationSeconds: h.durationSeconds,
        durationFormatted: h.durationFormatted,
        viewCount: h.viewCount,
        categoryId: h.categoryId,
        source: 'history',
      })),
    [prefs.watchHistory]
  );

  // Shorts-free Up Next sidebar list for WatchView
  const relatedVideos = useMemo(() => {
    if (!activeVideo) return [];
    const pool = [...subRawVideos, ...popularRawVideos, ...searchRawVideosList];
    const filtered = applyFeedFilters(pool, prefs).videos.filter(
      (v) => v.id !== activeVideo.id
    );
    // Prioritize same channel & same category, then recency
    filtered.sort((a, b) => {
      const aBoost =
        (a.channelId === activeVideo.channelId ? 3 : 0) +
        (a.categoryId && a.categoryId === activeVideo.categoryId ? 2 : 0) +
        (a.source === 'subscription' ? 1 : 0);
      const bBoost =
        (b.channelId === activeVideo.channelId ? 3 : 0) +
        (b.categoryId && b.categoryId === activeVideo.categoryId ? 2 : 0) +
        (b.source === 'subscription' ? 1 : 0);
      return bBoost - aBoost;
    });
    return filtered;
  }, [activeVideo, subRawVideos, popularRawVideos, searchRawVideosList, prefs]);

  // Execute search
  const runSearch = useCallback(
    async (
      query: string,
      order: 'relevance' | 'date' | 'viewCount' | 'rating' = searchOrder,
      duration: 'any' | 'medium' | 'long' = searchDuration,
      append = false,
      pageToken?: string
    ) => {
      if (!token || !query.trim()) return;
      setSearchLoading(true);
      setSearchError(null);
      if (!append) {
        setActiveSearchQuery(query.trim());
        setView('search');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      try {
        const res = await searchRawVideos(token, query.trim(), {
          order,
          videoDuration: duration,
          pageToken: append ? pageToken : undefined,
        });
        setSearchRawVideosList((prev) => (append ? [...prev, ...res.videos] : res.videos));
        setSearchNextPageToken(res.nextPageToken);
      } catch (err) {
        if (err instanceof YouTubeApiError && err.kind === 'auth_expired') {
          handleApiError(err, 'Session expired.');
          return;
        }
        setSearchError(err instanceof Error ? err.message : 'Search failed.');
      } finally {
        setSearchLoading(false);
      }
    },
    [token, searchOrder, searchDuration, handleApiError]
  );

  // Explore topic switching
  const handleSelectExploreTopic = useCallback(
    async (topicId: string) => {
      setExploreTopicId(topicId);
      if (!token) return;
      const topic = EXPLORE_TOPICS.find((t) => t.id === topicId);
      if (!topic || topicId === 'all') {
        setExploreRawVideos(popularRawVideos);
        return;
      }
      setExploreLoading(true);
      try {
        if (topic.categoryId) {
          const videos = await getPopularRawVideos(token, topic.categoryId, 50);
          setExploreRawVideos(videos);
        } else {
          const res = await searchRawVideos(token, topic.query, {
            order: 'viewCount',
            videoDuration: 'medium',
          });
          setExploreRawVideos(res.videos);
        }
      } catch (err) {
        handleApiError(err, 'Could not load topic videos.');
      } finally {
        setExploreLoading(false);
      }
    },
    [token, popularRawVideos, handleApiError]
  );

  // Open playlist
  const handleSelectPlaylist = useCallback(
    async (playlist: PlaylistSummary) => {
      if (!token) return;
      setActivePlaylist(playlist);
      setView('playlist');
      setPlaylistLoading(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      try {
        const items = await getPlaylistRawVideos(token, playlist.id);
        setPlaylistRawVideos(items);
      } catch (err) {
        handleApiError(err, 'Could not load playlist videos.');
      } finally {
        setPlaylistLoading(false);
      }
    },
    [token, handleApiError]
  );

  // Open channel
  const handleOpenChannel = useCallback(
    async (channelId: string, channelTitle: string, channelThumbnail?: string) => {
      if (!token || !channelId) return;
      if (view !== 'watch') setPrevView(view);
      setView('channel');
      setChannelLoading(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const existingSub = subscriptionByChannelId.get(channelId);
      setActiveChannel(
        existingSub || {
          id: channelId,
          title: channelTitle,
          description: '',
          thumbnail: channelThumbnail || '',
        }
      );
      setChannelRawVideos([]);

      try {
        const details = await getChannelDetails(token, channelId);
        setActiveChannel({
          ...details,
          subscriptionId: existingSub?.subscriptionId,
        });
        const uploads = await getChannelRawVideos(token, details, 40);
        setChannelRawVideos(uploads);
      } catch (err) {
        handleApiError(err, 'Could not load channel videos.');
      } finally {
        setChannelLoading(false);
      }
    },
    [token, view, subscriptionByChannelId, handleApiError]
  );

  // Open watch page
  const handleWatch = useCallback(
    async (video: VideoItem) => {
      if (!token) return;
      if (view !== 'watch') setPrevView(view);
      setActiveVideo(video);
      setView('watch');
      setWatchChannel(subscriptionByChannelId.get(video.channelId) || null);
      setVideoRating('none');
      setComments([]);
      setCommentsDisabled(false);
      setCommentsNextPageToken(undefined);
      setCommentsLoading(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      // Update local personalization & Watch History
      updatePrefs((prev) => recordWatchSignal(prev, video));

      // Hydrate full stats/description, rating, channel info, and comments in parallel
      const [detailRes, ratingRes, chRes, commentsRes] = await Promise.allSettled([
        getVideoById(token, video.id),
        getVideoRating(token, video.id),
        getChannelDetails(token, video.channelId),
        getVideoComments(token, video.id),
      ]);

      if (detailRes.status === 'fulfilled') {
        setActiveVideo(detailRes.value);
      } else if (
        detailRes.reason instanceof YouTubeApiError &&
        detailRes.reason.kind === 'auth_expired'
      ) {
        handleApiError(detailRes.reason, 'Session expired.');
        return;
      }

      if (ratingRes.status === 'fulfilled') {
        setVideoRating(ratingRes.value);
      }

      if (chRes.status === 'fulfilled') {
        const existingSub = subscriptionByChannelId.get(chRes.value.id);
        setWatchChannel({
          ...chRes.value,
          subscriptionId: existingSub?.subscriptionId,
        });
      }

      if (commentsRes.status === 'fulfilled') {
        setComments(commentsRes.value.comments);
        setCommentsNextPageToken(commentsRes.value.nextPageToken);
      } else if (
        commentsRes.reason instanceof YouTubeApiError &&
        commentsRes.reason.kind === 'comments_disabled'
      ) {
        setCommentsDisabled(true);
      }

      setCommentsLoading(false);
    },
    [token, view, subscriptionByChannelId, updatePrefs, handleApiError]
  );

  // Open ?watch=<id> / ?v=<id> deep links sent by the Manifest V3 companion extension
  useEffect(() => {
    if (needsAuth || !token || !pendingWatchIdRef.current) return;
    const videoId = pendingWatchIdRef.current;
    pendingWatchIdRef.current = null;
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('watch');
      cleanUrl.searchParams.delete('v');
      window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    } catch {
      // Ignore history API errors
    }
    void (async () => {
      try {
        const video = await getVideoById(token, videoId);
        await handleWatch(video);
      } catch (err) {
        handleApiError(err, 'Could not open that YouTube video.');
      }
    })();
  }, [needsAuth, token, handleWatch, handleApiError]);

  // Load more comments
  const handleLoadMoreComments = async () => {
    if (!token || !activeVideo || !commentsNextPageToken) return;
    setCommentsLoading(true);
    try {
      const res = await getVideoComments(token, activeVideo.id, commentsNextPageToken);
      setComments((prev) => [...prev, ...res.comments]);
      setCommentsNextPageToken(res.nextPageToken);
    } catch (err) {
      handleApiError(err, 'Could not load more comments.');
    } finally {
      setCommentsLoading(false);
    }
  };

  // Post comment directly to YouTube
  const handlePostComment = async (text: string) => {
    if (!token || !activeVideo) return;
    const posted = await postComment(token, activeVideo.id, text);
    setComments((prev) => [posted, ...prev]);
    setActiveVideo((prev) =>
      prev && prev.commentCount !== undefined
        ? { ...prev, commentCount: prev.commentCount + 1 }
        : prev
    );
    notify('Comment posted to YouTube.');
  };

  // Like / Dislike video directly on YouTube + update feed affinity
  const handleRate = async (target: 'like' | 'dislike') => {
    if (!token || !activeVideo || ratingBusy) return;
    const nextRating = videoRating === target ? 'none' : target;
    setRatingBusy(true);
    try {
      await rateVideo(token, activeVideo.id, nextRating);
      setVideoRating(nextRating);

      // Update local likeCount optimistically
      setActiveVideo((prev) => {
        if (!prev || prev.likeCount === undefined) return prev;
        let delta = 0;
        if (videoRating === 'like' && nextRating !== 'like') delta = -1;
        if (videoRating !== 'like' && nextRating === 'like') delta = 1;
        return { ...prev, likeCount: Math.max(0, prev.likeCount + delta) };
      });

      // Sync liked videos pool & local personalization weights
      if (nextRating === 'like') {
        setLikedRawVideos((prev) => [activeVideo, ...prev.filter((v) => v.id !== activeVideo.id)]);
        notify('Added to your Liked videos on YouTube.');
      } else if (nextRating === 'dislike') {
        setLikedRawVideos((prev) => prev.filter((v) => v.id !== activeVideo.id));
        notify('Disliked on YouTube. We will show less like this here.');
      } else {
        if (videoRating === 'like') {
          setLikedRawVideos((prev) => prev.filter((v) => v.id !== activeVideo.id));
        }
        notify('Rating removed.');
      }

      updatePrefs((prev) => recordRatingSignal(prev, activeVideo, nextRating));
    } catch (err) {
      handleApiError(err, 'Could not update video rating.');
    } finally {
      setRatingBusy(false);
    }
  };

  // Subscribe / Unsubscribe (unsubscribe always confirmed via modal!)
  const handleToggleSubscribe = useCallback(
    async (channel: ChannelSummary | null) => {
      if (!token || !channel || subBusy) return;
      const existingSub = subscriptionByChannelId.get(channel.id);

      if (existingSub?.subscriptionId) {
        setConfirmState({
          title: `Unsubscribe from ${channel.title}?`,
          description:
            'This will unsubscribe your YouTube account from this channel and remove it from your Subscriptions feed.',
          confirmLabel: 'Unsubscribe',
          destructive: true,
          action: async () => {
            setSubBusy(true);
            try {
              await unsubscribeFromChannel(token, existingSub.subscriptionId!);
              setSubscriptions((prev) => prev.filter((s) => s.id !== channel.id));
              setSubRawVideos((prev) => prev.filter((v) => v.channelId !== channel.id));
              notify(`Unsubscribed from ${channel.title}.`);
            } catch (err) {
              handleApiError(err, 'Could not unsubscribe.');
            } finally {
              setSubBusy(false);
            }
          },
        });
        return;
      }

      setSubBusy(true);
      try {
        const subId = await subscribeToChannel(token, channel.id);
        const newSub: ChannelSummary = {
          ...channel,
          subscriptionId: subId,
          uploadsPlaylistId:
            channel.uploadsPlaylistId ||
            (channel.id.startsWith('UC') ? `UU${channel.id.slice(2)}` : undefined),
        };
        setSubscriptions((prev) =>
          [...prev, newSub].sort((a, b) => a.title.localeCompare(b.title))
        );
        notify(`Subscribed to ${channel.title} on YouTube.`);
        // Fetch their latest uploads into the Subscriptions feed
        try {
          const uploads = await getChannelRawVideos(token, newSub, 6);
          setSubRawVideos((prev) => {
            const merged = [...uploads.map((v) => ({ ...v, source: 'subscription' as const })), ...prev];
            merged.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
            return merged;
          });
        } catch {
          // Non-fatal
        }
      } catch (err) {
        handleApiError(err, 'Could not subscribe.');
      } finally {
        setSubBusy(false);
      }
    },
    [token, subBusy, subscriptionByChannelId, handleApiError, notify]
  );

  // Playlist mutations
  const handleAddToPlaylist = async (playlist: PlaylistSummary, video: VideoItem) => {
    if (!token) return;
    await addVideoToPlaylist(token, playlist.id, video.id);
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlist.id ? { ...p, itemCount: p.itemCount + 1 } : p))
    );
    if (activePlaylist?.id === playlist.id) {
      setPlaylistRawVideos((prev) => [video, ...prev]);
    }
    notify(`Saved to "${playlist.title}".`);
  };

  const handleCreatePlaylist = async (
    title: string,
    privacyStatus: 'private' | 'unlisted' | 'public',
    video: VideoItem
  ) => {
    if (!token) return;
    const created = await createPlaylist(token, title, '', privacyStatus);
    await addVideoToPlaylist(token, created.id, video.id);
    setPlaylists((prev) => [{ ...created, itemCount: 1 }, ...prev]);
    notify(`Created "${created.title}" and saved video.`);
  };

  const handleRemoveFromPlaylist = (video: VideoItem) => {
    if (!token || !activePlaylist || !video.playlistItemId) return;
    setConfirmState({
      title: 'Remove from playlist?',
      description: `Remove "${video.title}" from "${activePlaylist.title}" on YouTube?`,
      confirmLabel: 'Remove',
      destructive: true,
      action: async () => {
        try {
          await removeVideoFromPlaylist(token, video.playlistItemId!);
          setPlaylistRawVideos((prev) =>
            prev.filter((v) => v.playlistItemId !== video.playlistItemId)
          );
          setPlaylists((prev) =>
            prev.map((p) =>
              p.id === activePlaylist.id ? { ...p, itemCount: Math.max(0, p.itemCount - 1) } : p
            )
          );
          notify(`Removed from "${activePlaylist.title}".`);
        } catch (err) {
          handleApiError(err, 'Could not remove video from playlist.');
        }
      },
    });
  };

  // Feed preference actions
  const handleHideVideo = (video: VideoItem) => {
    updatePrefs((prev) => hideVideo(prev, video));
    notify('Hidden from your LongPlay feed.');
    if (view === 'watch' && activeVideo?.id === video.id) {
      setView(prevView === 'watch' ? 'home' : prevView);
    }
  };

  const handleMuteChannel = (channelId: string, channelTitle: string) => {
    updatePrefs((prev) => muteChannel(prev, { id: channelId, title: channelTitle }));
    notify(`Hid "${channelTitle}" from your LongPlay feed.`);
  };

  const handleUnmuteChannel = (channelId: string) => {
    updatePrefs((prev) => unmuteChannel(prev, channelId));
    notify('Channel restored to your feed.');
  };

  const handleClearHistory = () => {
    setConfirmState({
      title: 'Clear LongPlay watch history?',
      description:
        'This removes your local watch history inside LongPlay. Your YouTube account data is not changed.',
      confirmLabel: 'Clear history',
      destructive: true,
      action: () => {
        updatePrefs((prev) => ({ ...prev, watchHistory: [] }));
        notify('Watch history cleared.');
      },
    });
  };

  const handleResetPersonalization = () => {
    setConfirmState({
      title: 'Reset hidden items and feed ranking?',
      description:
        'This restores all hidden videos and channels and resets your in-app recommendation weights in LongPlay.',
      confirmLabel: 'Reset',
      destructive: true,
      action: () => {
        updatePrefs((prev) => ({
          ...prev,
          mutedChannels: [],
          hiddenVideoIds: [],
          channelAffinity: {},
          categoryAffinity: {},
        }));
        setFiltersOpen(false);
        notify('In-app ranking and hidden items reset.');
      },
    });
  };

  const handleConfirmExecute = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  // Auth loading state
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0e0f11] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#c81e1e]" aria-label="Loading session" />
      </div>
    );
  }

  // Signed-out landing state (real auth gate, zero fake data!)
  if (needsAuth) {
    return (
      <>
        <SignedOutLanding
          onSignIn={handleSignIn}
          isSigningIn={isSigningIn}
          notice={authNotice}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenExtension={() => setExtensionOpen(true)}
        />
        <ExtensionModal
          open={extensionOpen}
          onClose={() => setExtensionOpen(false)}
          defaultShortsCutoffSeconds={prefs.shortsCutoffSeconds}
        />
      </>
    );
  }

  const userDisplayName = myChannel?.title || user?.displayName || 'YouTube User';
  const userAvatar = myChannel?.thumbnail || user?.photoURL || undefined;
  const shortsCutoffLabel = formatCutoffLabel(prefs.shortsCutoffSeconds);

  const renderShortsCounter = (hiddenCount: number) => (
    <button
      type="button"
      onClick={() => setFiltersOpen(true)}
      className="inline-flex items-center gap-1.5 text-xs text-[#78716c] dark:text-[#9ca3af] hover:text-[#141413] dark:hover:text-white cursor-pointer tabular-nums whitespace-nowrap shrink-0"
    >
      <SlidersHorizontal className="h-3.5 w-3.5" />
      <span>
        {hiddenCount > 0
          ? `${hiddenCount} Shorts hidden (≤ ${shortsCutoffLabel})`
          : `Hiding ≤ ${shortsCutoffLabel}`}
      </span>
    </button>
  );

  const renderFeedError = () =>
    feedError && (
      <div className="max-w-xl mx-auto my-14 p-6 rounded-2xl border border-[#e5e5e0] dark:border-[#262a30] bg-[#fafaf8] dark:bg-[#17191c] text-center">
        <AlertCircle className="h-6 w-6 text-[#c81e1e] mx-auto mb-3" />
        <h2 className="font-display text-lg font-bold text-[#141413] dark:text-white">
          Unable to load YouTube feed
        </h2>
        <p className="mt-2 text-sm text-[#57534e] dark:text-[#a1a1aa] leading-relaxed">
          {feedError.message}
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          {token && (
            <button
              type="button"
              onClick={() => void loadCoreFeeds(token)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#141413] dark:bg-white text-white dark:text-[#141413] text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Retry</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="px-4 py-2 rounded-full border border-[#e5e5e0] dark:border-[#262a30] text-sm font-medium text-[#141413] dark:text-white cursor-pointer"
          >
            Sign in again
          </button>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-white dark:bg-[#0e0f11] text-[#141413] dark:text-[#f3f4f6] flex flex-col">
      <TopBar
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onGoHome={() => {
          setView('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        searchQuery={searchInput}
        onSearchQueryChange={setSearchInput}
        onSubmitSearch={(q) => void runSearch(q, searchOrder, searchDuration, false)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenFilters={() => setFiltersOpen(true)}
        onOpenExtension={() => setExtensionOpen(true)}
        shortsCutoffLabel={shortsCutoffLabel}
        userDisplayName={userDisplayName}
        userEmail={user?.email}
        userAvatar={userAvatar}
        myChannel={myChannel}
        onRefreshFeed={() => token && void loadCoreFeeds(token)}
        onSignOut={handleSignOut}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          open={sidebarOpen}
          onCloseMobile={() => {
            if (window.innerWidth < 1024) setSidebarOpen(false);
          }}
          activeView={view}
          activePlaylistId={activePlaylist?.id || null}
          activeChannelId={activeChannel?.id || null}
          onSelectView={(next) => {
            setView(next);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectPlaylist={(pl) => void handleSelectPlaylist(pl)}
          onSelectChannel={(ch) => void handleOpenChannel(ch.id, ch.title, ch.thumbnail)}
          onOpenExtension={() => setExtensionOpen(true)}
          playlists={playlists}
          subscriptions={subscriptions}
        />

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-[1440px] mx-auto">
            {feedError && view !== 'watch' && view !== 'search' ? (
              renderFeedError()
            ) : view === 'home' ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] dark:text-white">
                      Home
                    </h1>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-0.5">
                      Personalized from your subscriptions, liked videos, and LongPlay activity · No Shorts
                    </p>
                  </div>
                  {renderShortsCounter(homeFeed.filteredShortsCount)}
                </div>

                {/* Clean interactive filter bar */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 calm-scroll">
                  {[
                    { id: 'all', label: 'For you' },
                    { id: 'subs', label: 'Subscriptions' },
                    { id: '28', label: 'Science & Tech' },
                    { id: '27', label: 'Education' },
                    { id: '10', label: 'Music' },
                    { id: '20', label: 'Gaming' },
                    { id: '1', label: 'Film' },
                    { id: '24', label: 'Entertainment' },
                  ].map((tab) => {
                    const active = homeFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHomeFilter(tab.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141413] dark:bg-white text-white dark:text-[#141413]'
                            : 'bg-[#f6f6f4] dark:bg-[#17191c] text-[#57534e] dark:text-[#a1a1aa] hover:text-[#141413] dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {feedLoading && homeFeed.videos.length === 0 ? (
                  <VideoGridSkeleton count={12} />
                ) : homeFeed.videos.length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#141413] dark:text-white">
                      No full-length videos match this filter yet.
                    </p>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af]">
                      Try switching back to &ldquo;For you&rdquo; or adjusting your minimum length filter.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
                    {homeFeed.videos.map((video) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        onWatch={handleWatch}
                        onOpenChannel={handleOpenChannel}
                        onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                        onHideVideo={handleHideVideo}
                        onMuteChannel={handleMuteChannel}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : view === 'subscriptions' ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] dark:text-white">
                      Subscriptions
                    </h1>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-0.5 tabular-nums">
                      Latest uploads across {subscriptions.length} subscribed channels
                    </p>
                  </div>
                  {renderShortsCounter(subsFeed.filteredShortsCount)}
                </div>

                {feedLoading && subsFeed.videos.length === 0 ? (
                  <VideoGridSkeleton count={8} />
                ) : subscriptions.length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#141413] dark:text-white">
                      You aren&apos;t subscribed to any channels yet.
                    </p>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af]">
                      Search or browse Explore to find channels and subscribe straight from LongPlay.
                    </p>
                  </div>
                ) : subsFeed.videos.length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#141413] dark:text-white">
                      No recent full-length uploads found.
                    </p>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af]">
                      Your subscribed channels&apos; recent videos may be shorter than {shortsCutoffLabel}.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
                    {subsFeed.videos.map((video) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        onWatch={handleWatch}
                        onOpenChannel={handleOpenChannel}
                        onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                        onHideVideo={handleHideVideo}
                        onMuteChannel={handleMuteChannel}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : view === 'explore' ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] dark:text-white">
                      Explore
                    </h1>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-0.5">
                      Popular full-length videos across YouTube
                    </p>
                  </div>
                  {renderShortsCounter(exploreFeed.filteredShortsCount)}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1 calm-scroll">
                  {EXPLORE_TOPICS.map((topic) => {
                    const active = exploreTopicId === topic.id;
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => void handleSelectExploreTopic(topic.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141413] dark:bg-white text-white dark:text-[#141413]'
                            : 'bg-[#f6f6f4] dark:bg-[#17191c] text-[#57534e] dark:text-[#a1a1aa] hover:text-[#141413] dark:hover:text-white'
                        }`}
                      >
                        {topic.label}
                      </button>
                    );
                  })}
                </div>

                {exploreLoading ? (
                  <VideoGridSkeleton count={8} />
                ) : exploreFeed.videos.length === 0 ? (
                  <div className="py-16 text-center text-sm text-[#78716c]">
                    No full-length videos found for this topic.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
                    {exploreFeed.videos.map((video) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        onWatch={handleWatch}
                        onOpenChannel={handleOpenChannel}
                        onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                        onHideVideo={handleHideVideo}
                        onMuteChannel={handleMuteChannel}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : view === 'search' ? (
              <div className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#e5e5e0] dark:border-[#262a30]">
                  <div>
                    <h1 className="font-display text-xl font-bold tracking-tight text-[#141413] dark:text-white">
                      Results for &ldquo;{activeSearchQuery}&rdquo;
                    </h1>
                    <div className="mt-1">{renderShortsCounter(searchFeed.filteredShortsCount)}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={searchOrder}
                      onChange={(e) => {
                        const next = e.target.value as typeof searchOrder;
                        setSearchOrder(next);
                        void runSearch(activeSearchQuery, next, searchDuration, false);
                      }}
                      aria-label="Sort results"
                      className="h-9 px-3 rounded-full bg-[#f6f6f4] dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] text-xs font-medium text-[#141413] dark:text-white focus:outline-none cursor-pointer"
                    >
                      <option value="relevance">Relevance</option>
                      <option value="date">Upload date</option>
                      <option value="viewCount">View count</option>
                      <option value="rating">Rating</option>
                    </select>

                    <select
                      value={searchDuration}
                      onChange={(e) => {
                        const next = e.target.value as typeof searchDuration;
                        setSearchDuration(next);
                        void runSearch(activeSearchQuery, searchOrder, next, false);
                      }}
                      aria-label="Video length filter"
                      className="h-9 px-3 rounded-full bg-[#f6f6f4] dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] text-xs font-medium text-[#141413] dark:text-white focus:outline-none cursor-pointer"
                    >
                      <option value="any">All &gt; {shortsCutoffLabel}</option>
                      <option value="medium">4–20 minutes</option>
                      <option value="long">Over 20 minutes</option>
                    </select>
                  </div>
                </div>

                {searchError && (
                  <p className="text-sm text-[#991b1b] dark:text-[#fca5a5]">{searchError}</p>
                )}

                {searchLoading && searchFeed.videos.length === 0 ? (
                  <VideoGridSkeleton count={8} />
                ) : searchFeed.videos.length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#141413] dark:text-white">
                      No full-length videos found for &ldquo;{activeSearchQuery}&rdquo;.
                    </p>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af]">
                      Try broadening your query or lowering your {shortsCutoffLabel} duration filter.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
                      {searchFeed.videos.map((video) => (
                        <VideoCard
                          key={video.id}
                          video={video}
                          onWatch={handleWatch}
                          onOpenChannel={handleOpenChannel}
                          onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                          onHideVideo={handleHideVideo}
                          onMuteChannel={handleMuteChannel}
                        />
                      ))}
                    </div>
                    {searchNextPageToken && (
                      <div className="pt-4 flex justify-center">
                        <button
                          type="button"
                          disabled={searchLoading}
                          onClick={() =>
                            void runSearch(
                              activeSearchQuery,
                              searchOrder,
                              searchDuration,
                              true,
                              searchNextPageToken
                            )
                          }
                          className="px-6 py-2.5 rounded-full border border-[#e5e5e0] dark:border-[#262a30] text-sm font-semibold text-[#141413] dark:text-white hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {searchLoading ? 'Loading more…' : 'Load more results'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : view === 'liked' ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] dark:text-white">
                      Liked videos
                    </h1>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-0.5">
                      Synced directly from your YouTube account
                    </p>
                  </div>
                  {renderShortsCounter(likedFeed.filteredShortsCount)}
                </div>

                {likedFeed.videos.length === 0 ? (
                  <div className="py-16 text-center text-sm text-[#78716c]">
                    No full-length liked videos found.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
                    {likedFeed.videos.map((video) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        onWatch={handleWatch}
                        onOpenChannel={handleOpenChannel}
                        onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                        onHideVideo={handleHideVideo}
                        onMuteChannel={handleMuteChannel}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : view === 'history' ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] dark:text-white">
                      Watch history
                    </h1>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-0.5">
                      Videos you watched in LongPlay (stored locally to rank your Home feed)
                    </p>
                  </div>
                  {historyVideos.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearHistory}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#991b1b] dark:text-[#fca5a5] hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear history</span>
                    </button>
                  )}
                </div>

                {historyVideos.length === 0 ? (
                  <div className="py-16 text-center text-sm text-[#78716c]">
                    Videos you watch inside LongPlay will appear here.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
                    {historyVideos.map((video) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        onWatch={handleWatch}
                        onOpenChannel={handleOpenChannel}
                        onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                        onHideVideo={handleHideVideo}
                        onMuteChannel={handleMuteChannel}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : view === 'playlist' ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] dark:text-white">
                      {activePlaylist?.title || 'Playlist'}
                    </h1>
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-0.5 tabular-nums">
                      {activePlaylist?.itemCount ?? 0} total items on YouTube
                      {activePlaylist?.privacyStatus ? ` · ${activePlaylist.privacyStatus}` : ''}
                    </p>
                  </div>
                  {renderShortsCounter(playlistFeed.filteredShortsCount)}
                </div>

                {playlistLoading ? (
                  <VideoGridSkeleton count={8} />
                ) : playlistFeed.videos.length === 0 ? (
                  <div className="py-16 text-center text-sm text-[#78716c]">
                    No full-length videos in this playlist yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
                    {playlistFeed.videos.map((video) => (
                      <VideoCard
                        key={`${video.playlistItemId || video.id}`}
                        video={video}
                        onWatch={handleWatch}
                        onOpenChannel={handleOpenChannel}
                        onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                        onHideVideo={handleHideVideo}
                        onMuteChannel={handleMuteChannel}
                        onRemoveFromPlaylist={handleRemoveFromPlaylist}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : view === 'channel' ? (
              <ChannelView
                channel={activeChannel}
                videos={channelFeed.videos}
                filteredShortsCount={channelFeed.filteredShortsCount}
                shortsCutoffSeconds={prefs.shortsCutoffSeconds}
                loading={channelLoading}
                isSubscribed={Boolean(
                  activeChannel && subscriptionByChannelId.has(activeChannel.id)
                )}
                subBusy={subBusy}
                onToggleSubscribe={() => void handleToggleSubscribe(activeChannel)}
                onBack={() => setView(prevView === 'channel' ? 'home' : prevView)}
                onOpenFilters={() => setFiltersOpen(true)}
                onWatch={handleWatch}
                onOpenChannel={handleOpenChannel}
                onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                onHideVideo={handleHideVideo}
                onMuteChannel={handleMuteChannel}
              />
            ) : view === 'watch' && activeVideo ? (
              <WatchView
                video={activeVideo}
                channel={watchChannel}
                rating={videoRating}
                ratingBusy={ratingBusy}
                isSubscribed={subscriptionByChannelId.has(activeVideo.channelId)}
                subBusy={subBusy}
                comments={comments}
                commentsLoading={commentsLoading}
                commentsDisabled={commentsDisabled}
                commentsNextPageToken={commentsNextPageToken}
                onLoadMoreComments={() => void handleLoadMoreComments()}
                onPostComment={handlePostComment}
                onRate={(r) => void handleRate(r)}
                onToggleSubscribe={() =>
                  void handleToggleSubscribe(
                    watchChannel || {
                      id: activeVideo.channelId,
                      title: activeVideo.channelTitle,
                      description: '',
                      thumbnail: activeVideo.channelThumbnail || '',
                    }
                  )
                }
                onSaveToPlaylist={(v) => setPlaylistModalVideo(v)}
                onHideVideo={handleHideVideo}
                onMuteChannel={handleMuteChannel}
                onOpenChannel={handleOpenChannel}
                relatedVideos={relatedVideos}
                onWatch={handleWatch}
                onBack={() => setView(prevView === 'watch' ? 'home' : prevView)}
                onNotify={notify}
              />
            ) : null}
          </div>
        </main>
      </div>

      {/* Modals & Drawers */}
      <PlaylistsModal
        open={Boolean(playlistModalVideo)}
        video={playlistModalVideo}
        playlists={playlists}
        onClose={() => setPlaylistModalVideo(null)}
        onAddToPlaylist={handleAddToPlaylist}
        onCreatePlaylist={handleCreatePlaylist}
      />

      <FilterPreferencesDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        prefs={prefs}
        onUpdatePrefs={(patch) => updatePrefs((prev) => ({ ...prev, ...patch }))}
        onUnmuteChannel={handleUnmuteChannel}
        onResetPersonalization={handleResetPersonalization}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        destructive={confirmState?.destructive}
        isBusy={confirmBusy}
        onConfirm={() => void handleConfirmExecute()}
        onCancel={() => setConfirmState(null)}
      />

      <ExtensionModal
        open={extensionOpen}
        onClose={() => setExtensionOpen(false)}
        defaultShortsCutoffSeconds={prefs.shortsCutoffSeconds}
      />

      {/* Crisp toast feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-full bg-[#141413] dark:bg-white text-white dark:text-[#141413] text-xs font-medium shadow-xl whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
