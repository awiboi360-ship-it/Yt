import React, { useState } from 'react';
import { Check, ListVideo, Plus, X } from 'lucide-react';
import { PlaylistSummary, VideoItem } from '../types/youtube';

interface PlaylistsModalProps {
  open: boolean;
  video: VideoItem | null;
  playlists: PlaylistSummary[];
  onClose: () => void;
  onAddToPlaylist: (playlist: PlaylistSummary, video: VideoItem) => Promise<void>;
  onCreatePlaylist: (
    title: string,
    privacyStatus: 'private' | 'unlisted' | 'public',
    video: VideoItem
  ) => Promise<void>;
}

export const PlaylistsModal: React.FC<PlaylistsModalProps> = ({
  open,
  video,
  playlists,
  onClose,
  onAddToPlaylist,
  onCreatePlaylist,
}) => {
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [privacy, setPrivacy] = useState<'private' | 'unlisted' | 'public'>('private');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  if (!open || !video) return null;

  const handleAdd = async (playlist: PlaylistSummary) => {
    setError(null);
    setBusyId(playlist.id);
    try {
      await onAddToPlaylist(playlist, video);
      setAddedIds((prev) => new Set(prev).add(playlist.id));
    } catch (err: any) {
      setError(err?.message || 'Could not add video to playlist.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setError(null);
    setBusyId('__create__');
    try {
      await onCreatePlaylist(trimmed, privacy, video);
      setNewTitle('');
      setCreating(false);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not create playlist.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="playlist-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#17191c] border border-[#e5e5e0] dark:border-[#262a30] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e5e5e0] dark:border-[#262a30] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="playlist-modal-title"
              className="font-display text-base font-bold text-[#141413] dark:text-white"
            >
              Save to playlist
            </h2>
            <p className="text-xs text-[#78716c] dark:text-[#9ca3af] truncate mt-0.5">
              {video.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#78716c] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto calm-scroll py-2">
          {playlists.length === 0 ? (
            <p className="px-5 py-6 text-sm text-[#78716c] dark:text-[#9ca3af] text-center">
              No playlists yet on this YouTube channel. Create one below.
            </p>
          ) : (
            playlists.map((playlist) => {
              const isAdded = addedIds.has(playlist.id);
              const isWorking = busyId === playlist.id;
              return (
                <button
                  key={playlist.id}
                  type="button"
                  disabled={isWorking || isAdded}
                  onClick={() => handleAdd(playlist)}
                  className="w-full px-5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] transition-colors cursor-pointer disabled:cursor-default"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ListVideo className="h-4 w-4 text-[#78716c] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#141413] dark:text-[#f3f4f6] truncate">
                        {playlist.title}
                      </p>
                      <p className="text-xs text-[#78716c] dark:text-[#9ca3af] tabular-nums">
                        {playlist.itemCount} videos
                        {playlist.privacyStatus ? ` · ${playlist.privacyStatus}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium shrink-0 text-[#57534e] dark:text-[#d1d5db]">
                    {isAdded ? (
                      <span className="inline-flex items-center gap-1 text-[#15803d] dark:text-[#4ade80]">
                        <Check className="h-3.5 w-3.5" />
                        Saved
                      </span>
                    ) : isWorking ? (
                      'Saving…'
                    ) : (
                      'Add'
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {error && (
          <p className="px-5 py-2 text-xs text-[#991b1b] dark:text-[#fca5a5] bg-[#fef2f2] dark:bg-[#2a1717]">
            {error}
          </p>
        )}

        <div className="px-5 py-4 border-t border-[#e5e5e0] dark:border-[#262a30]">
          {!creating ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="w-full py-2.5 rounded-full text-sm font-medium text-[#141413] dark:text-white border border-[#e5e5e0] dark:border-[#262a30] hover:bg-[#f6f6f4] dark:hover:bg-[#22262c] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create new playlist</span>
            </button>
          ) : (
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#57534e] dark:text-[#a1a1aa] mb-1">
                  Playlist name
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Weekend Documentaries"
                  maxLength={120}
                  autoFocus
                  className="w-full h-10 px-3 rounded-lg bg-[#f6f6f4] dark:bg-[#111316] border border-[#e5e5e0] dark:border-[#262a30] text-sm text-[#141413] dark:text-white focus:outline-none focus:border-[#141413] dark:focus:border-[#6b7280]"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <select
                  value={privacy}
                  onChange={(e) => setPrivacy(e.target.value as 'private' | 'unlisted' | 'public')}
                  aria-label="Playlist visibility"
                  className="h-9 px-3 rounded-lg bg-[#f6f6f4] dark:bg-[#111316] border border-[#e5e5e0] dark:border-[#262a30] text-xs font-medium text-[#141413] dark:text-white focus:outline-none"
                >
                  <option value="private">Private</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public</option>
                </select>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCreating(false)}
                    className="px-3.5 py-2 text-xs font-medium text-[#57534e] dark:text-[#a1a1aa] hover:text-[#141413] dark:hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newTitle.trim() || busyId === '__create__'}
                    className="px-4 py-2 rounded-full bg-[#c81e1e] hover:bg-[#a81818] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {busyId === '__create__' ? 'Creating…' : 'Create & save'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
