/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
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

  // Music creation tab state
  const [creatorTitle, setCreatorTitle] = useState('My Piano Piece');
  const [creatorBpm, setCreatorBpm] = useState(110);
  const [creatorTotalBeats, setCreatorTotalBeats] = useState(16);
  const [creatorNotes, setCreatorNotes] = useState<ComposerNote[]>([]);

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
    <div className="min-h-dvh lg:h-dvh bg-[#070A12] text-slate-100 flex flex-col lg:overflow-hidden relative">
      {/* Ambient wash so every page shares the stage palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(60rem_38rem_at_12%_-12%,rgba(56,189,248,0.10),transparent_62%),radial-gradient(52rem_34rem_at_88%_-6%,rgba(167,139,250,0.10),transparent_62%),radial-gradient(46rem_30rem_at_50%_118%,rgba(16,185,129,0.07),transparent_66%)]"
      />
      {/* Top Bar: 3 clean zones (Brand — Nav Links — 1 Primary Action) */}
      <header className="sticky top-0 z-40 shrink-0 border-b border-white/10 bg-[#080B13]/85 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
          >
            <span className="nf-wordmark">NoteFall</span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav aria-label="Primary navigation" className="flex items-center gap-5 sm:gap-6 overflow-x-auto">
            {(
              [
                { path: '/', label: 'Home' },
                { path: '/playlist', label: 'Playlist' },
                { path: '/player', label: 'Player' },
                { path: '/create', label: 'Create' },
                { path: '/logs', label: 'Logs' },
              ] as Array<{ path: RoutePath; label: string }>
            ).map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`h-14 inline-flex items-center border-b-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-cyan-300 text-white drop-shadow-[0_0_12px_rgba(56,189,248,0.55)]'
                      : 'border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigate(cachedPlaylist ? '/playlist' : '/')}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 via-sky-500 to-violet-500 hover:brightness-110 text-white text-xs font-bold transition-all shadow-[0_10px_26px_-14px_rgba(56,189,248,0.95)] whitespace-nowrap shrink-0"
            >
              {cachedPlaylist ? 'My Playlist' : 'Build Playlist'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 min-h-0 gap-3">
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
          <>
            {/* Player Sub-header: Active song info + Prev/Next playlist navigation + Hand legend */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-slate-300 min-w-0">
                <span className="font-semibold text-white truncate">{currentSong.title}</span>
                {currentSong.composer && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-400 text-xs truncate hidden sm:inline">
                      {currentSong.composer}
                    </span>
                  </>
                )}
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-400 font-mono text-xs tabular-nums whitespace-nowrap">
                  {formatTime(currentSong.duration, false)}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-400 text-xs tabular-nums whitespace-nowrap">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-600 text-slate-200 text-xs font-medium border border-white/15 transition-colors whitespace-nowrap"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Previous</span>
                    </button>
                    <span className="text-xs font-mono text-slate-400 tabular-nums px-1">
                      {activePlaylistIndex + 1}/{cachedPlaylist.playlist.length}
                    </span>
                    <button
                      type="button"
                      disabled={
                        activePlaylistIndex >= cachedPlaylist.playlist.length - 1 ||
                        Boolean(loadingSongId)
                      }
                      onClick={() => handlePrevNextSong(1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-600 text-slate-200 text-xs font-medium border border-white/15 transition-colors whitespace-nowrap"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-4 text-xs text-slate-300 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" aria-hidden="true" />
                    <span>Left (&lt; C4)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" aria-hidden="true" />
                    <span>Right (&ge; C4)</span>
                  </span>
                </div>
              </div>
            </div>

            {songLoadError && (
              <div
                role="alert"
                className="shrink-0 text-xs text-red-200 bg-red-950/60 border border-red-800/80 rounded-lg px-3.5 py-2"
              >
                {songLoadError}
              </div>
            )}

            {/* Player Stage + Side FocusTip & Collapsible Tutor Chat */}
            <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
              <div className="flex-1 flex flex-col min-h-0 min-w-0">
                <PlayerView song={currentSong} initialSpeed={presetSpeed} />
              </div>

              <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 flex flex-col gap-3 min-h-0 lg:overflow-y-auto">
                {/* Focus Tip Panel */}
                <section
                  aria-label="Practice Focus Tip"
                  className="rounded-xl bg-white/[0.035] border border-white/10 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-amber-400 shrink-0" />
                      <h2 className="font-display text-sm font-semibold text-white">
                        Focus Tip
                      </h2>
                    </div>
                    {currentSong.difficulty && (
                      <span className="text-[11px] font-medium capitalize text-slate-400">
                        {currentSong.difficulty}
                        {currentSong.tempoBpm ? ` · ${currentSong.tempoBpm} BPM` : ''}
                      </span>
                    )}
                  </div>

                  {activePlaylistItem ? (
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {activePlaylistItem.focusTip}
                    </p>
                  ) : cachedPlaylist ? (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-400 leading-relaxed">
                        You are playing {currentSong.title}. Open a song from your playlist to see tailored practice tips.
                      </p>
                      <button
                        type="button"
                        onClick={() => void openPlaylistItem(cachedPlaylist.playlist[0], 0)}
                        className="text-xs font-medium text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
                      >
                        Start Track 1 from your playlist
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 leading-relaxed">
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
            </div>
          </>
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
