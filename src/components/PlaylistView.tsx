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
        <div className="w-full max-w-md rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface)] p-8 text-center">
          <p className="nf-eyebrow">No run yet</p>
          <h2 className="nf-subhead mt-3 text-[var(--nf-ink)]">Nothing on the setlist</h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            Pick your level and the music you like on the home stage to build a five-track
            learning run.
          </p>
          <button type="button" onClick={onEditPreferences} className="nf-btn mt-6">
            <ArrowLeft className="h-4 w-4" />
            <span>Build my run</span>
          </button>
        </div>
      </div>
    );
  }

  const catalogMap = new Map(catalog.map((s) => [s.id, s]));

  return (
    <div className="flex-1 overflow-y-auto py-6 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-4">
        <header className="flex flex-col gap-4 border-b border-[var(--nf-line)] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="nf-eyebrow">Your run · {cachedPlaylist.playlist.length} tracks</p>
            <h1 className="nf-title mt-3 text-[var(--nf-ink)]">
              Easiest first, <em className="italic text-[var(--nf-accent)]">hardest last</em>
            </h1>
            <p className="mt-2 text-sm text-[var(--nf-ink-muted)]">
              Tuned for{' '}
              <span className="font-medium capitalize text-[var(--nf-accent)]">
                {cachedPlaylist.level}
              </span>{' '}
              practice. Pick a track to drop into the falling-notes stage.
            </p>
          </div>

          <button
            type="button"
            onClick={onEditPreferences}
            className="nf-btn-quiet shrink-0 self-start sm:self-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>New run</span>
          </button>
        </header>

        {cachedPlaylist.fallback && cachedPlaylist.notice && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-100 sm:text-sm"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>{cachedPlaylist.notice}</span>
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-lg border border-red-800/80 bg-red-950/50 px-4 py-2.5 text-xs text-red-200 sm:text-sm"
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
            const isLead = idx === 0;

            const head = (
              <div className="min-w-0 pr-16">
                <p className="nf-label">
                  Track {String(idx + 1).padStart(2, '0')}
                  {meta ? ` · ${meta.mood} · ${formatTime(meta.durationSec, false)}` : ''}
                </p>
                <h2 className="mt-2 truncate font-display text-[1.35rem] leading-tight text-[var(--nf-ink)] transition-colors group-hover:text-[var(--nf-accent)]">
                  {meta?.title ?? item.songId}
                </h2>
                <p className="mt-1 truncate text-xs text-[var(--nf-ink-muted)]">
                  {meta?.composer ?? 'Public Domain'}
                </p>
              </div>
            );

            const reason = (
              <p className="mt-3 text-sm leading-relaxed text-[var(--nf-ink-muted)] md:mt-0 md:max-w-[48ch]">
                {item.reason}
              </p>
            );

            const footer = (
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--nf-line)] pt-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[var(--nf-ink-muted)]">
                  <Gauge className="h-3.5 w-3.5 text-[var(--nf-accent)]" />
                  <span>Start at {item.startSpeed.toFixed(2)}x</span>
                </span>

                <span className="inline-flex items-center gap-2 font-medium text-[var(--nf-accent)]">
                  {isLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Loading…</span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--nf-accent)] bg-[var(--nf-accent-soft)]">
                        <Play className="h-3 w-3 fill-current" />
                      </span>
                      <span>Practice</span>
                    </>
                  )}
                </span>
              </div>
            );

            return (
              <button
                key={item.songId}
                type="button"
                disabled={Boolean(loadingSongId)}
                onClick={() => onSelectSong(item, idx)}
                className={`group relative rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface)] p-4 text-left transition-colors hover:border-[var(--nf-line-strong)] hover:bg-[var(--nf-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nf-accent)] disabled:opacity-70 sm:p-5 ${
                  isLead ? 'md:col-span-2' : ''
                }`}
              >
                <span
                  className={`absolute right-4 top-4 shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize sm:right-5 sm:top-5 ${badgeStyle}`}
                >
                  {difficulty}
                </span>

                {isLead ? (
                  <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:items-start md:gap-10">
                    <div className="min-w-0">
                      {head}
                      {footer}
                    </div>
                    <div className="md:self-center">{reason}</div>
                  </div>
                ) : (
                  <div className="min-w-0">
                    {head}
                    {reason}
                    {footer}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
