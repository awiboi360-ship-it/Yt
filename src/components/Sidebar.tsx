import React, { useState } from 'react';
import {
  Clock,
  Compass,
  Home,
  ListVideo,
  Puzzle,
  ThumbsUp,
  Tv,
  X,
} from 'lucide-react';
import { AppView, ChannelSummary, PlaylistSummary } from '../types/youtube';
import { getInitials } from '../utils/format';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  activeView: AppView;
  activePlaylistId: string | null;
  activeChannelId: string | null;
  onSelectView: (view: AppView) => void;
  onSelectPlaylist: (playlist: PlaylistSummary) => void;
  onSelectChannel: (channel: ChannelSummary) => void;
  onOpenExtension: () => void;
  playlists: PlaylistSummary[];
  subscriptions: ChannelSummary[];
}

const ChannelAvatar: React.FC<{ channel: ChannelSummary }> = ({ channel }) => {
  const [failed, setFailed] = useState(false);
  if (channel.thumbnail && !failed) {
    return (
      <img
        src={channel.thumbnail}
        alt={channel.title}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-6 w-6 rounded-full object-cover shrink-0"
      />
    );
  }
  return (
    <span className="h-6 w-6 rounded-full bg-[#e5e5e0] dark:bg-[#262a30] text-[10px] font-semibold text-[#57534e] dark:text-[#d1d5db] flex items-center justify-center shrink-0">
      {getInitials(channel.title)}
    </span>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onCloseMobile,
  activeView,
  activePlaylistId,
  activeChannelId,
  onSelectView,
  onSelectPlaylist,
  onSelectChannel,
  onOpenExtension,
  playlists,
  subscriptions,
}) => {
  const [showAllSubs, setShowAllSubs] = useState(false);

  const visibleSubs = showAllSubs ? subscriptions : subscriptions.slice(0, 12);

  const navButtonClass = (isActive: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap ${
      isActive
        ? 'bg-[#f6f6f4] dark:bg-[#1e2126] font-semibold text-[#141413] dark:text-white'
        : 'text-[#57534e] dark:text-[#a1a1aa] hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] hover:text-[#141413] dark:hover:text-white'
    }`;

  const content = (
    <div className="flex flex-col h-full py-3 px-3 overflow-y-auto calm-scroll">
      {/* Primary Navigation */}
      <nav aria-label="Main navigation" className="space-y-0.5">
        <button
          type="button"
          onClick={() => {
            onSelectView('home');
            onCloseMobile();
          }}
          className={navButtonClass(activeView === 'home')}
        >
          <Home className={`h-4 w-4 shrink-0 ${activeView === 'home' ? 'text-[#c81e1e]' : ''}`} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('subscriptions');
            onCloseMobile();
          }}
          className={navButtonClass(activeView === 'subscriptions')}
        >
          <Tv
            className={`h-4 w-4 shrink-0 ${activeView === 'subscriptions' ? 'text-[#c81e1e]' : ''}`}
          />
          <span>Subscriptions</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('explore');
            onCloseMobile();
          }}
          className={navButtonClass(activeView === 'explore')}
        >
          <Compass
            className={`h-4 w-4 shrink-0 ${activeView === 'explore' ? 'text-[#c81e1e]' : ''}`}
          />
          <span>Explore</span>
        </button>
      </nav>

      {/* Library */}
      <div className="mt-5 pt-4 border-t border-[#e5e5e0] dark:border-[#262a30] space-y-0.5">
        <p className="px-3 pb-1.5 text-xs font-medium text-[#78716c] dark:text-[#71717a]">
          Library
        </p>

        <button
          type="button"
          onClick={() => {
            onSelectView('liked');
            onCloseMobile();
          }}
          className={navButtonClass(activeView === 'liked')}
        >
          <ThumbsUp
            className={`h-4 w-4 shrink-0 ${activeView === 'liked' ? 'text-[#c81e1e]' : ''}`}
          />
          <span>Liked videos</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('history');
            onCloseMobile();
          }}
          className={navButtonClass(activeView === 'history')}
        >
          <Clock
            className={`h-4 w-4 shrink-0 ${activeView === 'history' ? 'text-[#c81e1e]' : ''}`}
          />
          <span>Watch history</span>
        </button>

        {playlists.map((playlist) => {
          const active = activeView === 'playlist' && activePlaylistId === playlist.id;
          return (
            <button
              key={playlist.id}
              type="button"
              onClick={() => {
                onSelectPlaylist(playlist);
                onCloseMobile();
              }}
              className={navButtonClass(active)}
            >
              <ListVideo className={`h-4 w-4 shrink-0 ${active ? 'text-[#c81e1e]' : ''}`} />
              <span className="truncate">{playlist.title}</span>
            </button>
          );
        })}
      </div>

      {/* Subscribed Channels */}
      {subscriptions.length > 0 && (
        <div className="mt-5 pt-4 border-t border-[#e5e5e0] dark:border-[#262a30] space-y-0.5">
          <p className="px-3 pb-1.5 text-xs font-medium text-[#78716c] dark:text-[#71717a]">
            Channels
          </p>

          {visibleSubs.map((channel) => {
            const active = activeView === 'channel' && activeChannelId === channel.id;
            return (
              <button
                key={channel.id}
                type="button"
                onClick={() => {
                  onSelectChannel(channel);
                  onCloseMobile();
                }}
                className={navButtonClass(active)}
              >
                <ChannelAvatar channel={channel} />
                <span className="truncate">{channel.title}</span>
              </button>
            );
          })}

          {subscriptions.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllSubs((v) => !v)}
              className="w-full px-3 py-2 text-left text-xs font-medium text-[#57534e] dark:text-[#9ca3af] hover:text-[#141413] dark:hover:text-white transition-colors cursor-pointer"
            >
              {showAllSubs ? 'Show fewer channels' : `Show all ${subscriptions.length} channels`}
            </button>
          )}
        </div>
      )}

      {/* Companion Browser Extension */}
      <div className="mt-auto pt-4 border-t border-[#e5e5e0] dark:border-[#262a30]">
        <button
          type="button"
          onClick={() => {
            onOpenExtension();
            onCloseMobile();
          }}
          className={navButtonClass(false)}
        >
          <Puzzle className="h-4 w-4 shrink-0 text-[#c81e1e]" />
          <span>Browser extension</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#e5e5e0] dark:border-[#262a30] bg-white dark:bg-[#0e0f11] sticky top-16 h-[calc(100vh-4rem)] transition-all duration-200 ${
          open ? 'w-[244px]' : 'w-0 border-r-0 overflow-hidden'
        }`}
      >
        {open && content}
      </aside>

      {/* Mobile slide-over drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[272px] max-w-[82vw] h-full bg-white dark:bg-[#0e0f11] border-r border-[#e5e5e0] dark:border-[#262a30] flex flex-col z-10 shadow-xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#e5e5e0] dark:border-[#262a30]">
              <span className="font-display font-bold text-[17px]">LongPlay</span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{content}</div>
          </aside>
        </div>
      )}
    </>
  );
};
