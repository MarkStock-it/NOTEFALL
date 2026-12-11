/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { pianoSynth } from './audio/pianoSynth';
import { NavMelodyCursor } from './audio/navMelody';
import { SAMPLE_SONG } from './data/sampleSong';
import {
  CachedPlaylist,
  CatalogSongMeta,
  PlaylistItem,
  SkillLevel,
  SongData,
} from './types/note';
import {
  fetchCatalog,
  fetchSongById,
  generatePlaylist,
} from './services/api';
import { PlayerView } from './components/PlayerView';
import { TasteHomeScreen } from './components/TasteHomeScreen';
import { PlaylistView } from './components/PlaylistView';
import { TutorChatPanel } from './components/TutorChatPanel';
import { LogsPage } from './components/LogsPage';
import { ComposerNote, SongCreator } from './components/SongCreator';
import { formatTime } from './utils/music';

type RoutePath = '/' | '/playlist' | '/player' | '/create' | '/logs';

const NAV_NOTES: Array<{ path: RoutePath; label: string }> = [
  { path: '/', label: 'Home' },
  { path: '/playlist', label: 'Playlist' },
  { path: '/player', label: 'Player' },
  { path: '/create', label: 'Create' },
  { path: '/logs', label: 'Logs' },
];

const PLAYLIST_STORAGE_KEY = 'notefall_last_playlist_v1';

const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

function normalizePath(pathname: string): RoutePath {
  const stripped =
    BASE_PATH && pathname.startsWith(BASE_PATH)
      ? pathname.slice(BASE_PATH.length) || '/'
      : pathname;
  if (stripped === '/playlist') return '/playlist';
  if (stripped === '/player') return '/player';
  if (stripped === '/create') return '/create';
  if (stripped === '/logs') return '/logs';
  return '/';
}

function readCachedPlaylist(): CachedPlaylist | null {
  try {
    const raw = window.localStorage.getItem(PLAYLIST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPlaylist;
    if (!parsed || !Array.isArray(parsed.playlist) || parsed.playlist.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const [route, setRoute] = useState<RoutePath>(() =>
    normalizePath(window.location.pathname)
  );

  // Catalog state
  const [catalog, setCatalog] = useState<CatalogSongMeta[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Playlist state (cached in localStorage)
  const [cachedPlaylist, setCachedPlaylist] = useState<CachedPlaylist | null>(() =>
    readCachedPlaylist()
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  // Player state
  const [currentSong, setCurrentSong] = useState<SongData>(SAMPLE_SONG);
  const [presetSpeed, setPresetSpeed] = useState<number>(1.0);
  const [activePlaylistIndex, setActivePlaylistIndex] = useState<number | null>(null);
  const [loadingSongId, setLoadingSongId] = useState<string | null>(null);
  const [songLoadError, setSongLoadError] = useState<string | null>(null);
  // Below xl the practice cards live in a sheet over the stage.
  const [playerPanelOpen, setPlayerPanelOpen] = useState(false);

  // Music creation tab state
  const [creatorTitle, setCreatorTitle] = useState('My Piano Piece');
  const [creatorBpm, setCreatorBpm] = useState(110);
  const [creatorTotalBeats, setCreatorTotalBeats] = useState(16);
  const [creatorNotes, setCreatorNotes] = useState<ComposerNote[]>([]);

  // The nav is a keyboard: each press plays the next note of the tune.
  const navCursorRef = useRef<NavMelodyCursor | null>(null);
  const navHeldRef = useRef<number | null>(null);
  const navReleaseRef = useRef<number | null>(null);
  const navPressRef = useRef<number | null>(null);
  const [pressedKey, setPressedKey] = useState<RoutePath | null>(null);

  const playNavKey = useCallback((path: RoutePath) => {
    if (!navCursorRef.current) navCursorRef.current = new NavMelodyCursor();
    const midi = navCursorRef.current.next();

    setPressedKey(path);
    if (navPressRef.current !== null) window.clearTimeout(navPressRef.current);
    navPressRef.current = window.setTimeout(() => {
      setPressedKey(null);
      navPressRef.current = null;
    }, 170);

    if (midi === null) return;

    void (async () => {
      try {
        await pianoSynth.ensureStarted();
      } catch {
        return;
      }
      if (navHeldRef.current !== null) {
        pianoSynth.noteOff(navHeldRef.current);
        navHeldRef.current = null;
      }
      if (navReleaseRef.current !== null) {
        window.clearTimeout(navReleaseRef.current);
        navReleaseRef.current = null;
      }
      pianoSynth.noteOn(midi, 0.85);
      navHeldRef.current = midi;
      navReleaseRef.current = window.setTimeout(() => {
        if (navHeldRef.current !== null) {
          pianoSynth.noteOff(navHeldRef.current);
          navHeldRef.current = null;
        }
        navReleaseRef.current = null;
      }, 900);
    })();
  }, []);

  useEffect(() => {
    return () => {
      if (navPressRef.current !== null) window.clearTimeout(navPressRef.current);
      if (navReleaseRef.current !== null) window.clearTimeout(navReleaseRef.current);
      if (navHeldRef.current !== null) pianoSynth.noteOff(navHeldRef.current);
    };
  }, []);

  const navigate = useCallback((nextPath: RoutePath) => {
    const fullPath = `${BASE_PATH}${nextPath === '/' ? '/' : nextPath}`;
    if (window.location.pathname !== fullPath) {
      window.history.pushState({}, '', fullPath);
    }
    setRoute(nextPath);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Fetch catalog metadata once on mount
  useEffect(() => {
    let cancelled = false;
    setCatalogLoading(true);
    fetchCatalog()
      .then((songs) => {
        if (!cancelled) {
          setCatalog(songs);
          setCatalogError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCatalogError(
            err instanceof Error ? err.message : 'Unable to load song catalog.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleGeneratePlaylist = async (params: {
    level: SkillLevel;
    likedSongIds: string[];
    likedMoods: string[];
  }) => {
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const next = await generatePlaylist(params);
      setCachedPlaylist(next);
      try {
        window.localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      navigate('/playlist');
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : 'Could not create playlist right now.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const openPlaylistItem = async (item: PlaylistItem, index: number) => {
    setLoadingSongId(item.songId);
    setSongLoadError(null);
    try {
      const song = await fetchSongById(item.songId);
      setCurrentSong(song);
      setPresetSpeed(item.startSpeed);
      setActivePlaylistIndex(index);
      navigate('/player');
    } catch (err) {
      setSongLoadError(
        err instanceof Error ? err.message : 'Could not load that song.'
      );
    } finally {
      setLoadingSongId(null);
    }
  };

  const handlePrevNextSong = (delta: -1 | 1) => {
    if (!cachedPlaylist || activePlaylistIndex === null) return;
    const nextIdx = activePlaylistIndex + delta;
    if (nextIdx < 0 || nextIdx >= cachedPlaylist.playlist.length) return;
    const nextItem = cachedPlaylist.playlist[nextIdx];
    void openPlaylistItem(nextItem, nextIdx);
  };

  const handleSendCreatedSongToPlayer = (song: SongData) => {
    setCurrentSong(song);
    setPresetSpeed(1.0);
    setActivePlaylistIndex(null);
    navigate('/player');
  };

  const activePlaylistItem =
    cachedPlaylist &&
    activePlaylistIndex !== null &&
    cachedPlaylist.playlist[activePlaylistIndex]
      ? cachedPlaylist.playlist[activePlaylistIndex]
      : null;

  const isCatalogSong = Boolean(
    currentSong.id && catalog.some((c) => c.id === currentSong.id)
  );

  return (
    <div className="min-h-dvh lg:h-dvh bg-[var(--nf-bg)] text-[var(--nf-ink)] flex flex-col lg:overflow-hidden relative">
      {/* Masthead: the wordmark is home; the rest are plain words */}
      <header className="sticky top-0 z-40 shrink-0 border-b border-[var(--nf-line)] bg-[var(--nf-bg)]">
        <div className="flex h-16 w-full items-center justify-between gap-5 px-6 sm:px-10 lg:px-14">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[var(--nf-ink)] transition-opacity hover:opacity-75"
          >
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
              <rect
                x="0.7"
                y="4.7"
                width="20.6"
                height="13.6"
                rx="2"
                fill="var(--nf-surface)"
                stroke="var(--nf-ink)"
                strokeWidth="1.4"
              />
              <rect x="4.6" y="4.7" width="3.1" height="8.4" fill="var(--nf-ink)" />
              <rect x="10.1" y="4.7" width="3.1" height="8.4" fill="var(--nf-ink)" />
              <rect x="15.6" y="4.7" width="3.1" height="8.4" fill="var(--nf-ink)" />
            </svg>
            <span className="font-display text-[1.55rem] leading-none tracking-tight">
              NoteFall
            </span>
          </button>

          <nav aria-label="Primary navigation" className="flex items-center gap-4 sm:gap-6">
            {NAV_NOTES.filter((item) => item.path !== '/').map((item) => {
              const active = route === item.path;
              const responsive =
                item.path === '/logs'
                  ? 'nf-wide'
                  : item.path === '/create'
                    ? 'nf-compact'
                    : '';
              return (
                <button
                  key={item.path}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    playNavKey(item.path);
                    navigate(item.path);
                  }}
                  className={`nf-header-link ${responsive} ${
                    pressedKey === item.path ? 'opacity-60' : ''
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={
          route === '/player'
            ? 'flex min-h-0 w-full flex-1 flex-col'
            : route === '/'
              ? 'flex min-h-0 w-full flex-1 flex-col'
              : 'flex min-h-0 w-full flex-1 flex-col px-6 pb-4 pt-2 sm:px-10 sm:pt-4 lg:px-14'
        }
      >
        {route === '/' && (
          <TasteHomeScreen
            catalog={catalog}
            catalogLoading={catalogLoading}
            catalogError={catalogError}
            cachedPlaylist={cachedPlaylist}
            isGenerating={isGenerating}
            generateError={generateError}
            onGeneratePlaylist={(params) => void handleGeneratePlaylist(params)}
            onOpenSavedPlaylist={() => navigate('/playlist')}
          />
        )}

        {route === '/playlist' && (
          <PlaylistView
            cachedPlaylist={cachedPlaylist}
            catalog={catalog}
            loadingSongId={loadingSongId}
            loadError={songLoadError}
            onSelectSong={(item, idx) => void openPlaylistItem(item, idx)}
            onEditPreferences={() => navigate('/')}
          />
        )}

        {route === '/player' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <PlayerView song={currentSong} initialSpeed={presetSpeed}>
              {/* Song bar floats over the stage, like a film's title card */}
              <div className="pointer-events-none absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-[var(--nf-stage)] via-[var(--nf-stage)]/75 to-transparent px-3 pb-10 pt-2.5 sm:px-4">
                <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--nf-stage-line)] bg-[var(--nf-stage-2)]/95 px-3 py-2">
              <div className="flex items-center gap-2.5 text-sm text-[var(--nf-ink-muted)] min-w-0">
                <span className="font-semibold text-[var(--nf-ink)] truncate">{currentSong.title}</span>
                {currentSong.composer && (
                  <>
                    <span className="text-[var(--nf-ink-muted)]" aria-hidden="true">·</span>
                    <span className="text-[var(--nf-ink-muted)] text-xs truncate hidden sm:inline">
                      {currentSong.composer}
                    </span>
                  </>
                )}
                <span className="text-[var(--nf-ink-muted)]" aria-hidden="true">·</span>
                <span className="text-[var(--nf-ink-muted)] font-mono text-xs tabular-nums whitespace-nowrap">
                  {formatTime(currentSong.duration, false)}
                </span>
                <span className="text-[var(--nf-ink-muted)]" aria-hidden="true">·</span>
                <span className="text-[var(--nf-ink-muted)] text-xs tabular-nums whitespace-nowrap">
                  {currentSong.notes.length} notes
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 shrink-0">
                {cachedPlaylist && activePlaylistIndex !== null && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={activePlaylistIndex <= 0 || Boolean(loadingSongId)}
                      onClick={() => handlePrevNextSong(-1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] disabled:bg-[var(--nf-bg-deep)] disabled:text-[var(--nf-ink-muted)] text-[var(--nf-ink)] text-xs font-medium border border-[var(--nf-line-strong)] transition-colors whitespace-nowrap"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Previous</span>
                    </button>
                    <span className="text-xs font-mono text-[var(--nf-ink-muted)] tabular-nums px-1">
                      {activePlaylistIndex + 1}/{cachedPlaylist.playlist.length}
                    </span>
                    <button
                      type="button"
                      disabled={
                        activePlaylistIndex >= cachedPlaylist.playlist.length - 1 ||
                        Boolean(loadingSongId)
                      }
                      onClick={() => handlePrevNextSong(1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] disabled:bg-[var(--nf-bg-deep)] disabled:text-[var(--nf-ink-muted)] text-[var(--nf-ink)] text-xs font-medium border border-[var(--nf-line-strong)] transition-colors whitespace-nowrap"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-4 text-xs text-[var(--nf-ink-muted)] whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--nf-left)] inline-block" aria-hidden="true" />
                    <span>Left (&lt; C4)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--nf-right)] inline-block" aria-hidden="true" />
                    <span>Right (&ge; C4)</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setPlayerPanelOpen((v) => !v)}
                  aria-pressed={playerPanelOpen}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--nf-stage-line)] px-2 text-[11px] font-medium text-[var(--nf-ink-muted)] transition-colors hover:text-[var(--nf-ink)] xl:hidden"
                >
                  <Lightbulb className="h-3 w-3" />
                  <span>Tips &amp; tutor</span>
                </button>
              </div>
            </div>
              </div>

              {songLoadError && (
                <div
                  role="alert"
                  className="pointer-events-auto absolute left-1/2 top-24 z-40 -translate-x-1/2 rounded-lg border border-red-400/40 bg-red-950/95 px-3.5 py-2 text-xs text-red-100"
                >
                  {songLoadError}
                </div>
              )}

              {/* Practice cards float over the keys; below xl they open as a sheet */}
              <aside
                className={`${
                  playerPanelOpen ? 'flex' : 'hidden'
                } pointer-events-auto absolute inset-x-3 bottom-3 z-30 max-h-[52%] flex-col gap-2 overflow-y-auto xl:inset-x-auto xl:bottom-3 xl:right-3 xl:top-16 xl:max-h-none xl:flex xl:w-[330px]`}
              >
                {/* Focus Tip Panel */}
                <section
                  aria-label="Practice Focus Tip"
                  className="space-y-2 rounded-xl border border-[var(--nf-stage-line)] bg-[var(--nf-stage-2)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-[var(--nf-accent)] shrink-0" />
                      <h2 className="font-display text-sm font-semibold text-[var(--nf-ink)]">
                        Focus Tip
                      </h2>
                    </div>
                    {currentSong.difficulty && (
                      <span className="text-[11px] font-medium capitalize text-[var(--nf-ink-muted)]">
                        {currentSong.difficulty}
                        {currentSong.tempoBpm ? ` · ${currentSong.tempoBpm} BPM` : ''}
                      </span>
                    )}
                  </div>

                  {activePlaylistItem ? (
                    <p className="text-xs sm:text-sm text-[var(--nf-ink-muted)] leading-relaxed">
                      {activePlaylistItem.focusTip}
                    </p>
                  ) : cachedPlaylist ? (
                    <div className="space-y-2">
                      <p className="text-xs text-[var(--nf-ink-muted)] leading-relaxed">
                        You are playing {currentSong.title}. Open a song from your playlist to see tailored practice tips.
                      </p>
                      <button
                        type="button"
                        onClick={() => void openPlaylistItem(cachedPlaylist.playlist[0], 0)}
                        className="text-xs font-medium text-[var(--nf-accent)] hover:text-[var(--nf-accent)] underline underline-offset-2"
                      >
                        Start Track 1 from your playlist
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--nf-ink-muted)] leading-relaxed">
                      Slow the tempo down to 0.50x–0.75x and loop one phrase at a time until both hands feel steady.
                    </p>
                  )}
                </section>

                {/* Collapsible Tutor Chat Panel */}
                <TutorChatPanel
                  songId={currentSong.id}
                  songTitle={currentSong.title}
                  isCatalogSong={isCatalogSong}
                />
              </aside>
            </PlayerView>
          </div>
        )}

        {route === '/create' && (
          <SongCreator
            title={creatorTitle}
            bpm={creatorBpm}
            totalBeats={creatorTotalBeats}
            notes={creatorNotes}
            onTitleChange={setCreatorTitle}
            onBpmChange={setCreatorBpm}
            onTotalBeatsChange={setCreatorTotalBeats}
            onNotesChange={setCreatorNotes}
            onSendToPlayer={handleSendCreatedSongToPlayer}
          />
        )}

        {route === '/logs' && <LogsPage />}
      </main>
    </div>
  );
}
