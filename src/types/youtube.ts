export type AppView =
  | 'home'
  | 'subscriptions'
  | 'explore'
  | 'search'
  | 'liked'
  | 'history'
  | 'playlist'
  | 'channel'
  | 'watch';

export type ShortsCutoffSeconds = 60 | 90 | 180 | 300 | 600;

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  channelId: string;
  channelTitle: string;
  channelThumbnail?: string;
  publishedAt: string;
  thumbnail: string;
  durationSeconds: number;
  durationFormatted: string;
  viewCount: number;
  likeCount?: number;
  commentCount?: number;
  categoryId?: string;
  tags?: string[];
  liveBroadcastContent?: string;
  playlistItemId?: string;
  source?: 'subscription' | 'liked' | 'popular' | 'search' | 'topic' | 'playlist' | 'channel' | 'history';
  isHiddenShort?: boolean;
}

export interface ChannelSummary {
  id: string;
  subscriptionId?: string;
  title: string;
  description: string;
  thumbnail: string;
  customUrl?: string;
  subscriberCount?: number;
  videoCount?: number;
  viewCount?: number;
  bannerUrl?: string;
  uploadsPlaylistId?: string;
}

export interface PlaylistSummary {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  itemCount: number;
  privacyStatus?: 'public' | 'unlisted' | 'private';
  publishedAt?: string;
}

export interface CommentItem {
  id: string;
  authorDisplayName: string;
  authorProfileImageUrl: string;
  authorChannelId?: string;
  textDisplay: string;
  textOriginal: string;
  publishedAt: string;
  likeCount: number;
  totalReplyCount: number;
}

export interface WatchHistoryEntry {
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  thumbnail: string;
  durationSeconds: number;
  durationFormatted: string;
  viewCount: number;
  publishedAt: string;
  categoryId?: string;
  watchedAt: number;
}

export interface FeedResult {
  videos: VideoItem[];
  filteredShortsCount: number;
  filteredMutedCount: number;
  nextPageToken?: string;
}

export interface MutedChannel {
  id: string;
  title: string;
}

export interface UserPreferences {
  shortsCutoffSeconds: ShortsCutoffSeconds;
  filterShortHashtags: boolean;
  hideLiveStreams: boolean;
  mutedChannels: MutedChannel[];
  hiddenVideoIds: string[];
  watchHistory: WatchHistoryEntry[];
  channelAffinity: Record<string, number>;
  categoryAffinity: Record<string, number>;
  preferredTopics: string[];
  theme: 'light' | 'dark';
}

export type YouTubeErrorKind =
  | 'auth_expired'
  | 'api_disabled'
  | 'quota_exceeded'
  | 'insufficient_permissions'
  | 'comments_disabled'
  | 'not_found'
  | 'network'
  | 'unknown';

export class YouTubeApiError extends Error {
  kind: YouTubeErrorKind;
  status?: number;

  constructor(message: string, kind: YouTubeErrorKind, status?: number) {
    super(message);
    this.name = 'YouTubeApiError';
    this.kind = kind;
    this.status = status;
  }
}

export interface ExploreTopic {
  id: string;
  label: string;
  query: string;
  categoryId?: string;
}

export const EXPLORE_TOPICS: ExploreTopic[] = [
  { id: 'all', label: 'All', query: '' },
  { id: 'science', label: 'Science & Tech', query: 'science technology documentary', categoryId: '28' },
  { id: 'education', label: 'Essays & Learning', query: 'video essay deep dive', categoryId: '27' },
  { id: 'music', label: 'Music', query: 'full album live session music', categoryId: '10' },
  { id: 'gaming', label: 'Gaming', query: 'gaming retrospective analysis', categoryId: '20' },
  { id: 'history', label: 'History', query: 'history documentary full episode' },
  { id: 'design', label: 'Design & Film', query: 'cinematography design breakdown', categoryId: '1' },
  { id: 'cooking', label: 'Cooking', query: 'cooking full recipe techniques' },
  { id: 'sports', label: 'Sports', query: 'sports documentary analysis', categoryId: '17' },
];
