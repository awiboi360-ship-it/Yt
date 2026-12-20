import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  EyeOff,
  ListPlus,
  Maximize2,
  Minimize2,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { ChannelSummary, CommentItem, VideoItem } from '../types/youtube';
import {
  formatCompactNumber,
  formatFullDate,
  formatRelativeDate,
  getInitials,
  parseTimestampToSeconds,
} from '../utils/format';
import { VideoCard } from './VideoCard';

interface WatchViewProps {
  video: VideoItem;
  channel: ChannelSummary | null;
  rating: 'like' | 'dislike' | 'none';
  ratingBusy: boolean;
  isSubscribed: boolean;
  subBusy: boolean;
  comments: CommentItem[];
  commentsLoading: boolean;
  commentsDisabled: boolean;
  commentsNextPageToken?: string;
  onLoadMoreComments: () => void;
  onPostComment: (text: string) => Promise<void>;
  onRate: (rating: 'like' | 'dislike') => void;
  onToggleSubscribe: () => void;
  onSaveToPlaylist: (video: VideoItem) => void;
  onHideVideo: (video: VideoItem) => void;
  onMuteChannel: (channelId: string, channelTitle: string) => void;
  onOpenChannel: (channelId: string, channelTitle: string, channelThumbnail?: string) => void;
  relatedVideos: VideoItem[];
  onWatch: (video: VideoItem) => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

const TOKEN_RE = /(https?:\/\/[^\s]+|\b\d{1,2}:\d{2}(?::\d{2})?\b)/g;

const SafeDescription: React.FC<{
  text: string;
  onSeek: (seconds: number) => void;
}> = ({ text, onSeek }) => {
  const lines = text.split('\n');
  return (
    <div className="space-y-1 text-sm leading-relaxed text-[#292524] dark:text-[#d4d4d8] whitespace-pre-wrap break-words">
      {lines.map((line, li) => {
        const parts = line.split(TOKEN_RE);
        return (
          <p key={li} className="min-h-[1em]">
            {parts.map((part, pi) => {
              if (/^https?:\/\//.test(part)) {
                return (
                  <a
                    key={pi}
                    href={part}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#c81e1e] dark:text-[#f87171] hover:underline break-all"
                  >
                    {part}
                  </a>
                );
              }
              if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(part)) {
                const sec = parseTimestampToSeconds(part);
                return (
                  <button
                    key={pi}
                    type="button"
                    onClick={() => onSeek(sec)}
                    className="text-[#c81e1e] dark:text-[#f87171] font-mono text-[13px] hover:underline cursor-pointer"
                  >
                    {part}
                  </button>
                );
              }
              return <React.Fragment key={pi}>{part}</React.Fragment>;
            })}
          </p>
        );
      })}
    </div>
  );
};

const CommentRow: React.FC<{ comment: CommentItem }> = ({ comment }) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  return (
    <div className="flex gap-3 py-4 border-b border-[#efefe9] dark:border-[#1f2329] last:border-b-0">
      <div className="h-9 w-9 rounded-full overflow-hidden bg-[#f1f1ed] dark:bg-[#1e2126] flex items-center justify-center text-xs font-semibold text-[#57534e] dark:text-[#d1d5db] shrink-0">
        {comment.authorProfileImageUrl && !avatarFailed ? (
          <img
            src={comment.authorProfileImageUrl}
            alt={comment.authorDisplayName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{getInitials(comment.authorDisplayName)}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-[#78716c] dark:text-[#9ca3af]">
          <span className="font-semibold text-[#141413] dark:text-white">
            {comment.authorDisplayName}
          </span>
          <span className="mx-1.5" aria-hidden="true">
            ·
          </span>
          <span>{formatRelativeDate(comment.publishedAt)}</span>
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[#292524] dark:text-[#e4e4e7] whitespace-pre-wrap break-words">
          {comment.textOriginal}
        </p>
        <div className="mt-2 flex items-center gap-4 text-xs text-[#78716c] dark:text-[#9ca3af] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <ThumbsUp className="h-3.5 w-3.5" />
            {formatCompactNumber(comment.likeCount)}
          </span>
          {comment.totalReplyCount > 0 && (
            <span>
              {comment.totalReplyCount} {comment.totalReplyCount === 1 ? 'reply' : 'replies'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const WatchView: React.FC<WatchViewProps> = ({
  video,
  channel,
  rating,
  ratingBusy,
  isSubscribed,
  subBusy,
  comments,
  commentsLoading,
  commentsDisabled,
  commentsNextPageToken,
  onLoadMoreComments,
  onPostComment,
  onRate,
  onToggleSubscribe,
  onSaveToPlaylist,
  onHideVideo,
  onMuteChannel,
  onOpenChannel,
  relatedVideos,
  onWatch,
  onBack,
  onNotify,
}) => {
  const [theatre, setTheatre] = useState(false);
  const [expandedDesc, setExpandedDesc] = useState(false);
  const [startSeconds, setStartSeconds] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setStartSeconds(0);
    setExpandedDesc(false);
    setCommentText('');
    setCommentError(null);
    setAvatarFailed(false);
  }, [video.id]);

  const embedUrl = `https://www.youtube-nocookie.com/embed/${video.id}?rel=0&modestbranding=1&autoplay=1${
    startSeconds > 0 ? `&start=${startSeconds}` : ''
  }`;

  const handleShare = async () => {
    const url = `https://www.youtube.com/watch?v=${video.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onNotify('Video link copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(url);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setCommentError(null);
    setPostingComment(true);
    try {
      await onPostComment(trimmed);
      setCommentText('');
    } catch (err: any) {
      setCommentError(err?.message || 'Could not post comment.');
    } finally {
      setPostingComment(false);
    }
  };

  const channelAvatar = channel?.thumbnail || video.channelThumbnail;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] dark:text-[#9ca3af] hover:text-[#141413] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to feed</span>
        </button>

        <button
          type="button"
          onClick={() => setTheatre((t) => !t)}
          className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#57534e] dark:text-[#a1a1aa] border border-[#e5e5e0] dark:border-[#262a30] hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] transition-colors cursor-pointer"
        >
          {theatre ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span>{theatre ? 'Standard view' : 'Theatre mode'}</span>
        </button>
      </div>

      {/* Player & Theatre placement */}
      <div className={theatre ? 'space-y-6' : 'grid grid-cols-1 xl:grid-cols-12 gap-8 items-start'}>
        <div className={theatre ? 'w-full' : 'xl:col-span-8 min-w-0 space-y-5'}>
          {/* 16:9 YouTube Privacy-Enhanced Embed */}
          <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black">
            <iframe
              key={`${video.id}-${startSeconds}`}
              src={embedUrl}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>

          <div className={theatre ? 'max-w-[960px] space-y-5' : 'space-y-5'}>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-snug text-[#141413] dark:text-white">
              {video.title}
            </h1>

            {/* Channel & Actions Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#e5e5e0] dark:border-[#262a30]">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onOpenChannel(video.channelId, video.channelTitle, channelAvatar)}
                  className="h-10 w-10 rounded-full overflow-hidden bg-[#f1f1ed] dark:bg-[#1e2126] flex items-center justify-center text-xs font-bold text-[#57534e] dark:text-[#d1d5db] shrink-0 cursor-pointer"
                >
                  {channelAvatar && !avatarFailed ? (
                    <img
                      src={channelAvatar}
                      alt={video.channelTitle}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{getInitials(video.channelTitle)}</span>
                  )}
                </button>

                <div className="min-w-0 mr-2">
                  <button
                    type="button"
                    onClick={() => onOpenChannel(video.channelId, video.channelTitle, channelAvatar)}
                    className="font-display text-sm font-semibold text-[#141413] dark:text-white hover:text-[#c81e1e] truncate block max-w-full cursor-pointer"
                  >
                    {video.channelTitle}
                  </button>
                  {channel?.subscriberCount !== undefined && (
                    <p className="text-xs text-[#78716c] dark:text-[#9ca3af] tabular-nums">
                      {formatCompactNumber(channel.subscriberCount)} subscribers
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={subBusy}
                  onClick={onToggleSubscribe}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    isSubscribed
                      ? 'bg-[#f6f6f4] dark:bg-[#1e2126] text-[#141413] dark:text-white border border-[#e5e5e0] dark:border-[#262a30] hover:bg-[#efefe9] dark:hover:bg-[#262a30]'
                      : 'bg-[#141413] dark:bg-white text-white dark:text-[#141413] hover:bg-[#292524] dark:hover:bg-[#e5e7eb]'
                  }`}
                >
                  {subBusy ? 'Updating…' : isSubscribed ? 'Subscribed' : 'Subscribe'}
                </button>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-full border border-[#e5e5e0] dark:border-[#262a30] bg-[#f6f6f4] dark:bg-[#17191c] overflow-hidden">
                  <button
                    type="button"
                    disabled={ratingBusy}
                    onClick={() => onRate('like')}
                    aria-pressed={rating === 'like'}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                      rating === 'like'
                        ? 'text-[#c81e1e] dark:text-[#f87171] bg-[#fef2f2] dark:bg-[#2a1717]'
                        : 'text-[#141413] dark:text-[#f3f4f6] hover:bg-[#efefe9] dark:hover:bg-[#22262c]'
                    }`}
                  >
                    <ThumbsUp className={`h-4 w-4 ${rating === 'like' ? 'fill-current' : ''}`} />
                    <span className="tabular-nums">
                      {video.likeCount !== undefined ? formatCompactNumber(video.likeCount) : 'Like'}
                    </span>
                  </button>
                  <span className="w-px h-5 bg-[#e5e5e0] dark:bg-[#262a30]" aria-hidden="true" />
                  <button
                    type="button"
                    disabled={ratingBusy}
                    onClick={() => onRate('dislike')}
                    aria-pressed={rating === 'dislike'}
                    aria-label="Dislike video"
                    className={`inline-flex items-center px-3 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                      rating === 'dislike'
                        ? 'text-[#c81e1e] dark:text-[#f87171] bg-[#fef2f2] dark:bg-[#2a1717]'
                        : 'text-[#141413] dark:text-[#f3f4f6] hover:bg-[#efefe9] dark:hover:bg-[#22262c]'
                    }`}
                  >
                    <ThumbsDown className={`h-4 w-4 ${rating === 'dislike' ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onSaveToPlaylist(video)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border border-[#e5e5e0] dark:border-[#262a30] bg-[#f6f6f4] dark:bg-[#17191c] text-[#141413] dark:text-[#f3f4f6] hover:bg-[#efefe9] dark:hover:bg-[#22262c] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ListPlus className="h-4 w-4" />
                  <span>Save</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border border-[#e5e5e0] dark:border-[#262a30] bg-[#f6f6f4] dark:bg-[#17191c] text-[#141413] dark:text-[#f3f4f6] hover:bg-[#efefe9] dark:hover:bg-[#22262c] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="h-4 w-4 text-[#15803d]" /> : <Share2 className="h-4 w-4" />}
                  <span>{copied ? 'Copied' : 'Share'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onHideVideo(video)}
                  title="Mark as not interested"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border border-[#e5e5e0] dark:border-[#262a30] text-[#57534e] dark:text-[#9ca3af] hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Not interested</span>
                </button>
              </div>
            </div>

            {/* Description */}
            <div className="rounded-xl bg-[#f6f6f4] dark:bg-[#17191c] p-4 sm:p-5">
              <p className="text-xs font-semibold text-[#141413] dark:text-white tabular-nums mb-2">
                {formatCompactNumber(video.viewCount)} views
                {video.publishedAt ? ` · ${formatFullDate(video.publishedAt)}` : ''}
                {video.durationFormatted && video.durationFormatted !== '—'
                  ? ` · ${video.durationFormatted}`
                  : ''}
              </p>
              {video.description ? (
                <>
                  <div className={expandedDesc ? '' : 'line-clamp-4 overflow-hidden'}>
                    <SafeDescription text={video.description} onSeek={(sec) => setStartSeconds(sec)} />
                  </div>
                  {video.description.length > 220 && (
                    <button
                      type="button"
                      onClick={() => setExpandedDesc((v) => !v)}
                      className="mt-2.5 text-xs font-semibold text-[#141413] dark:text-white hover:underline cursor-pointer"
                    >
                      {expandedDesc ? 'Show less' : 'Show full description'}
                    </button>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#78716c] dark:text-[#9ca3af]">No description provided.</p>
              )}
            </div>

            {/* Comments */}
            <section className="pt-2">
              <h2 className="font-display text-base font-bold text-[#141413] dark:text-white tabular-nums">
                {video.commentCount !== undefined
                  ? `${formatCompactNumber(video.commentCount)} comments`
                  : 'Comments'}
              </h2>

              {commentsDisabled ? (
                <p className="mt-3 text-sm text-[#78716c] dark:text-[#9ca3af]">
                  Comments are turned off for this video on YouTube.
                </p>
              ) : (
                <>
                  <form onSubmit={handleCommentSubmit} className="mt-4 flex gap-3 items-start">
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add a public comment on YouTube…"
                      rows={2}
                      maxLength={2000}
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#f6f6f4] dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] text-sm text-[#141413] dark:text-white placeholder:text-[#78716c] focus:outline-none focus:border-[#141413] dark:focus:border-[#6b7280] resize-none"
                    />
                    <button
                      type="submit"
                      disabled={!commentText.trim() || postingComment}
                      className="inline-flex h-10 px-4 items-center gap-1.5 rounded-full bg-[#141413] dark:bg-white text-white dark:text-[#141413] text-xs font-semibold hover:bg-[#292524] dark:hover:bg-[#e5e7eb] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{postingComment ? 'Posting…' : 'Comment'}</span>
                    </button>
                  </form>

                  {commentError && (
                    <p className="mt-2 text-xs text-[#991b1b] dark:text-[#fca5a5]">{commentError}</p>
                  )}

                  <div className="mt-4">
                    {commentsLoading && comments.length === 0 ? (
                      <div className="space-y-4 py-3 animate-pulse">
                        {[0, 1, 2].map((i) => (
                          <div key={i} className="flex gap-3">
                            <div className="h-9 w-9 rounded-full bg-[#efefe9] dark:bg-[#1a1d22]" />
                            <div className="flex-1 space-y-2 py-1">
                              <div className="h-3 w-36 rounded bg-[#efefe9] dark:bg-[#1a1d22]" />
                              <div className="h-3.5 w-4/5 rounded bg-[#efefe9] dark:bg-[#1a1d22]" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : comments.length === 0 ? (
                      <p className="py-6 text-sm text-[#78716c] dark:text-[#9ca3af]">
                        No comments loaded yet.
                      </p>
                    ) : (
                      <>
                        {comments.map((comment) => (
                          <CommentRow key={comment.id} comment={comment} />
                        ))}
                        {commentsNextPageToken && (
                          <button
                            type="button"
                            disabled={commentsLoading}
                            onClick={onLoadMoreComments}
                            className="mt-4 px-4 py-2 rounded-full text-xs font-semibold border border-[#e5e5e0] dark:border-[#262a30] text-[#141413] dark:text-white hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] cursor-pointer disabled:opacity-50"
                          >
                            {commentsLoading ? 'Loading…' : 'Load more comments'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        </div>

        {/* Up Next (Shorts-free) */}
        <aside className={theatre ? 'max-w-[1280px] pt-6 border-t border-[#e5e5e0] dark:border-[#262a30]' : 'xl:col-span-4 space-y-4'}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-bold text-[#141413] dark:text-white">
              Up next · Shorts-free
            </h2>
          </div>

          {relatedVideos.length === 0 ? (
            <p className="text-xs text-[#78716c] dark:text-[#9ca3af]">
              No additional full-length videos queued yet.
            </p>
          ) : theatre ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {relatedVideos.slice(0, 8).map((v) => (
                <VideoCard
                  key={v.id}
                  video={v}
                  onWatch={onWatch}
                  onOpenChannel={onOpenChannel}
                  onSaveToPlaylist={onSaveToPlaylist}
                  onHideVideo={onHideVideo}
                  onMuteChannel={onMuteChannel}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {relatedVideos.slice(0, 14).map((v) => (
                <VideoCard
                  key={v.id}
                  video={v}
                  layout="compact"
                  onWatch={onWatch}
                  onOpenChannel={onOpenChannel}
                  onSaveToPlaylist={onSaveToPlaylist}
                  onHideVideo={onHideVideo}
                  onMuteChannel={onMuteChannel}
                />
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
