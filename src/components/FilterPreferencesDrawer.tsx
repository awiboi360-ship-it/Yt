import React from 'react';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { ShortsCutoffSeconds, UserPreferences } from '../types/youtube';
import { formatCutoffLabel } from '../utils/format';

interface FilterPreferencesDrawerProps {
  open: boolean;
  onClose: () => void;
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onUnmuteChannel: (channelId: string) => void;
  onResetPersonalization: () => void;
}

const CUTOFF_OPTIONS: { value: ShortsCutoffSeconds; hint: string }[] = [
  { value: 60, hint: 'Classic Shorts' },
  { value: 90, hint: 'Strict' },
  { value: 180, hint: 'Current 3m max' },
  { value: 300, hint: '5m+ only' },
  { value: 600, hint: '10m+ deep focus' },
];

export const FilterPreferencesDrawer: React.FC<FilterPreferencesDrawerProps> = ({
  open,
  onClose,
  prefs,
  onUpdatePrefs,
  onUnmuteChannel,
  onResetPersonalization,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shorts filter and feed preferences"
    >
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-sm h-full bg-white dark:bg-[#131518] border-l border-[#e5e5e0] dark:border-[#262a30] shadow-2xl flex flex-col">
        <div className="h-16 px-5 border-b border-[#e5e5e0] dark:border-[#262a30] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#c81e1e]" />
            <h2 className="font-display text-base font-bold text-[#141413] dark:text-white">
              Shorts &amp; feed filters
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#78716c] hover:bg-[#f6f6f4] dark:hover:bg-[#1e2126] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto calm-scroll p-5 space-y-7">
          {/* Duration cutoff */}
          <section>
            <h3 className="font-display text-sm font-semibold text-[#141413] dark:text-white">
              Minimum video length
            </h3>
            <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-1 leading-relaxed">
              Any video at or below this duration is hidden across Home, Subscriptions, Explore,
              Search, and channel pages.
            </p>
            <div className="mt-3 space-y-1.5">
              {CUTOFF_OPTIONS.map((opt) => {
                const active = prefs.shortsCutoffSeconds === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdatePrefs({ shortsCutoffSeconds: opt.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'border-[#c81e1e] bg-[#fef2f2] dark:bg-[#2a1717] text-[#141413] dark:text-white'
                        : 'border-[#e5e5e0] dark:border-[#262a30] hover:bg-[#f6f6f4] dark:hover:bg-[#1a1d22] text-[#57534e] dark:text-[#d1d5db]'
                    }`}
                  >
                    <span className="text-sm font-medium tabular-nums">
                      Hide ≤ {formatCutoffLabel(opt.value)}
                    </span>
                    <span className="text-xs text-[#78716c] dark:text-[#9ca3af]">{opt.hint}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Extra toggles */}
          <section className="pt-5 border-t border-[#e5e5e0] dark:border-[#262a30] space-y-4">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[#141413] dark:text-white">
                  Filter #shorts hashtags
                </p>
                <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-0.5 leading-relaxed">
                  Also hide videos tagged with #shorts or #youtubeshorts even when slightly longer.
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.filterShortHashtags}
                onChange={(e) => onUpdatePrefs({ filterShortHashtags: e.target.checked })}
                className="mt-1 h-4 w-4 accent-[#c81e1e] shrink-0 cursor-pointer"
              />
            </label>

            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[#141413] dark:text-white">
                  Hide active livestreams
                </p>
                <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-0.5 leading-relaxed">
                  Show only finished, on-demand videos in your feeds.
                </p>
              </div>
              <input
                type="checkbox"
                checked={prefs.hideLiveStreams}
                onChange={(e) => onUpdatePrefs({ hideLiveStreams: e.target.checked })}
                className="mt-1 h-4 w-4 accent-[#c81e1e] shrink-0 cursor-pointer"
              />
            </label>
          </section>

          {/* Hidden channels */}
          <section className="pt-5 border-t border-[#e5e5e0] dark:border-[#262a30]">
            <h3 className="font-display text-sm font-semibold text-[#141413] dark:text-white">
              Hidden channels
            </h3>
            {prefs.mutedChannels.length === 0 ? (
              <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-1.5 leading-relaxed">
                No channels hidden. Use the menu on any video card to hide a channel from your
                feeds.
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-[#e5e5e0] dark:divide-[#262a30]">
                {prefs.mutedChannels.map((ch) => (
                  <li key={ch.id} className="py-2 flex items-center justify-between gap-3">
                    <span className="text-sm text-[#141413] dark:text-[#f3f4f6] truncate">
                      {ch.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnmuteChannel(ch.id)}
                      className="text-xs font-medium text-[#c81e1e] dark:text-[#f87171] hover:underline shrink-0 cursor-pointer"
                    >
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Personalization info */}
          <section className="pt-5 border-t border-[#e5e5e0] dark:border-[#262a30]">
            <h3 className="font-display text-sm font-semibold text-[#141413] dark:text-white">
              How Home is ranked
            </h3>
            <p className="text-xs text-[#78716c] dark:text-[#9ca3af] mt-1.5 leading-relaxed">
              Your Home feed blends recent uploads from your subscribed channels, your liked
              videos, and regional long-form popular videos—re-ranked using your watches, likes,
              dislikes, and hidden items in LongPlay.
            </p>
            <button
              type="button"
              onClick={onResetPersonalization}
              className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-[#57534e] dark:text-[#a1a1aa] hover:text-[#141413] dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset hidden items &amp; in-app ranking</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
