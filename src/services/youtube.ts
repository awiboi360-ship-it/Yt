import {
  ChannelSummary,
  CommentItem,
  FeedResult,
  PlaylistSummary,
  UserPreferences,
  VideoItem,
  YouTubeApiError,
} from '../types/youtube';
import { formatDuration, isShortVideo, parseIsoDuration } from '../utils/format';

const YT_BASE = 'https://www.googleapis.com/youtube/v3';

interface FilterOptions {
  shortsCutoffSeconds: number;
  filterShortHashtags: boolean;
  hideLiveStreams?: boolean;
  mutedChannelIds?: Set<string>;
  hiddenVideoIds?: Set<string>;
}

function buildFilterOptions(prefs: UserPreferences): FilterOptions {
  return {
    shortsCutoffSeconds: prefs.shortsCutoffSeconds,
    filterShortHashtags: prefs.filterShortHashtags,
    hideLiveStreams: prefs.hideLiveStreams,
    mutedChannelIds: new Set(prefs.mutedChannels.map((c) => c.id)),
    hiddenVideoIds: new Set(prefs.hiddenVideoIds),
  };
}

function pickBestThumbnail(thumbnails: any): string {
  if (!thumbnails) return '';
  return (
    thumbnails.maxres?.url ||
    thumbnails.standard?.url ||
    thumbnails.high?.url ||
    thumbnails.medium?.url ||
    thumbnails.default?.url ||
    ''
  );
}

function pickAvatarThumbnail(thumbnails: any): string {
  if (!thumbnails) return '';
  return thumbnails.medium?.url || thumbnails.high?.url || thumbnails.default?.url || '';
}

function mapVideoResource(item: any, source?: VideoItem['source'], playlistItemId?: string): VideoItem {
  const snippet = item.snippet || {};
  const contentDetails = item.contentDetails || {};
  const statistics = item.statistics || {};
  const durationSeconds = parseIsoDuration(contentDetails.duration);
  const liveBroadcastContent = snippet.liveBroadcastContent || 'none';

  return {
    id: typeof item.id === 'string' ? item.id : item.id?.videoId || '',
    title: snippet.title || 'Untitled video',
    description: snippet.description || '',
    channelId: snippet.channelId || '',
    channelTitle: snippet.channelTitle || 'Unknown channel',
    publishedAt: snippet.publishedAt || '',
    thumbnail: pickBestThumbnail(snippet.thumbnails),
    durationSeconds,
    durationFormatted: formatDuration(durationSeconds, liveBroadcastContent),
    viewCount: Number(statistics.viewCount || 0),
    likeCount: statistics.likeCount !== undefined ? Number(statistics.likeCount) : undefined,
    commentCount: statistics.commentCount !== undefined ? Number(statistics.commentCount) : undefined,
    categoryId: snippet.categoryId,
    tags: Array.isArray(snippet.tags) ? snippet.tags : undefined,
    liveBroadcastContent,
    playlistItemId,
    source,
  };
}

async function ytFetch<T = any>(
  token: string,
  path: string,
  params: Record<string, string | number | boolean | undefined>,
  init?: RequestInit
): Promise<T> {
  const url = new URL(`${YT_BASE}${path}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers || {}),
      },
    });
  } catch {
    throw new YouTubeApiError(
      'Network error while reaching YouTube. Check your connection and try again.',
      'network'
    );
  }

  if (res.status === 204) {
    return {} as T;
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    const errReason = data?.error?.errors?.[0]?.reason || '';
    const errMessage = data?.error?.message || `YouTube request failed (${res.status})`;

    if (res.status === 401) {
      throw new YouTubeApiError(
        'Your Google session expired. Please sign in again to continue.',
        'auth_expired',
        401
      );
    }

    if (res.status === 403) {
      if (errReason === 'commentsDisabled') {
        throw new YouTubeApiError('Comments are turned off for this video.', 'comments_disabled', 403);
      }
      if (errReason === 'quotaExceeded' || errReason === 'dailyLimitExceeded') {
        throw new YouTubeApiError(
          'Daily YouTube API quota reached for this project. Try again later.',
          'quota_exceeded',
          403
        );
      }
      if (
        errReason === 'accessNotConfigured' ||
        /has not been used in project|is disabled/i.test(errMessage)
      ) {
        throw new YouTubeApiError(
          'The YouTube Data API v3 is not enabled yet on this Google Cloud project. Enable it in Google Cloud Console, then refresh.',
          'api_disabled',
          403
        );
      }
      if (
        errReason === 'insufficientPermissions' ||
        errReason === 'forbidden' ||
        /insufficient authentication scopes/i.test(errMessage)
      ) {
        throw new YouTubeApiError(
          'LongPlay needs YouTube permission from your Google account. Sign out and sign back in, making sure to allow YouTube access.',
          'insufficient_permissions',
          403
        );
      }
      throw new YouTubeApiError(errMessage, 'unknown', 403);
    }

    if (res.status === 404) {
      throw new YouTubeApiError('The requested YouTube item could not be found.', 'not_found', 404);
    }

    throw new YouTubeApiError(errMessage, 'unknown', res.status);
  }

  return data as T;
}

export function applyFeedFilters(videos: VideoItem[], prefs: UserPreferences): FeedResult {
  const opts = buildFilterOptions(prefs);
  const kept: VideoItem[] = [];
  const seen = new Set<string>();
  let filteredShortsCount = 0;
  let filteredMutedCount = 0;

  for (const video of videos) {
    if (!video.id || seen.has(video.id)) continue;
    seen.add(video.id);

    if (video.title === 'Private video' || video.title === 'Deleted video') {
      continue;
    }

    if (opts.hiddenVideoIds?.has(video.id) || opts.mutedChannelIds?.has(video.channelId)) {
      filteredMutedCount++;
      continue;
    }

    if (opts.hideLiveStreams && video.liveBroadcastContent === 'live') {
      continue;
    }

    if (isShortVideo(video, opts.shortsCutoffSeconds, opts.filterShortHashtags)) {
      filteredShortsCount++;
      continue;
    }

    kept.push(video);
  }

  return {
    videos: kept,
    filteredShortsCount,
    filteredMutedCount,
  };
}

export async function getMyChannel(token: string): Promise<ChannelSummary | null> {
  const data = await ytFetch(token, '/channels', {
    part: 'snippet,statistics,contentDetails',
    mine: true,
  });
  const item = data?.items?.[0];
  if (!item) return null;
  return {
    id: item.id,
    title: item.snippet?.title || 'My YouTube Channel',
    description: item.snippet?.description || '',
    thumbnail: pickAvatarThumbnail(item.snippet?.thumbnails),
    customUrl: item.snippet?.customUrl,
    subscriberCount: Number(item.statistics?.subscriberCount || 0),
    videoCount: Number(item.statistics?.videoCount || 0),
    viewCount: Number(item.statistics?.viewCount || 0),
    uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads,
  };
}

export async function getChannelDetails(token: string, channelId: string): Promise<ChannelSummary> {
  const data = await ytFetch(token, '/channels', {
    part: 'snippet,statistics,contentDetails,brandingSettings',
    id: channelId,
  });
  const item = data?.items?.[0];
  if (!item) {
    throw new YouTubeApiError('Channel not found.', 'not_found', 404);
  }
  return {
    id: item.id,
    title: item.snippet?.title || 'Channel',
    description: item.snippet?.description || '',
    thumbnail: pickAvatarThumbnail(item.snippet?.thumbnails),
    customUrl: item.snippet?.customUrl,
    subscriberCount: Number(item.statistics?.subscriberCount || 0),
    videoCount: Number(item.statistics?.videoCount || 0),
    viewCount: Number(item.statistics?.viewCount || 0),
    bannerUrl: item.brandingSettings?.image?.bannerExternalUrl,
    uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads,
  };
}

export async function hydrateVideosByIds(
  token: string,
  ids: string[],
  source?: VideoItem['source'],
  playlistItemMap?: Record<string, string>
): Promise<VideoItem[]> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  const batches: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += 50) {
    batches.push(uniqueIds.slice(i, i + 50));
  }

  const results = await Promise.all(
    batches.map((batch) =>
      ytFetch(token, '/videos', {
        part: 'snippet,contentDetails,statistics',
        id: batch.join(','),
        maxResults: 50,
      })
    )
  );

  const byId = new Map<string, VideoItem>();
  for (const res of results) {
    for (const item of res?.items || []) {
      const mapped = mapVideoResource(item, source, playlistItemMap?.[item.id]);
      byId.set(mapped.id, mapped);
    }
  }

  // Preserve requested ordering
  return uniqueIds.map((id) => byId.get(id)).filter((v): v is VideoItem => Boolean(v));
}

export async function attachChannelAvatars(
  token: string,
  videos: VideoItem[],
  knownAvatars?: Record<string, string>
): Promise<VideoItem[]> {
  const missingIds = Array.from(
    new Set(
      videos
        .map((v) => v.channelId)
        .filter((id) => id && !knownAvatars?.[id])
    )
  );

  const avatarMap: Record<string, string> = { ...(knownAvatars || {}) };

  if (missingIds.length > 0) {
    const batches: string[][] = [];
    for (let i = 0; i < missingIds.length; i += 50) {
      batches.push(missingIds.slice(i, i + 50));
    }
    try {
      const responses = await Promise.all(
        batches.map((batch) =>
          ytFetch(token, '/channels', {
            part: 'snippet',
            id: batch.join(','),
            maxResults: 50,
          })
        )
      );
      for (const res of responses) {
        for (const ch of res?.items || []) {
          avatarMap[ch.id] = pickAvatarThumbnail(ch.snippet?.thumbnails);
        }
      }
    } catch {
      // Non-fatal: VideoCard gracefully renders initials fallback
    }
  }

  return videos.map((v) => ({
    ...v,
    channelThumbnail: v.channelThumbnail || avatarMap[v.channelId] || undefined,
  }));
}

export async function getSubscriptions(token: string, maxPages = 2): Promise<ChannelSummary[]> {
  const all: ChannelSummary[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < maxPages; page++) {
    const data = await ytFetch(token, '/subscriptions', {
      part: 'snippet,contentDetails',
      mine: true,
      maxResults: 50,
      order: 'alphabetical',
      pageToken,
    });

    for (const item of data?.items || []) {
      const resourceChannelId = item.snippet?.resourceId?.channelId;
      if (!resourceChannelId) continue;
      all.push({
        id: resourceChannelId,
        subscriptionId: item.id,
        title: item.snippet?.title || 'Channel',
        description: item.snippet?.description || '',
        thumbnail: pickAvatarThumbnail(item.snippet?.thumbnails),
        uploadsPlaylistId: resourceChannelId.startsWith('UC')
          ? `UU${resourceChannelId.slice(2)}`
          : undefined,
      });
    }

    pageToken = data?.nextPageToken;
    if (!pageToken) break;
  }

  return all;
}

export async function getSubscriptionRawVideos(
  token: string,
  subscriptions: ChannelSummary[],
  maxChannels = 24,
  perChannel = 4
): Promise<VideoItem[]> {
  if (subscriptions.length === 0) return [];

  const chosen = subscriptions.slice(0, maxChannels);
  const videoIds: string[] = [];

  // Use the low-quota uploads playlist (UU...) trick: 1 unit per channel vs 100 units for search!
  const chunks: ChannelSummary[][] = [];
  for (let i = 0; i < chosen.length; i += 6) {
    chunks.push(chosen.slice(i, i + 6));
  }

  for (const chunk of chunks) {
    const settled = await Promise.allSettled(
      chunk.map(async (sub) => {
        const uploadsId = sub.uploadsPlaylistId || (sub.id.startsWith('UC') ? `UU${sub.id.slice(2)}` : '');
        if (!uploadsId) return [];
        const data = await ytFetch(token, '/playlistItems', {
          part: 'contentDetails',
          playlistId: uploadsId,
          maxResults: perChannel,
        });
        return (data?.items || [])
          .map((item: any) => item.contentDetails?.videoId as string)
          .filter(Boolean);
      })
    );

    for (const result of settled) {
      if (result.status === 'fulfilled') {
        videoIds.push(...result.value);
      }
    }
  }

  if (videoIds.length === 0) return [];

  // Cap at 100 most recent unique ids for hydration (2 quota units)
  const hydrated = await hydrateVideosByIds(token, Array.from(new Set(videoIds)).slice(0, 100), 'subscription');
  const avatarMap: Record<string, string> = {};
  for (const sub of subscriptions) {
    if (sub.thumbnail) avatarMap[sub.id] = sub.thumbnail;
  }

  hydrated.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  return attachChannelAvatars(token, hydrated, avatarMap);
}

export async function getPopularRawVideos(
  token: string,
  videoCategoryId?: string,
  maxResults = 50
): Promise<VideoItem[]> {
  const data = await ytFetch(token, '/videos', {
    part: 'snippet,contentDetails,statistics',
    chart: 'mostPopular',
    maxResults,
    regionCode: 'US',
    videoCategoryId: videoCategoryId || undefined,
  });

  const videos = (data?.items || []).map((item: any) => mapVideoResource(item, 'popular'));
  return attachChannelAvatars(token, videos);
}

export async function getLikedRawVideos(token: string, maxResults = 50): Promise<VideoItem[]> {
  const data = await ytFetch(token, '/videos', {
    part: 'snippet,contentDetails,statistics',
    myRating: 'like',
    maxResults,
  });
  const videos = (data?.items || []).map((item: any) => mapVideoResource(item, 'liked'));
  return attachChannelAvatars(token, videos);
}

export async function getMyPlaylists(token: string): Promise<PlaylistSummary[]> {
  const data = await ytFetch(token, '/playlists', {
    part: 'snippet,contentDetails,status',
    mine: true,
    maxResults: 50,
  });

  return (data?.items || []).map((item: any) => ({
    id: item.id,
    title: item.snippet?.title || 'Untitled playlist',
    description: item.snippet?.description || '',
    thumbnail: pickBestThumbnail(item.snippet?.thumbnails),
    itemCount: Number(item.contentDetails?.itemCount || 0),
    privacyStatus: item.status?.privacyStatus,
    publishedAt: item.snippet?.publishedAt,
  }));
}

export async function getPlaylistRawVideos(
  token: string,
  playlistId: string,
  maxResults = 50
): Promise<VideoItem[]> {
  const data = await ytFetch(token, '/playlistItems', {
    part: 'snippet,contentDetails',
    playlistId,
    maxResults,
  });

  const playlistItemMap: Record<string, string> = {};
  const videoIds: string[] = [];

  for (const item of data?.items || []) {
    const vid = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
    if (vid) {
      videoIds.push(vid);
      if (item.id) playlistItemMap[vid] = item.id;
    }
  }

  const hydrated = await hydrateVideosByIds(token, videoIds, 'playlist', playlistItemMap);
  return attachChannelAvatars(token, hydrated);
}

export async function getChannelRawVideos(
  token: string,
  channel: ChannelSummary,
  maxResults = 40
): Promise<VideoItem[]> {
  const uploadsId =
    channel.uploadsPlaylistId || (channel.id.startsWith('UC') ? `UU${channel.id.slice(2)}` : '');
  if (!uploadsId) return [];

  const data = await ytFetch(token, '/playlistItems', {
    part: 'contentDetails',
    playlistId: uploadsId,
    maxResults,
  });
  const ids = (data?.items || [])
    .map((item: any) => item.contentDetails?.videoId as string)
    .filter(Boolean);

  const hydrated = await hydrateVideosByIds(token, ids, 'channel');
  return hydrated.map((v) => ({
    ...v,
    channelThumbnail: v.channelThumbnail || channel.thumbnail || undefined,
  }));
}

export async function searchRawVideos(
  token: string,
  query: string,
  options?: {
    order?: 'relevance' | 'date' | 'viewCount' | 'rating';
    videoDuration?: 'any' | 'medium' | 'long';
    pageToken?: string;
    maxResults?: number;
  }
): Promise<{ videos: VideoItem[]; nextPageToken?: string }> {
  const data = await ytFetch(token, '/search', {
    part: 'snippet',
    type: 'video',
    q: query,
    maxResults: options?.maxResults || 36,
    order: options?.order || 'relevance',
    videoDuration: options?.videoDuration && options.videoDuration !== 'any' ? options.videoDuration : undefined,
    pageToken: options?.pageToken,
    safeSearch: 'moderate',
  });

  const ids = (data?.items || [])
    .map((item: any) => item.id?.videoId as string)
    .filter(Boolean);

  const hydrated = await hydrateVideosByIds(token, ids, 'search');
  const withAvatars = await attachChannelAvatars(token, hydrated);

  return {
    videos: withAvatars,
    nextPageToken: data?.nextPageToken,
  };
}

export async function getVideoById(token: string, videoId: string): Promise<VideoItem> {
  const videos = await hydrateVideosByIds(token, [videoId]);
  if (videos.length === 0) {
    throw new YouTubeApiError('Video not found or unavailable.', 'not_found', 404);
  }
  const withAvatar = await attachChannelAvatars(token, videos);
  return withAvatar[0];
}

export async function getVideoRating(
  token: string,
  videoId: string
): Promise<'like' | 'dislike' | 'none'> {
  try {
    const data = await ytFetch(token, '/videos/getRating', { id: videoId });
    const rating = data?.items?.[0]?.rating;
    if (rating === 'like' || rating === 'dislike') return rating;
    return 'none';
  } catch {
    return 'none';
  }
}

export async function rateVideo(
  token: string,
  videoId: string,
  rating: 'like' | 'dislike' | 'none'
): Promise<void> {
  await ytFetch(token, '/videos/rate', { id: videoId, rating }, { method: 'POST' });
}

export async function subscribeToChannel(token: string, channelId: string): Promise<string> {
  const data = await ytFetch(
    token,
    '/subscriptions',
    { part: 'snippet' },
    {
      method: 'POST',
      body: JSON.stringify({
        snippet: {
          resourceId: {
            kind: 'youtube#channel',
            channelId,
          },
        },
      }),
    }
  );
  return data?.id || '';
}

export async function unsubscribeFromChannel(token: string, subscriptionId: string): Promise<void> {
  await ytFetch(token, '/subscriptions', { id: subscriptionId }, { method: 'DELETE' });
}

export async function getVideoComments(
  token: string,
  videoId: string,
  pageToken?: string
): Promise<{ comments: CommentItem[]; nextPageToken?: string }> {
  const data = await ytFetch(token, '/commentThreads', {
    part: 'snippet',
    videoId,
    maxResults: 25,
    order: 'relevance',
    textFormat: 'plainText',
    pageToken,
  });

  const comments: CommentItem[] = (data?.items || []).map((item: any) => {
    const top = item.snippet?.topLevelComment?.snippet || {};
    return {
      id: item.id,
      authorDisplayName: top.authorDisplayName || 'YouTube User',
      authorProfileImageUrl: top.authorProfileImageUrl || '',
      authorChannelId: top.authorChannelId?.value,
      textDisplay: top.textDisplay || '',
      textOriginal: top.textOriginal || top.textDisplay || '',
      publishedAt: top.publishedAt || '',
      likeCount: Number(top.likeCount || 0),
      totalReplyCount: Number(item.snippet?.totalReplyCount || 0),
    };
  });

  return {
    comments,
    nextPageToken: data?.nextPageToken,
  };
}

export async function postComment(
  token: string,
  videoId: string,
  text: string
): Promise<CommentItem> {
  const data = await ytFetch(
    token,
    '/commentThreads',
    { part: 'snippet' },
    {
      method: 'POST',
      body: JSON.stringify({
        snippet: {
          videoId,
          topLevelComment: {
            snippet: {
              textOriginal: text,
            },
          },
        },
      }),
    }
  );

  const top = data?.snippet?.topLevelComment?.snippet || {};
  return {
    id: data?.id || `local-${Date.now()}`,
    authorDisplayName: top.authorDisplayName || 'You',
    authorProfileImageUrl: top.authorProfileImageUrl || '',
    authorChannelId: top.authorChannelId?.value,
    textDisplay: top.textOriginal || text,
    textOriginal: top.textOriginal || text,
    publishedAt: top.publishedAt || new Date().toISOString(),
    likeCount: 0,
    totalReplyCount: 0,
  };
}

export async function createPlaylist(
  token: string,
  title: string,
  description = '',
  privacyStatus: 'private' | 'unlisted' | 'public' = 'private'
): Promise<PlaylistSummary> {
  const data = await ytFetch(
    token,
    '/playlists',
    { part: 'snippet,status' },
    {
      method: 'POST',
      body: JSON.stringify({
        snippet: { title, description },
        status: { privacyStatus },
      }),
    }
  );

  return {
    id: data?.id,
    title: data?.snippet?.title || title,
    description: data?.snippet?.description || description,
    thumbnail: pickBestThumbnail(data?.snippet?.thumbnails),
    itemCount: 0,
    privacyStatus: data?.status?.privacyStatus || privacyStatus,
    publishedAt: data?.snippet?.publishedAt,
  };
}

export async function addVideoToPlaylist(
  token: string,
  playlistId: string,
  videoId: string
): Promise<string> {
  const data = await ytFetch(
    token,
    '/playlistItems',
    { part: 'snippet' },
    {
      method: 'POST',
      body: JSON.stringify({
        snippet: {
          playlistId,
          resourceId: {
            kind: 'youtube#video',
            videoId,
          },
        },
      }),
    }
  );
  return data?.id || '';
}

export async function removeVideoFromPlaylist(token: string, playlistItemId: string): Promise<void> {
  await ytFetch(token, '/playlistItems', { id: playlistItemId }, { method: 'DELETE' });
}

/**
 * Builds a personalized pre-Shorts Home feed combining the user's real subscriptions,
 * liked videos signals, regional popular long-form videos, and in-app affinity weights.
 */
export function rankPersonalizedHomeFeed(
  subscriptionVideos: VideoItem[],
  popularVideos: VideoItem[],
  likedVideos: VideoItem[],
  prefs: UserPreferences
): VideoItem[] {
  const likedChannelBoost: Record<string, number> = {};
  const likedCategoryBoost: Record<string, number> = {};
  const likedIds = new Set<string>();

  for (const v of likedVideos) {
    likedIds.add(v.id);
    if (v.channelId) likedChannelBoost[v.channelId] = (likedChannelBoost[v.channelId] || 0) + 1.5;
    if (v.categoryId) likedCategoryBoost[v.categoryId] = (likedCategoryBoost[v.categoryId] || 0) + 0.8;
  }

  const now = Date.now();
  const combined = [...subscriptionVideos, ...popularVideos];
  const seen = new Set<string>();

  const scored = combined
    .filter((v) => {
      if (!v.id || seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    })
    .map((video) => {
      const ageHours = Math.max(1, (now - new Date(video.publishedAt).getTime()) / 3_600_000);
      const recencyScore = 24 / Math.pow(ageHours + 6, 0.55);
      const sourceBonus = video.source === 'subscription' ? 5.5 : 1.0;
      const inAppChannel = (prefs.channelAffinity[video.channelId] || 0) * 1.4;
      const inAppCategory = video.categoryId ? (prefs.categoryAffinity[video.categoryId] || 0) * 0.9 : 0;
      const likedChannel = Math.min(6, likedChannelBoost[video.channelId] || 0);
      const likedCategory = video.categoryId ? Math.min(4, likedCategoryBoost[video.categoryId] || 0) : 0;
      const alreadyLikedPenalty = likedIds.has(video.id) ? -1.5 : 0;
      // Gently reward substantial long-form videos (>= 8 min)
      const longFormBonus = video.durationSeconds >= 480 ? 1.2 : 0;

      const score =
        recencyScore +
        sourceBonus +
        inAppChannel +
        inAppCategory +
        likedChannel +
        likedCategory +
        longFormBonus +
        alreadyLikedPenalty;

      return { video, score };
    });

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.video);
}
