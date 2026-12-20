import React, { useState } from 'react';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { ChannelSummary, VideoItem } from '../types/youtube';
import { formatCompactNumber, formatCutoffLabel, getInitials } from '../utils/format';
import { VideoCard } from './VideoCard';
import { VideoGridSkeleton } from './VideoGridSkeleton';

interface ChannelViewProps {
  channel: ChannelSummary | null;
  videos: VideoItem[];
  filteredShortsCount: number;
  shortsCutoffSeconds: number;
  loading: boolean;
  isSubscribed: boolean;
  subBusy: boolean;
  onToggleSubscribe: () => void;
  onBack: () => void;
  onOpenFilters: () => void;
  onWatch: (video: VideoItem) => void;
  onOpenChannel: (channelId: string, channelTitle: string, channelThumbnail?: string) => void;
  onSaveToPlaylist: (video: VideoItem) => void;
  onHideVideo: (video: VideoItem) => void;
  onMuteChannel: (channelId: string, channelTitle: string) => void;
}

export const ChannelView: React.FC<ChannelViewProps> = ({
  channel,
  videos,
  filteredShortsCount,
  shortsCutoffSeconds,
  loading,
  isSubscribed,
  subBusy,
  onToggleSubscribe,
  onBack,
  onOpenFilters,
  onWatch,
  onOpenChannel,
  onSaveToPlaylist,
  onHideVideo,
  onMuteChannel,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] dark:text-[#9ca3af] hover:text-[#141413] dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      {channel && (
        <div className="pb-6 border-b border-[#e5e5e0] dark:border-[#262a30] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full overflow-hidden bg-[#f1f1ed] dark:bg-[#1e2126] flex items-center justify-center text-lg font-bold text-[#57534e] dark:text-[#d1d5db] shrink-0">
              {channel.thumbnail && !avatarFailed ? (
                <img
                  src={channel.thumbnail}
                  alt={channel.title}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{getInitials(channel.title)}</span>
              )}
            </div>

            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] dark:text-white truncate">
                {channel.title}
              </h1>
              <p className="mt-1 text-sm text-[#57534e] dark:text-[#9ca3af] tabular-nums">
                {channel.customUrl ? `${channel.customUrl} · ` : ''}
                {channel.subscriberCount !== undefined
                  ? `${formatCompactNumber(channel.subscriberCount)} subscribers`
                  : ''}
                {channel.videoCount !== undefined
                  ? ` · ${formatCompactNumber(channel.videoCount)} videos`
                  : ''}
              </p>
              {channel.description && (
                <p className="mt-2 text-xs text-[#78716c] dark:text-[#71717a] line-clamp-2 max-w-[65ch]">
                  {channel.description}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={subBusy}
            onClick={onToggleSubscribe}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              isSubscribed
                ? 'bg-[#f6f6f4] dark:bg-[#1e2126] text-[#141413] dark:text-white border border-[#e5e5e0] dark:border-[#262a30] hover:bg-[#efefe9] dark:hover:bg-[#262a30]'
                : 'bg-[#141413] dark:bg-white text-white dark:text-[#141413] hover:bg-[#292524] dark:hover:bg-[#e5e7eb]'
            }`}
          >
            {subBusy ? 'Updating…' : isSubscribed ? 'Subscribed' : 'Subscribe'}
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-base font-semibold text-[#141413] dark:text-white">
          Full-length uploads
        </h2>
        <button
          type="button"
          onClick={onOpenFilters}
          className="inline-flex items-center gap-1.5 text-xs text-[#78716c] dark:text-[#9ca3af] hover:text-[#141413] dark:hover:text-white cursor-pointer tabular-nums"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>
            {filteredShortsCount > 0
              ? `${filteredShortsCount} Shorts hidden (≤ ${formatCutoffLabel(shortsCutoffSeconds)})`
              : `Hiding ≤ ${formatCutoffLabel(shortsCutoffSeconds)}`}
          </span>
        </button>
      </div>

      {loading ? (
        <VideoGridSkeleton count={8} />
      ) : videos.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm font-medium text-[#141413] dark:text-white">
            No full-length uploads found for this channel.
          </p>
          <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-1">
            Recent uploads may be shorter than your {formatCutoffLabel(shortsCutoffSeconds)} filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">
          {videos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              onWatch={onWatch}
              onOpenChannel={onOpenChannel}
              onSaveToPlaylist={onSaveToPlaylist}
              onHideVideo={onHideVideo}
              onMuteChannel={onMuteChannel}
            />
          ))}
        </div>
      )}
    </div>
  );
};
