import React from 'react';
import { AlertCircle, ArrowLeft, Gauge, Loader2, Play } from 'lucide-react';
import { CachedPlaylist, CatalogSongMeta, PlaylistItem } from '../types/note';
import { formatTime } from '../utils/music';

interface PlaylistViewProps {
  cachedPlaylist: CachedPlaylist | null;
  catalog: CatalogSongMeta[];
  loadingSongId: string | null;
  loadError: string | null;
  onSelectSong: (item: PlaylistItem, index: number) => void;
  onEditPreferences: () => void;
}

const DIFFICULTY_STYLES: Record<string, string> = {
  beginner: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  easy: 'bg-blue-500/15 text-blue-300 border-blue-500/40',
  intermediate: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
};

export const PlaylistView: React.FC<PlaylistViewProps> = ({
  cachedPlaylist,
  catalog,
  loadingSongId,
  loadError,
  onSelectSong,
  onEditPreferences,
}) => {
  if (!cachedPlaylist || cachedPlaylist.playlist.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl bg-[#111520] border border-slate-800 p-6 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-white">No playlist yet</h2>
          <p className="text-sm text-slate-400">
            Pick your skill level and musical tastes on the home screen to build a personalized 5-song playlist.
          </p>
          <button
            type="button"
            onClick={onEditPreferences}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Choose tastes</span>
          </button>
        </div>
      </div>
    );
  }

  const catalogMap = new Map(catalog.map((s) => [s.id, s]));

  return (
    <div className="flex-1 overflow-y-auto py-4 sm:py-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Your Practice Playlist
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Ordered from easiest to hardest for{' '}
              <span className="text-slate-200 font-medium capitalize">{cachedPlaylist.level}</span>{' '}
              practice. Click any piece to open the falling-notes player.
            </p>
          </div>

          <button
            type="button"
            onClick={onEditPreferences}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-medium border border-slate-700 transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>New playlist</span>
          </button>
        </div>

        {/* Fallback notice */}
        {cachedPlaylist.fallback && cachedPlaylist.notice && (
          <div
            role="status"
            className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-amber-950/40 border border-amber-700/60 text-amber-200 text-xs sm:text-sm"
          >
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{cachedPlaylist.notice}</span>
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-red-950/60 border border-red-800/80 text-red-200 text-xs sm:text-sm"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Playlist Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cachedPlaylist.playlist.map((item, idx) => {
            const meta = catalogMap.get(item.songId);
            const difficulty = meta?.difficulty ?? 'beginner';
            const badgeStyle =
              DIFFICULTY_STYLES[difficulty] ??
              'bg-slate-800 text-slate-300 border-slate-700';
            const isLoading = loadingSongId === item.songId;

            return (
              <button
                key={item.songId}
                type="button"
                disabled={Boolean(loadingSongId)}
                onClick={() => onSelectSong(item, idx)}
                className="group text-left rounded-xl bg-[#111520] hover:bg-[#151A28] border border-slate-800/90 hover:border-blue-500/70 p-5 transition-colors flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-slate-400 tabular-nums">
                        Track 0{idx + 1}
                        {meta ? ` · ${meta.mood} · ${formatTime(meta.durationSec, false)}` : ''}
                      </div>
                      <h2 className="font-display text-lg font-semibold text-white mt-0.5 truncate group-hover:text-blue-200 transition-colors">
                        {meta?.title ?? item.songId}
                      </h2>
                      <p className="text-xs text-slate-400">{meta?.composer ?? 'Public Domain'}</p>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize border shrink-0 ${badgeStyle}`}
                    >
                      {difficulty}
                    </span>
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed">{item.reason}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-300 font-mono tabular-nums">
                    <Gauge className="w-3.5 h-3.5 text-blue-400" />
                    <span>Start at {item.startSpeed.toFixed(2)}x</span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 text-blue-400 group-hover:text-blue-300 font-semibold">
                    {isLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Loading...</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Practice</span>
                      </>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
