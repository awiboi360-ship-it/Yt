import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, Puzzle, X } from 'lucide-react';
import { buildZipBlob, triggerDownload, ZipEntry } from '../utils/zip';

// Single source of truth: bundle the actual /extension source files verbatim
import manifestRaw from '../../extension/manifest.json?raw';
import backgroundRaw from '../../extension/background.js?raw';
import stylesRaw from '../../extension/styles.css?raw';
import contentRaw from '../../extension/content.js?raw';
import popupHtmlRaw from '../../extension/popup.html?raw';
import popupCssRaw from '../../extension/popup.css?raw';
import popupJsRaw from '../../extension/popup.js?raw';

interface ExtensionModalProps {
  open: boolean;
  onClose: () => void;
  defaultShortsCutoffSeconds?: number;
}

const README_CONTENT = `# LongPlay — YouTube Without Shorts (Manifest V3 Extension)

Removes Shorts shelves, sidebar links, channel Shorts tabs, and short videos directly on youtube.com—while keeping your real algorithmic Home feed, Watch Later, and Watch History intact.

## Install in Chrome, Edge, Brave, or Arc
1. Unzip this folder somewhere permanent (e.g. Documents/longplay-extension).
2. Open chrome://extensions (or edge://extensions / brave://extensions).
3. Turn on "Developer mode" in the top-right corner.
4. Click "Load unpacked" and select the unzipped folder containing manifest.json.
5. Refresh youtube.com and click the LongPlay icon in your toolbar to customize rules.
`;

export const ExtensionModal: React.FC<ExtensionModalProps> = ({
  open,
  onClose,
  defaultShortsCutoffSeconds = 180,
}) => {
  const defaultOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://youtube.com';
  const [longPlayUrl, setLongPlayUrl] = useState(defaultOrigin);
  const [downloaded, setDownloaded] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [activeFile, setActiveFile] = useState('manifest.json');
  const [copiedFile, setCopiedFile] = useState(false);

  const sanitizedUrl = useMemo(() => {
    const trimmed = longPlayUrl.trim().replace(/\/+$/, '');
    return /^https?:\/\//i.test(trimmed) ? trimmed : '';
  }, [longPlayUrl]);

  const files: ZipEntry[] = useMemo(() => {
    const injectConfig = (raw: string) =>
      raw
        .replaceAll('__LONGPLAY_ORIGIN__', sanitizedUrl)
        .replace(
          /cutoffSeconds:\s*180/,
          `cutoffSeconds: ${defaultShortsCutoffSeconds}`
        );

    return [
      { path: 'longplay-extension/manifest.json', content: manifestRaw },
      { path: 'longplay-extension/background.js', content: injectConfig(backgroundRaw) },
      { path: 'longplay-extension/styles.css', content: stylesRaw },
      { path: 'longplay-extension/content.js', content: injectConfig(contentRaw) },
      { path: 'longplay-extension/popup.html', content: popupHtmlRaw },
      { path: 'longplay-extension/popup.css', content: popupCssRaw },
      { path: 'longplay-extension/popup.js', content: injectConfig(popupJsRaw) },
      { path: 'longplay-extension/README.md', content: README_CONTENT },
    ];
  }, [sanitizedUrl, defaultShortsCutoffSeconds]);

  if (!open) return null;

  const activeEntry =
    files.find((f) => f.path.endsWith(`/${activeFile}`)) || files[0];

  const handleDownload = () => {
    const blob = buildZipBlob(files);
    triggerDownload(blob, 'longplay-extension-mv3.zip');
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  const handleCopyActive = async () => {
    try {
      await navigator.clipboard.writeText(activeEntry.content);
      setCopiedFile(true);
      setTimeout(() => setCopiedFile(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl max-h-[88vh] rounded-2xl bg-white dark:bg-[#131518] border border-[#e5e5e0] dark:border-[#262a30] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e5e5e0] dark:border-[#262a30] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Puzzle className="h-5 w-5 text-[#c81e1e] shrink-0" />
            <div className="min-w-0">
              <h2
                id="ext-modal-title"
                className="font-display text-base font-bold text-[#141413] dark:text-white truncate"
              >
                Manifest V3 Companion Extension
              </h2>
              <p className="text-xs text-[#78716c] dark:text-[#9ca3af] truncate">
                Strips Shorts on real youtube.com &amp; links straight to LongPlay
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close extension dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#78716c] hover:bg-[#f6f6f4] dark:hover:bg-[#1e2126] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto calm-scroll p-6 space-y-6">
          {/* Hybrid benefit summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-[#f6f6f4] dark:bg-[#17191c]">
              <p className="font-display font-semibold text-[#141413] dark:text-white">
                On youtube.com (Manifest V3)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#57534e] dark:text-[#a1a1aa]">
                Keeps your real algorithmic Home feed, Watch Later, and Watch History—while hiding
                Shorts shelves, sidebar links, channel tabs, short videos, and redirecting{' '}
                <code className="font-mono text-[11px]">/shorts/</code> URLs.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#f6f6f4] dark:bg-[#17191c]">
              <p className="font-display font-semibold text-[#141413] dark:text-white">
                In LongPlay (YouTube API)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#57534e] dark:text-[#a1a1aa]">
                Adds a calm &ldquo;Open in LongPlay&rdquo; button on every YouTube watch page for
                distraction-free playback, synced likes/dislikes, subscriptions, comments, and
                playlists.
              </p>
            </div>
          </div>

          {/* Pre-configure URL + download */}
          <div className="space-y-3 pt-1">
            <div>
              <label
                htmlFor="ext-longplay-url"
                className="block text-xs font-semibold text-[#57534e] dark:text-[#a1a1aa] mb-1.5"
              >
                Your LongPlay app URL (pre-baked into the extension)
              </label>
              <input
                id="ext-longplay-url"
                type="url"
                value={longPlayUrl}
                onChange={(e) => setLongPlayUrl(e.target.value)}
                placeholder="https://your-longplay-url.run.app"
                className="w-full h-10 px-3.5 rounded-xl bg-[#f6f6f4] dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] text-sm text-[#141413] dark:text-white focus:outline-none focus:border-[#141413] dark:focus:border-[#6b7280]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#c81e1e] hover:bg-[#a81818] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {downloaded ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                <span>{downloaded ? 'Downloaded zip' : 'Download extension (.zip)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#e5e5e0] dark:border-[#262a30] text-sm font-medium text-[#141413] dark:text-white hover:bg-[#f6f6f4] dark:hover:bg-[#1e2126] transition-colors cursor-pointer"
              >
                <Code2 className="h-4 w-4 text-[#78716c]" />
                <span>{showCode ? 'Hide source files' : 'Inspect source files'}</span>
              </button>
            </div>
          </div>

          {/* Install steps */}
          <div className="pt-5 border-t border-[#e5e5e0] dark:border-[#262a30]">
            <h3 className="font-display text-sm font-semibold text-[#141413] dark:text-white">
              Install in 30 seconds
            </h3>
            <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#57534e] dark:text-[#a1a1aa] list-decimal list-inside">
              <li>Download and unzip <code className="font-mono text-[11px]">longplay-extension-mv3.zip</code> into a permanent folder.</li>
              <li>
                Open <code className="font-mono text-[11px]">chrome://extensions</code> (works identically in Edge, Brave, and Arc).
              </li>
              <li>Enable <strong className="text-[#141413] dark:text-white font-semibold">Developer mode</strong> in the top-right corner.</li>
              <li>
                Click <strong className="text-[#141413] dark:text-white font-semibold">Load unpacked</strong> and choose the <code className="font-mono text-[11px]">longplay-extension</code> folder, then refresh YouTube.
              </li>
            </ol>
            <p className="mt-3 text-[11px] text-[#78716c] dark:text-[#71717a]">
              Least-privilege permissions only: <code className="font-mono">storage</code> and{' '}
              <code className="font-mono">youtube.com</code>. No cookies read, no external trackers,
              and no login credentials stored.
            </p>
          </div>

          {/* Source file inspector */}
          {showCode && (
            <div className="pt-5 border-t border-[#e5e5e0] dark:border-[#262a30] space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 calm-scroll">
                {files.map((file) => {
                  const name = file.path.split('/').pop() || file.path;
                  const active = activeFile === name;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => {
                        setActiveFile(name);
                        setCopiedFile(false);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#141413] dark:bg-white text-white dark:text-[#141413]'
                          : 'bg-[#f6f6f4] dark:bg-[#17191c] text-[#57534e] dark:text-[#a1a1aa] hover:text-[#141413] dark:hover:text-white'
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>

              <div className="relative rounded-xl border border-[#e5e5e0] dark:border-[#262a30] bg-[#fafaf8] dark:bg-[#0e0f11] overflow-hidden">
                <button
                  type="button"
                  onClick={() => void handleCopyActive()}
                  className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] text-[11px] font-medium text-[#141413] dark:text-white hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] cursor-pointer"
                >
                  {copiedFile ? <Check className="h-3 w-3 text-[#15803d]" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedFile ? 'Copied' : 'Copy'}</span>
                </button>
                <pre className="p-4 pr-20 text-[11.5px] leading-relaxed font-mono text-[#292524] dark:text-[#d4d4d8] overflow-auto max-h-72 calm-scroll">
                  <code>{activeEntry.content}</code>
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
