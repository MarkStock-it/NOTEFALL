import React from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Loader2, Play } from 'lucide-react';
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
  beginner: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  easy: 'border-sky-300 bg-sky-50 text-sky-900',
  intermediate: 'border-amber-300 bg-amber-50 text-amber-900',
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
      <div className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-md rounded-2xl border border-[var(--nf-line)] bg-[var(--nf-surface)] p-8">
          <p className="nf-eyebrow">No playlist yet</p>
          <h2 className="nf-subhead mt-3 text-[var(--nf-ink)]">Nothing on the music stand</h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            Tell NoteFall your level and the music you like. It will build five pieces,
            easiest first.
          </p>
          <button type="button" onClick={onEditPreferences} className="nf-btn mt-6">
            <ArrowLeft className="h-4 w-4" />
            Build my playlist
          </button>
        </div>
      </div>
    );
  }

  const catalogMap = new Map(catalog.map((s) => [s.id, s]));
  const totalSeconds = cachedPlaylist.playlist.reduce((total, item) => {
    const meta = catalogMap.get(item.songId);
    return total + (meta?.durationSec ?? 0);
  }, 0);
  const moods = Array.from(
    new Set(
      cachedPlaylist.playlist
        .map((item) => catalogMap.get(item.songId)?.mood)
        .filter((mood): mood is string => Boolean(mood))
    )
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="w-full py-10 sm:py-14">
        <header className="flex flex-col gap-5 border-b border-[var(--nf-line)] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="nf-eyebrow">Your playlist</p>
            <h1 className="nf-title mt-3 text-[var(--nf-ink)]">
              Five pieces, easiest first.
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--nf-ink-muted)]">
              <span className="capitalize">{cachedPlaylist.level}</span>
              <span aria-hidden="true">·</span>
              <span>{moods.length ? moods.join(', ') : 'any mood'}</span>
              <span aria-hidden="true">·</span>
              <span className="nf-num">{cachedPlaylist.playlist.length} tracks</span>
              {totalSeconds > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="nf-num">≈ {Math.round(totalSeconds / 60)} min</span>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onEditPreferences}
            className="nf-btn-quiet shrink-0 self-start sm:self-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            New playlist
          </button>
        </header>

        {cachedPlaylist.fallback && cachedPlaylist.notice && (
          <div
            role="status"
            className="mt-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{cachedPlaylist.notice}</span>
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mt-5 flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        <ol className="mt-6">
          {cachedPlaylist.playlist.map((item, idx) => {
            const meta = catalogMap.get(item.songId);
            const difficulty = meta?.difficulty ?? 'beginner';
            const badgeStyle =
              DIFFICULTY_STYLES[difficulty] ??
              'border-[var(--nf-line-strong)] bg-[var(--nf-surface)] text-[var(--nf-ink-muted)]';
            const isLoading = loadingSongId === item.songId;

            return (
              <li key={item.songId}>
                <button
                  type="button"
                  disabled={Boolean(loadingSongId)}
                  onClick={() => onSelectSong(item, idx)}
                  className="group grid w-full grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 border-t border-[var(--nf-line)] py-6 text-left transition-colors hover:bg-[var(--nf-surface)] disabled:opacity-60 sm:grid-cols-[3.25rem_minmax(0,1fr)_9rem] sm:gap-x-6 sm:px-2"
                >
                  <span className="font-display text-3xl leading-none text-[var(--nf-ink-faint)] transition-colors group-hover:text-[var(--nf-accent)] sm:text-4xl">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-display text-2xl leading-tight text-[var(--nf-ink)] transition-colors group-hover:text-[var(--nf-accent)]">
                        {meta?.title ?? item.songId}
                      </span>
                      {idx === 0 && (
                        <span className="rounded-full bg-[var(--nf-accent)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--nf-accent-ink)]">
                          Start here
                        </span>
                      )}
                    </span>

                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--nf-ink-muted)]">
                      <span>{meta?.composer ?? 'Public domain'}</span>
                      {meta && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{meta.mood}</span>
                          <span aria-hidden="true">·</span>
                          <span className="nf-num font-mono">
                            {formatTime(meta.durationSec, false)}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="nf-num font-mono">
                        start at {item.startSpeed.toFixed(2)}×
                      </span>
                    </span>

                    <span className="mt-3 block max-w-[64ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
                      {item.reason}
                    </span>

                    <span className="mt-3 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] ${badgeStyle}`}
                      >
                        {difficulty}
                      </span>
                    </span>
                  </span>

                  <span className="col-span-2 flex items-center justify-start sm:col-span-1 sm:justify-end">
                    <span className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--nf-line-strong)] px-4 text-sm font-semibold text-[var(--nf-ink)] transition-colors group-hover:border-[var(--nf-accent)] group-hover:bg-[var(--nf-accent)] group-hover:text-[var(--nf-accent-ink)]">
                      {isLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Loading…
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" fill="currentColor" />
                          Practice
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="border-t border-[var(--nf-line)] pt-5">
          <p className="text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            Start with track 1. When a bar feels easy at{' '}
            <span className="nf-num font-mono text-[var(--nf-ink)]">0.75×</span>, use the loop
            controls on the player and raise the speed one step.
          </p>
        </div>
      </div>
    </div>
  );
};
