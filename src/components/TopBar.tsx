import React, { useEffect, useRef, useState } from 'react';
import {
  LogOut,
  Menu,
  Moon,
  Play,
  Puzzle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { ChannelSummary } from '../types/youtube';
import { getInitials } from '../utils/format';

interface TopBarProps {
  onToggleSidebar: () => void;
  onGoHome: () => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSubmitSearch: (q: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenFilters: () => void;
  onOpenExtension: () => void;
  shortsCutoffLabel: string;
  userDisplayName: string;
  userEmail?: string | null;
  userAvatar?: string;
  myChannel: ChannelSummary | null;
  onRefreshFeed: () => void;
  onSignOut: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onToggleSidebar,
  onGoHome,
  searchQuery,
  onSearchQueryChange,
  onSubmitSearch,
  theme,
  onToggleTheme,
  onOpenFilters,
  onOpenExtension,
  shortsCutoffLabel,
  userDisplayName,
  userEmail,
  userAvatar,
  myChannel,
  onRefreshFeed,
  onSignOut,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userAvatar]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    onSubmitSearch(trimmed);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0e0f11]/95 backdrop-blur-sm border-b border-[#e5e5e0] dark:border-[#262a30] px-3 sm:px-5 flex items-center justify-between gap-4">
      {/* Left: Menu + Brand wordmark */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] transition-colors cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c81e1e] focus-visible:outline-offset-2 rounded-lg"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#c81e1e] text-white shrink-0">
            <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
          </span>
          <span className="hidden sm:inline font-display text-[17px] font-bold tracking-tight text-[#141413] dark:text-white">
            LongPlay
          </span>
        </button>
      </div>

      {/* Center: Search */}
      <form
        onSubmit={handleFormSubmit}
        className="flex-1 max-w-[600px] flex items-center"
        role="search"
      >
        <div className="relative flex w-full items-center">
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search full-length videos…"
            aria-label="Search YouTube videos"
            className="w-full h-10 pl-4 pr-20 rounded-full bg-[#f6f6f4] dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] text-sm text-[#141413] dark:text-[#f3f4f6] placeholder:text-[#78716c] dark:placeholder:text-[#71717a] focus:outline-none focus:border-[#141413] dark:focus:border-[#6b7280] focus:bg-white dark:focus:bg-[#131518] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                onSearchQueryChange('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-11 inline-flex h-7 w-7 items-center justify-center rounded-full text-[#78716c] hover:text-[#141413] dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-1 inline-flex h-8 w-9 items-center justify-center rounded-full text-[#57534e] dark:text-[#d1d5db] hover:bg-[#e5e5e0]/70 dark:hover:bg-[#262a30] transition-colors cursor-pointer"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </form>

      {/* Right: Filter preferences + Theme + Account */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenFilters}
          title="Shorts filter & feed preferences"
          className="inline-flex h-10 items-center gap-2 px-3 rounded-full border border-[#e5e5e0] dark:border-[#262a30] text-xs font-medium text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#c81e1e]" />
          <span className="hidden md:inline tabular-nums">&gt; {shortsCutoffLabel}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full text-[#57534e] dark:text-[#9ca3af] hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Account menu"
            aria-expanded={menuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full overflow-hidden border border-[#e5e5e0] dark:border-[#262a30] bg-[#f6f6f4] dark:bg-[#17191c] text-xs font-semibold text-[#141413] dark:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c81e1e] focus-visible:outline-offset-2"
          >
            {userAvatar && !avatarFailed ? (
              <img
                src={userAvatar}
                alt={userDisplayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{getInitials(userDisplayName)}</span>
            )}
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] shadow-lg overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-[#e5e5e0] dark:border-[#262a30]">
                <p className="text-sm font-semibold text-[#141413] dark:text-white truncate">
                  {myChannel?.title || userDisplayName}
                </p>
                {userEmail && (
                  <p className="text-xs text-[#78716c] dark:text-[#9ca3af] truncate mt-0.5">
                    {userEmail}
                  </p>
                )}
              </div>

              <div className="py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRefreshFeed();
                  }}
                  className="w-full px-4 py-2 text-sm text-left flex items-center gap-2.5 text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4 text-[#78716c]" />
                  <span>Refresh YouTube feed</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenFilters();
                  }}
                  className="w-full px-4 py-2 text-sm text-left flex items-center gap-2.5 text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4 text-[#78716c]" />
                  <span>Shorts &amp; feed preferences</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenExtension();
                  }}
                  className="w-full px-4 py-2 text-sm text-left flex items-center gap-2.5 text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] transition-colors cursor-pointer"
                >
                  <Puzzle className="h-4 w-4 text-[#78716c]" />
                  <span>Browser extension (MV3)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleTheme();
                  }}
                  className="w-full px-4 py-2 text-sm text-left flex items-center gap-2.5 text-[#141413] dark:text-[#f3f4f6] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] transition-colors cursor-pointer sm:hidden"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-[#78716c]" />
                  ) : (
                    <Moon className="h-4 w-4 text-[#78716c]" />
                  )}
                  <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
                </button>
              </div>

              <div className="border-t border-[#e5e5e0] dark:border-[#262a30] py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-4 py-2 text-sm text-left flex items-center gap-2.5 text-[#991b1b] dark:text-[#fca5a5] hover:bg-[#fef2f2] dark:hover:bg-[#2a1717] transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
