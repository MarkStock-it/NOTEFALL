import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  CloudRain,
  Loader2,
  Moon,
  Play,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CachedPlaylist, CatalogSongMeta, SkillLevel } from '../types/note';
import { formatTime } from '../utils/music';
import { PianoStage } from './PianoStage';

interface TasteHomeScreenProps {
  catalog: CatalogSongMeta[];
  catalogLoading: boolean;
  catalogError: string | null;
  cachedPlaylist: CachedPlaylist | null;
  isGenerating: boolean;
  generateError: string | null;
  onGeneratePlaylist: (params: {
    level: SkillLevel;
    likedSongIds: string[];
    likedMoods: string[];
  }) => void;
  onOpenSavedPlaylist: () => void;
}

const SKILL_LEVELS: Array<{
  value: SkillLevel;
  label: string;
  summary: string;
}> = [
  {
    value: 'beginner',
    label: 'First steps',
    summary: 'New to piano, or still learning to read notes. One hand at a time.',
  },
  {
    value: 'some experience',
    label: 'Some experience',
    summary: 'A few chords and simple melodies by ear. Hands take turns.',
  },
  {
    value: 'intermediate',
    label: 'Both hands',
    summary: 'Comfortable playing hands together at tempo.',
  },
];

const MOOD_OPTIONS = [
  { value: 'calm', label: 'Calm', Icon: Moon },
  { value: 'happy', label: 'Happy', Icon: Sun },
  { value: 'sad', label: 'Sad', Icon: CloudRain },
  { value: 'dramatic', label: 'Dramatic', Icon: Zap },
];

const RUN_SLOTS = 5;

export const TasteHomeScreen: React.FC<TasteHomeScreenProps> = ({
  catalog,
  catalogLoading,
  catalogError,
  cachedPlaylist,
  isGenerating,
  generateError,
  onGeneratePlaylist,
  onOpenSavedPlaylist,
}) => {
  const [level, setLevel] = useState<SkillLevel>(cachedPlaylist?.level ?? 'beginner');
  const [likedMoods, setLikedMoods] = useState<string[]>(cachedPlaylist?.likedMoods ?? ['calm']);
  const [likedSongIds, setLikedSongIds] = useState<string[]>(
    cachedPlaylist?.likedSongIds ?? []
  );
  const [catalogOpen, setCatalogOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  const toggleMood = (mood: string) => {
    setLikedMoods((prev) =>
      prev.includes(mood) ? prev.filter((m) => m !== mood) : [...prev, mood]
    );
  };

  const toggleSong = (id: string) => {
    setLikedSongIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGeneratePlaylist({ level, likedSongIds, likedMoods });
  };

  const scrollToSetup = () => {
    document.getElementById('build')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const levelMeta = SKILL_LEVELS.find((option) => option.value === level) ?? SKILL_LEVELS[0];

  const pickedSongs = likedSongIds
    .map((id) => catalog.find((song) => song.id === id))
    .filter((song): song is CatalogSongMeta => Boolean(song));

  const averageDuration = catalog.length
    ? catalog.reduce((total, song) => total + song.durationSec, 0) / catalog.length
    : 0;
  const estimatedRunMinutes = Math.round(((averageDuration * RUN_SLOTS) / 60) * 10) / 10;
  const chosenMoodNames = MOOD_OPTIONS.filter((mood) => likedMoods.includes(mood.value)).map(
    (mood) => mood.label
  );

  const reveal = reduceMotion
    ? {
        initial: { opacity: 1 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        initial: { height: 0, opacity: 0 },
        animate: { height: 'auto', opacity: 1 },
        exit: { height: 0, opacity: 0 },
      };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
      {/* ——— Hero: the promise, then a piano you can try ——— */}
      <section className="relative">
        <div className="px-6 pb-10 pt-8 sm:px-10 sm:pb-14 sm:pt-12 lg:px-14">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20 xl:gap-28">
            <div>
              <p className="nf-eyebrow">Free piano studio · SDG 4 &amp; 10</p>

              <h1 className="nf-display mt-5 max-w-[15ch] text-[var(--nf-ink)]">
                Play the songs you love, one bar at a time.
              </h1>

              <p className="nf-lede mt-6 max-w-[54ch]">
                NoteFall builds a five-piece playlist for your level, then shows every note
                falling onto a piano you can play. Slow it down. Loop a bar. Learn it.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <button type="button" onClick={scrollToSetup} className="nf-btn nf-btn-lg">
                  <Play className="h-3.5 w-3.5" fill="currentColor" />
                  Build my playlist
                </button>

                {cachedPlaylist ? (
                  <button
                    type="button"
                    onClick={onOpenSavedPlaylist}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--nf-ink)] underline decoration-[var(--nf-line-strong)] underline-offset-4 transition-colors hover:decoration-[var(--nf-accent)]"
                  >
                    Resume last playlist
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="text-sm text-[var(--nf-ink-muted)]">
                    No account. No cost.
                  </span>
                )}
              </div>
            </div>

            <div id="how" className="scroll-mt-24">
              <p className="nf-label">How it works</p>
              <ol className="mt-5 space-y-5">
                {[
                  ['Set your level and mood', 'Three questions, one minute.'],
                  ['Get five pieces', 'Ordered from easiest to hardest.'],
                  ['Play along', 'Slow the tempo, loop two bars, ask the tutor.'],
                ].map(([title, copy], index) => (
                  <li key={title} className="flex gap-3">
                    <span className="nf-label mt-0.5 text-[var(--nf-accent)]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-[var(--nf-ink)]">
                        {title}
                      </span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-[var(--nf-ink-muted)]">
                        {copy}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* The signature: a real, playable piano, edge to edge */}
        <div className="bg-[var(--nf-stage)] pt-3">
          <div className="mb-2 flex items-center justify-between gap-4 px-6 text-[#b3aa9a] sm:px-10 lg:px-14">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#d9cfbd]">
              Try the piano
            </span>
            <span className="text-xs">Tap a key, or type A–K</span>
          </div>
          <PianoStage />
        </div>
      </section>

      {/* ——— Builder: one form, plain controls, no card stack ——— */}
      <div id="build" className="scroll-mt-6 px-6 pt-16 sm:px-10 sm:pt-20 lg:px-14">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--nf-line)] pb-6">
          <div>
            <p className="nf-eyebrow">Build your playlist</p>
            <h2 className="nf-title mt-3 text-[var(--nf-ink)]">Three choices. Five pieces.</h2>
          </div>
          <p className="max-w-[36ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            Nothing to install and no account. Change any answer later, or pick the pieces
            yourself.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-20">
            <div>
              {/* Level */}
              <fieldset>
                <legend className="flex items-baseline gap-2.5 text-base font-semibold text-[var(--nf-ink)]">
                  <span className="nf-label text-[var(--nf-accent)]">01</span>
                  Where are you now?
                </legend>

                <div className="mt-4 flex flex-wrap gap-2">
                  {SKILL_LEVELS.map((option) => {
                    const selected = level === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setLevel(option.value)}
                        aria-pressed={selected}
                        className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                          selected
                            ? 'border-[var(--nf-accent)] bg-[var(--nf-accent-soft)] text-[var(--nf-ink)]'
                            : 'border-[var(--nf-line-strong)] text-[var(--nf-ink-muted)] hover:border-[var(--nf-ink-faint)] hover:text-[var(--nf-ink)]'
                        }`}
                      >
                        {selected && (
                          <Check className="h-3.5 w-3.5 text-[var(--nf-accent)]" />
                        )}
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[var(--nf-ink-muted)]">
                  {levelMeta.summary}
                </p>
              </fieldset>

              {/* Moods */}
              <hr className="mt-8 border-0 border-t border-[var(--nf-line)]" />
              <fieldset className="mt-7">
                <legend className="flex flex-wrap items-baseline gap-2.5 text-base font-semibold text-[var(--nf-ink)]">
                  <span className="nf-label text-[var(--nf-accent)]">02</span>
                  What do you want to hear?
                </legend>

                <div className="mt-4 flex flex-wrap gap-2">
                  {MOOD_OPTIONS.map(({ value, label, Icon }) => {
                    const selected = likedMoods.includes(value);
                    const count = catalog.filter((song) => song.mood === value).length;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => toggleMood(value)}
                        aria-pressed={selected}
                        className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                          selected
                            ? 'border-[var(--nf-accent)] bg-[var(--nf-accent-soft)] text-[var(--nf-ink)]'
                            : 'border-[var(--nf-line-strong)] text-[var(--nf-ink-muted)] hover:border-[var(--nf-ink-faint)] hover:text-[var(--nf-ink)]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 ${
                            selected ? 'text-[var(--nf-accent)]' : 'text-[var(--nf-ink-faint)]'
                          }`}
                          aria-hidden="true"
                        />
                        {label}
                        <span className="nf-num font-mono text-[11px] text-[var(--nf-ink-muted)]">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[var(--nf-ink-muted)]">
                  {likedMoods.length ? `${likedMoods.length} selected. ` : ''}
                  Pick none and NoteFall balances the set for you.
                </p>
              </fieldset>
            </div>

            {/* Summary: a margin note beside the form, not another card */}
            <aside className="border-t border-[var(--nf-line)] pt-6 lg:border-t-0 lg:pt-0">
              <p className="nf-label">Your five pieces</p>

              <div className="mt-3">
                {pickedSongs.length === 0 ? (
                  <p className="text-sm leading-relaxed text-[var(--nf-ink-muted)]">
                    NoteFall chooses all five for your level and mood.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {pickedSongs.map((song) => (
                      <li key={song.id} className="flex items-start gap-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-[var(--nf-ink)]">
                            {song.title}
                          </span>
                          <span className="block truncate text-xs text-[var(--nf-ink-muted)]">
                            {song.composer}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleSong(song.id)}
                          aria-label={`Remove ${song.title}`}
                          className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[var(--nf-ink-muted)] transition-colors hover:bg-[var(--nf-surface-2)] hover:text-[var(--nf-ink)]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {pickedSongs.length > 0 && pickedSongs.length < RUN_SLOTS && (
                  <p className="mt-3 text-xs leading-relaxed text-[var(--nf-ink-muted)]">
                    Plus {RUN_SLOTS - pickedSongs.length} more to make five.
                  </p>
                )}
              </div>

              <dl className="mt-5 space-y-1.5 border-t border-[var(--nf-line)] pt-4 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Level</dt>
                  <dd className="font-medium text-[var(--nf-ink)]">{levelMeta.label}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Mood</dt>
                  <dd className="text-right font-medium text-[var(--nf-ink)]">
                    {chosenMoodNames.length ? chosenMoodNames.join(', ') : 'Any'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Length</dt>
                  <dd className="nf-num font-medium text-[var(--nf-ink)]">
                    {estimatedRunMinutes > 0 ? `≈ ${estimatedRunMinutes} min` : '—'}
                  </dd>
                </div>
              </dl>

              <button
                type="submit"
                disabled={isGenerating || catalogLoading}
                className="nf-btn mt-5 w-full"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Building your playlist…
                  </>
                ) : (
                  <>
                    Generate my playlist
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              {generateError && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-800"
                >
                  {generateError}
                </p>
              )}
            </aside>
          </div>

          {/* Optional catalog, folded away until asked for */}
          <div className="mt-12 border-t border-[var(--nf-line)] pt-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="nf-label text-[var(--nf-accent)]">03 · Optional</p>
                <p className="mt-1.5 text-sm text-[var(--nf-ink-muted)]">
                  Pick pieces you already want to learn.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCatalogOpen((open) => !open)}
                aria-expanded={catalogOpen}
                aria-controls="catalog-panel"
                className="nf-btn-quiet"
              >
                {catalogOpen
                  ? 'Hide the catalog'
                  : catalog.length > 0
                    ? `Browse all ${catalog.length} pieces`
                    : 'Browse the catalog'}
                <motion.span
                  aria-hidden="true"
                  animate={{ rotate: catalogOpen ? 180 : 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }}
                >
                  <ChevronDown className="h-4 w-4" />
                </motion.span>
              </button>
            </div>

            <AnimatePresence initial={false}>
              {catalogOpen && (
                <motion.div
                  id="catalog-panel"
                  key="catalog-panel"
                  {...reveal}
                  transition={{ duration: reduceMotion ? 0 : 0.38, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  {catalogError ? (
                    <p
                      role="alert"
                      className="mt-5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                      {catalogError}
                    </p>
                  ) : catalogLoading ? (
                    <div className="mt-5 flex items-center gap-2 py-8 text-sm text-[var(--nf-ink-muted)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Loading the catalog…
                    </div>
                  ) : (
                    <>
                      <ul className="mt-4 divide-y divide-[var(--nf-line)] border-y border-[var(--nf-line)]">
                        {catalog.map((song, index) => {
                          const selected = likedSongIds.includes(song.id);
                          return (
                            <li
                              key={song.id}
                              className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5"
                            >
                              <span className="nf-num w-6 shrink-0 font-mono text-[11px] text-[var(--nf-ink-faint)]">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0 flex-1 basis-52">
                                <p className="font-display text-lg leading-snug text-[var(--nf-ink)]">
                                  {song.title}
                                </p>
                                <p className="mt-0.5 text-xs text-[var(--nf-ink-muted)]">
                                  {song.composer} · <span className="capitalize">{song.mood}</span>{' '}
                                  · <span className="nf-num font-mono">{formatTime(song.durationSec, false)}</span>{' '}
                                  · <span className="capitalize">{song.difficulty}</span> ·{' '}
                                  <span className="nf-num font-mono">{song.tempoBpm} bpm</span>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleSong(song.id)}
                                aria-pressed={selected}
                                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                                  selected
                                    ? 'border-[var(--nf-accent)] bg-[var(--nf-accent)] text-[var(--nf-accent-ink)]'
                                    : 'border-[var(--nf-line-strong)] text-[var(--nf-ink)] hover:border-[var(--nf-ink)]'
                                }`}
                              >
                                {selected ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    Added
                                  </>
                                ) : (
                                  'Add'
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>

                      {likedSongIds.length > 0 && (
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <span className="text-xs text-[var(--nf-ink-muted)]">
                            {likedSongIds.length} selected
                          </span>
                          <button
                            type="button"
                            onClick={() => setLikedSongIds([])}
                            className="text-xs text-[var(--nf-ink-muted)] underline decoration-[var(--nf-line-strong)] underline-offset-4 hover:text-[var(--nf-ink)]"
                          >
                            Clear all
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </form>
      </div>

      <footer className="mt-16 px-6 pb-10 sm:px-10 lg:px-14">
        <div className="nf-staff" aria-hidden="true" />
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-[56ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            A free visual piano studio for learners without a teacher, built around UN SDG 4
            (quality education) and SDG 10 (reduced inequalities).
          </p>
          <p className="nf-label shrink-0">SDG 4 · SDG 10 · 2026</p>
        </div>
      </footer>
    </div>
  );
};
