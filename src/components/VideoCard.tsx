import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  EyeOff,
  ListPlus,
  MoreVertical,
  Play,
  Trash2,
} from 'lucide-react';
import { VideoItem } from '../types/youtube';
import { formatCompactNumber, formatRelativeDate, getInitials } from '../utils/format';

interface VideoCardProps {
  video: VideoItem;
  layout?: 'grid' | 'compact';
  onWatch: (video: VideoItem) => void;
  onOpenChannel: (channelId: string, channelTitle: string, channelThumbnail?: string) => void;
  onSaveToPlaylist: (video: VideoItem) => void;
  onHideVideo: (video: VideoItem) => void;
  onMuteChannel: (channelId: string, channelTitle: string) => void;
  onRemoveFromPlaylist?: (video: VideoItem) => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  layout = 'grid',
  onWatch,
  onOpenChannel,
  onSaveToPlaylist,
  onHideVideo,
  onMuteChannel,
  onRemoveFromPlaylist,
}) => {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setThumbFailed(false);
  }, [video.thumbnail]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [video.channelThumbnail]);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  const isLive = video.liveBroadcastContent === 'live';

  const thumbnailBox = (
    <button
      type="button"
      onClick={() => onWatch(video)}
      className={`group relative block overflow-hidden rounded-xl bg-[#f1f1ed] dark:bg-[#1a1d22] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c81e1e] focus-visible:outline-offset-2 ${
        layout === 'compact' ? 'w-40 sm:w-44 shrink-0 aspect-video' : 'w-full aspect-video'
      }`}
      aria-label={`Watch ${video.title}`}
    >
      {video.thumbnail && !thumbFailed ? (
        <img
          src={video.thumbnail}
          alt={video.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setThumbFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
        />
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#e7e5e4] to-[#d6d3d1] dark:from-[#1f2329] dark:to-[#15181c] text-[#57534e] dark:text-[#9ca3af] px-3 text-center">
          <Play className="h-6 w-6 mb-1 opacity-70" />
          <span className="text-[11px] font-medium line-clamp-2">{video.channelTitle}</span>
        </div>
      )}

      {video.durationFormatted && (
        <span
          className={`absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium tabular-nums tracking-tight ${
            isLive
              ? 'bg-[#c81e1e] text-white'
              : 'bg-black/80 text-white'
          }`}
        >
          {video.durationFormatted}
        </span>
      )}
    </button>
  );

  const actionMenu = (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((o) => !o);
        }}
        aria-label="More options"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#78716c] hover:text-[#141413] dark:hover:text-white hover:bg-[#f6f6f4] dark:hover:bg-[#1e2126] transition-colors cursor-pointer"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-1 w-52 rounded-xl bg-white dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] shadow-lg py-1.5 z-40">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onSaveToPlaylist(video);
            }}
            className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] flex items-center gap-2.5 cursor-pointer"
          >
            <ListPlus className="h-3.5 w-3.5 text-[#78716c]" />
            <span>Save to playlist</span>
          </button>

          {onRemoveFromPlaylist && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onRemoveFromPlaylist(video);
              }}
              className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#991b1b] dark:text-[#fca5a5] hover:bg-[#fef2f2] dark:hover:bg-[#2a1717] flex items-center gap-2.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove from playlist</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onHideVideo(video);
            }}
            className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] flex items-center gap-2.5 cursor-pointer"
          >
            <EyeOff className="h-3.5 w-3.5 text-[#78716c]" />
            <span>Not interested</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onMuteChannel(video.channelId, video.channelTitle);
            }}
            className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] flex items-center gap-2.5 cursor-pointer"
          >
            <Ban className="h-3.5 w-3.5 text-[#78716c]" />
            <span className="truncate">Hide channel from feed</span>
          </button>
        </div>
      )}
    </div>
  );

  if (layout === 'compact') {
    return (
      <article className="flex gap-3 items-start group/card">
        {thumbnailBox}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <button
              type="button"
              onClick={() => onWatch(video)}
              className="text-left text-[13.5px] font-semibold leading-snug text-[#141413] dark:text-[#f3f4f6] line-clamp-2 hover:text-[#c81e1e] dark:hover:text-[#f87171] transition-colors cursor-pointer"
            >
              {video.title}
            </button>
            {actionMenu}
          </div>

          <button
            type="button"
            onClick={() => onOpenChannel(video.channelId, video.channelTitle, video.channelThumbnail)}
            className="mt-1 text-left text-xs text-[#57534e] dark:text-[#9ca3af] hover:text-[#141413] dark:hover:text-white truncate block max-w-full cursor-pointer"
          >
            {video.channelTitle}
          </button>

          <p className="mt-0.5 text-xs text-[#78716c] dark:text-[#71717a] tabular-nums truncate">
            {formatCompactNumber(video.viewCount)} views
            {video.publishedAt ? ` · ${formatRelativeDate(video.publishedAt)}` : ''}
          </p>
        </div>
      </article>
    );
  }

  return (
    <article className="flex flex-col">
      {thumbnailBox}

      <div className="mt-3 flex items-start gap-3">
        <button
          type="button"
          onClick={() => onOpenChannel(video.channelId, video.channelTitle, video.channelThumbnail)}
          aria-label={`View channel ${video.channelTitle}`}
          className="h-9 w-9 rounded-full overflow-hidden shrink-0 bg-[#f1f1ed] dark:bg-[#1e2126] flex items-center justify-center text-xs font-semibold text-[#57534e] dark:text-[#d1d5db] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c81e1e]"
        >
          {video.channelThumbnail && !avatarFailed ? (
            <img
              src={video.channelThumbnail}
              alt={video.channelTitle}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{getInitials(video.channelTitle)}</span>
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <button
              type="button"
              onClick={() => onWatch(video)}
              className="text-left font-display text-[14.5px] font-semibold leading-snug text-[#141413] dark:text-[#f3f4f6] line-clamp-2 hover:text-[#c81e1e] dark:hover:text-[#f87171] transition-colors cursor-pointer"
            >
              {video.title}
            </button>
            {actionMenu}
          </div>

          <button
            type="button"
            onClick={() => onOpenChannel(video.channelId, video.channelTitle, video.channelThumbnail)}
            className="mt-1 text-left text-[13px] text-[#57534e] dark:text-[#9ca3af] hover:text-[#141413] dark:hover:text-white truncate block max-w-full cursor-pointer"
          >
            {video.channelTitle}
          </button>

          <p className="mt-0.5 text-[12.5px] text-[#78716c] dark:text-[#71717a] tabular-nums truncate">
            {formatCompactNumber(video.viewCount)} views
            {video.publishedAt ? ` · ${formatRelativeDate(video.publishedAt)}` : ''}
          </p>
        </div>
      </div>
    </article>
  );
};
