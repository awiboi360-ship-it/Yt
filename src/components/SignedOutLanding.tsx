import React from 'react';
import { Moon, Play, Sun, ShieldCheck, SlidersHorizontal, Search } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenExtension: () => void;
}

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({
  onSignIn,
  isSigningIn,
  notice,
  theme,
  onToggleTheme,
  onOpenExtension,
}) => {
  return (
    <div className="min-h-screen bg-white dark:bg-[#0e0f11] text-[#141413] dark:text-[#f3f4f6] flex flex-col">
      {/* Minimal 3-zone top bar */}
      <header className="w-full max-w-[1280px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#c81e1e] text-white">
            <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">LongPlay</span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm text-[#57534e] dark:text-[#9ca3af]">
          <a
            href="#how-it-works"
            className="hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            How it works
          </a>
          <a
            href="#permissions"
            className="hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Your account
          </a>
          <button
            type="button"
            onClick={onOpenExtension}
            className="hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Extension
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#e5e5e0] dark:border-[#262a30] text-[#57534e] dark:text-[#9ca3af] hover:bg-[#f6f6f4] dark:hover:bg-[#17191c] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main split hero */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 md:px-10 py-10 md:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-balance text-[#141413] dark:text-white">
              YouTube, before Shorts took over.
            </h1>

            <p className="mt-5 text-[16px] leading-relaxed text-[#57534e] dark:text-[#a1a1aa] max-w-[46ch]">
              Sign in with your Google account to browse your subscriptions, search YouTube,
              watch full-length videos, like, comment, and save to playlists—with every Short
              filtered out by duration and hashtag.
            </p>

            <div className="mt-8 flex flex-col items-start gap-3">
              <button
                type="button"
                className="gsi-material-button"
                onClick={onSignIn}
                disabled={isSigningIn}
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Connecting to YouTube…' : 'Sign in with Google'}
                  </span>
                </div>
              </button>

              {notice && (
                <p
                  role="alert"
                  className="text-sm text-[#991b1b] dark:text-[#fca5a5] max-w-[44ch] mt-1"
                >
                  {notice}
                </p>
              )}

              <p className="text-xs text-[#78716c] dark:text-[#71717a] mt-1 leading-relaxed max-w-[44ch]">
                Connects directly to your YouTube account with your permission. Your access token
                stays in memory for this session only.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 flex">
            <div className="w-full rounded-2xl overflow-hidden bg-[#f6f6f4] dark:bg-[#17191c] aspect-[16/9] lg:aspect-auto lg:min-h-[420px] relative">
              <img
                src="/src/assets/images/longplay_hero_cinema_1797774380614.jpg"
                alt="Calm sunlit desk with a widescreen display representing distraction-free long-form viewing"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Clean hairline-divided feature row */}
        <section
          id="how-it-works"
          className="mt-16 pt-10 border-t border-[#e5e5e0] dark:border-[#262a30] grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12"
        >
          <div>
            <div className="flex items-center gap-2 text-[#141413] dark:text-white font-display font-semibold text-base">
              <SlidersHorizontal className="h-4 w-4 text-[#c81e1e]" />
              <span>Zero Shorts, configurable</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#57534e] dark:text-[#9ca3af]">
              Automatically strips Shorts from your feed, subscriptions, search, and channel pages.
              Choose your minimum duration threshold from 1 minute up to 10 minutes.
            </p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-[#141413] dark:text-white font-display font-semibold text-base">
              <Search className="h-4 w-4 text-[#c81e1e]" />
              <span>Your real YouTube account</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#57534e] dark:text-[#9ca3af]">
              Likes, dislikes, comments, subscriptions, and playlist updates write straight back to
              your YouTube account while shaping your Home feed inside LongPlay.
            </p>
          </div>

          <div id="permissions">
            <div className="flex items-center gap-2 text-[#141413] dark:text-white font-display font-semibold text-base">
              <ShieldCheck className="h-4 w-4 text-[#c81e1e]" />
              <span>Honest personalization</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#57534e] dark:text-[#9ca3af]">
              Because YouTube does not expose its private homepage algorithm, LongPlay builds your
              Home feed from your subscribed channels, liked videos, and what you watch here.
            </p>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-[1280px] mx-auto px-6 md:px-10 py-6 border-t border-[#e5e5e0] dark:border-[#262a30] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#78716c] dark:text-[#71717a]">
        <span>LongPlay · Distraction-free YouTube viewer</span>
        <span>Uses official YouTube Data API v3 with your permission</span>
      </footer>
    </div>
  );
};
