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
  beginner: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40',
  easy: 'bg-sky-500/15 text-sky-200 border-sky-400/40',
  intermediate: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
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
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--nf-line)] bg-[var(--nf-surface)] p-7 text-center shadow-[0_40px_90px_-60px_rgba(56,189,248,0.9)] backdrop-blur">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--nf-accent)]/80">
            No run yet
          </p>
          <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--nf-ink)]">
            Nothing on the setlist
          </h2>
          <p className="text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            Pick your level and the music you like on the home stage to build a five-track
            learning run.
          </p>
          <button
            type="button"
            onClick={onEditPreferences}
            className="nf-btn"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Build my run</span>
          </button>
        </div>
      </div>
    );
  }

  const catalogMap = new Map(catalog.map((s) => [s.id, s]));

  return (
    <div className="flex-1 overflow-y-auto py-5">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--nf-accent)]/80">
              Your run · {cachedPlaylist.playlist.length} tracks
            </p>
            <h1 className="nf-title mt-2 text-[var(--nf-ink)]">
              Easiest first, <em className="italic text-[var(--nf-accent)]">hardest last</em>
            </h1>
            <p className="mt-1.5 text-xs text-[var(--nf-ink-muted)] sm:text-sm">
              Tuned for{' '}
              <span className="font-medium capitalize text-[var(--nf-accent)]">{cachedPlaylist.level}</span>{' '}
              practice · pick a track to drop into the falling-notes stage.
            </p>
          </div>

          <button
            type="button"
            onClick={onEditPreferences}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-[var(--nf-line-strong)] bg-[var(--nf-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--nf-ink)] backdrop-blur transition-colors hover:border-[var(--nf-accent)] hover:bg-[var(--nf-surface-2)] sm:self-auto sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>New run</span>
          </button>
        </header>

        {cachedPlaylist.fallback && cachedPlaylist.notice && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-100 sm:text-sm"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>{cachedPlaylist.notice}</span>
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-red-800/80 bg-red-950/50 px-4 py-2.5 text-xs text-red-200 sm:text-sm"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{loadError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {cachedPlaylist.playlist.map((item, idx) => {
            const meta = catalogMap.get(item.songId);
            const difficulty = meta?.difficulty ?? 'beginner';
            const badgeStyle =
              DIFFICULTY_STYLES[difficulty] ??
              'bg-[var(--nf-surface-2)] text-[var(--nf-ink-muted)] border-[var(--nf-line-strong)]';
            const isLoading = loadingSongId === item.songId;

            return (
              <button
                key={item.songId}
                type="button"
                disabled={Boolean(loadingSongId)}
                onClick={() => onSelectSong(item, idx)}
                className={`group relative overflow-hidden rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface)] p-5 text-left transition-colors hover:border-[var(--nf-line-strong)] hover:bg-[var(--nf-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nf-accent)] disabled:opacity-70 ${
                  idx === 0 ? 'md:col-span-2' : ''
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -top-4 font-display text-[5rem] font-bold leading-none text-[var(--nf-ink)]/[0.04] transition-colors group-hover:text-[var(--nf-accent)]/10"
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>

                <div className="flex flex-col gap-4">
                  <div className="relative space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--nf-ink-muted)]">
                          Track {String(idx + 1).padStart(2, '0')}
                          {meta ? ` · ${meta.mood} · ${formatTime(meta.durationSec, false)}` : ''}
                        </p>
                        <h2 className="mt-1 truncate font-display text-lg font-semibold text-[var(--nf-ink)] transition-colors group-hover:text-[var(--nf-accent)]">
                          {meta?.title ?? item.songId}
                        </h2>
                        <p className="text-xs text-[var(--nf-ink-muted)]">
                          {meta?.composer ?? 'Public Domain'}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize tracking-wide ${badgeStyle}`}
                      >
                        {difficulty}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-[var(--nf-ink-muted)]">{item.reason}</p>
                  </div>

                  <div className="relative flex items-center justify-between border-t border-[var(--nf-line)] pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--nf-ink-muted)]">
                      <Gauge className="h-3.5 w-3.5 text-[var(--nf-accent)]" />
                      <span>Start at {item.startSpeed.toFixed(2)}x</span>
                    </span>

                    <span className="inline-flex items-center gap-2 font-semibold text-[var(--nf-accent)] transition-colors group-hover:text-[var(--nf-accent)]">
                      {isLoading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Loading…</span>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--nf-accent)] bg-[var(--nf-accent-soft)] transition-transform group-hover:scale-105">
                            <Play className="h-3 w-3 fill-current" />
                          </span>
                          <span>Practice</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
