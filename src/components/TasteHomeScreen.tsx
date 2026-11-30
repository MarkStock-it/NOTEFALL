import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Loader2,
  Moon,
  Play,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { CachedPlaylist, CatalogSongMeta, SkillLevel } from '../types/note';
import { formatTime } from '../utils/music';
import { NoteRain, PianoStage } from './PianoStage';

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
  short: string;
  summary: string;
  hands: string;
  numeral: string;
}> = [
  {
    value: 'beginner',
    label: 'Day one',
    short: 'Day 1',
    summary: 'New to piano, or still learning to read notes.',
    hands: 'one hand',
    numeral: 'I',
  },
  {
    value: 'some experience',
    label: 'Played a little',
    short: 'A little',
    summary: 'A few chords, and simple melodies by ear.',
    hands: 'hands take turns',
    numeral: 'II',
  },
  {
    value: 'intermediate',
    label: 'Both hands',
    short: 'Both',
    summary: 'Comfortable playing hands together at tempo.',
    hands: 'both, together',
    numeral: 'III',
  },
];

const NEEDLE_ANGLE = [-52, 0, 52];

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

  const [playedKeys, setPlayedKeys] = useState(0);
  const lastNoteAt = useRef(0);
  const [combo, setCombo] = useState(0);
  const comboTimer = useRef<number | null>(null);
  const crateRef = useRef<HTMLDivElement | null>(null);

  const handleNotePlayed = useCallback(() => {
    setPlayedKeys((count) => count + 1);
    const now = Date.now();
    setCombo((current) => (now - lastNoteAt.current < 1100 ? current + 1 : 1));
    lastNoteAt.current = now;
    if (comboTimer.current) window.clearTimeout(comboTimer.current);
    comboTimer.current = window.setTimeout(() => setCombo(0), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (comboTimer.current) window.clearTimeout(comboTimer.current);
    };
  }, []);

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
    document.getElementById('start-run')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollCrate = (direction: 1 | -1) => {
    crateRef.current?.scrollBy({ left: direction * 460, behavior: 'smooth' });
  };

  const levelIndex = Math.max(
    0,
    SKILL_LEVELS.findIndex((option) => option.value === level)
  );
  const levelMeta = SKILL_LEVELS[levelIndex] ?? SKILL_LEVELS[0];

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

  const turnDial = () => setLevel(SKILL_LEVELS[(levelIndex + 1) % SKILL_LEVELS.length].value);

  const slots = Array.from({ length: RUN_SLOTS }, (_, index) => pickedSongs[index] ?? null);

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-0">
      {/* ——— The stage: a real keyboard you can play ——— */}
      <section className="nf-stage relative -mx-4 -mt-4 overflow-hidden border-b border-[var(--nf-line)] sm:-mx-6">
        <NoteRain />
        <div
          className="nf-grid-floor pointer-events-none absolute inset-x-0 bottom-0 h-64"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-[176px] pt-10 sm:px-6 sm:pb-[214px] sm:pt-14">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-12">
            <div>
              <p className="nf-label">Free piano studio · SDG 4 &amp; 10</p>

              <h1 className="nf-display mt-4 max-w-[22ch] text-[var(--nf-ink)]">
                Practice that sounds
                <br />
                like progress.
              </h1>

              <p className="nf-lede mt-5">
                Five pieces chosen for your level, falling in time with a piano you can play
                yourself. Tap a key below — the sound is a real sampled grand.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <button type="button" onClick={scrollToSetup} className="nf-btn nf-btn-lg">
                  <Play className="h-3.5 w-3.5" fill="currentColor" />
                  Build my run
                </button>

                {cachedPlaylist ? (
                  <button
                    type="button"
                    onClick={onOpenSavedPlaylist}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--nf-ink-muted)] underline-offset-4 transition-colors hover:text-[var(--nf-ink)] hover:underline"
                  >
                    Resume saved playlist
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="text-sm text-[var(--nf-ink-muted)]">No account, no cost.</span>
                )}
              </div>
            </div>

            {/* Live readout — fills the hero's right column on desktop */}
            <div className="rounded-xl border border-[var(--nf-line)] p-4 lg:self-stretch lg:flex lg:flex-col lg:justify-between">
              <p className="nf-label hidden lg:block">This session</p>

              <dl className="flex items-center gap-8 lg:mt-4 lg:flex-1 lg:flex-col lg:items-stretch lg:justify-center lg:gap-0">
                <div className="lg:border-b lg:border-[var(--nf-line)] lg:py-3">
                  <dt className="nf-label">Keys played</dt>
                  <dd className="nf-num mt-1 text-lg tabular-nums text-[var(--nf-ink)] lg:mt-1.5 lg:font-display lg:text-[2rem] lg:leading-none">
                    {playedKeys}
                  </dd>
                </div>
                <div className="lg:border-b lg:border-[var(--nf-line)] lg:py-3">
                  <dt className="nf-label">Streak</dt>
                  <dd className="nf-num mt-1 text-lg tabular-nums text-[var(--nf-ink)] lg:mt-1.5 lg:font-display lg:text-[2rem] lg:leading-none">
                    {combo > 1 ? `×${combo}` : '—'}
                  </dd>
                </div>
                <div className="lg:py-3">
                  <dt className="nf-label">Typing</dt>
                  <dd className="mt-1 text-sm text-[var(--nf-ink-muted)] lg:mt-1.5 lg:font-display lg:text-[2rem] lg:leading-none lg:text-[var(--nf-ink)]">
                    A–K
                  </dd>
                </div>
              </dl>

              <p className="nf-label mt-4 hidden leading-relaxed lg:block">Live · playable below</p>
            </div>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-20">
          <PianoStage onNotePlayed={handleNotePlayed} />
        </div>
      </section>

      {/* ——— The console ——— */}
      <div id="start-run" className="mx-auto max-w-6xl scroll-mt-6 pt-12 sm:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[var(--nf-line)] pb-5">
          <div className="flex items-center gap-3">
            <span className="nf-rec" aria-hidden="true" />
            <div>
              <p className="nf-label">Build your run</p>
              <h2 className="nf-title mt-2 text-[var(--nf-ink)]">Load the rack.</h2>
            </div>
          </div>
          <p className="max-w-[32ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            Five tracks. Turn the dial to set where you start, stamp a mood, slide in anything
            you already love.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[19rem_15rem_minmax(0,1fr)] lg:items-stretch lg:gap-10">
          {/* Level */}
          <section className="order-1 lg:order-none lg:col-start-2 lg:row-start-1">
            <div className="flex h-full flex-col rounded-xl border border-[var(--nf-line)] p-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="nf-label">01 · Level</p>
                <p className="nf-label text-[var(--nf-ink-faint)]">3 stops</p>
              </div>

              <div className="mx-auto mt-3 flex w-full max-w-[208px] flex-1 flex-col justify-center">
                <button
                  type="button"
                  onClick={turnDial}
                  className="block w-full rounded-full"
                  aria-label={`Level: ${levelMeta.label}. Activate to turn the dial.`}
                >
                  <svg viewBox="0 0 200 164" className="block w-full" aria-hidden="true">
                    <path
                      d="M 21.1 71.3 A 84 84 0 0 1 178.9 71.3"
                      fill="none"
                      stroke="var(--nf-line-strong)"
                      strokeWidth="1.5"
                    />
                    {Array.from({ length: 11 }, (_, i) => {
                      const deg = -70 + i * 14;
                      const rad = (deg * Math.PI) / 180;
                      const major = i % 5 === 0;
                      return (
                        <line
                          key={deg}
                          x1={100 + 72 * Math.sin(rad)}
                          y1={100 - 72 * Math.cos(rad)}
                          x2={100 + 84 * Math.sin(rad)}
                          y2={100 - 84 * Math.cos(rad)}
                          stroke={major ? 'var(--nf-ink-faint)' : 'var(--nf-line-strong)'}
                          strokeWidth={major ? 1.8 : 1}
                        />
                      );
                    })}
                    <circle
                      cx="100"
                      cy="100"
                      r="56"
                      fill="var(--nf-surface-2)"
                      stroke="var(--nf-line-strong)"
                    />
                    <g
                      className="nf-dial-needle"
                      style={{ transform: `rotate(${NEEDLE_ANGLE[levelIndex]}deg)` }}
                    >
                      <line
                        x1="100"
                        y1="48"
                        x2="100"
                        y2="76"
                        stroke="var(--nf-accent)"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                    </g>
                    <text
                      x="100"
                      y="102"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="var(--nf-ink)"
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '38px',
                        letterSpacing: '0.02em',
                      }}
                    >
                      {levelMeta.numeral}
                    </text>
                  </svg>
                </button>

                <div className="mt-1 grid grid-cols-3 gap-1">
                  {SKILL_LEVELS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setLevel(option.value)}
                      aria-pressed={level === option.value}
                      title={option.label}
                      className="nf-detent"
                    >
                      {option.short}
                    </button>
                  ))}
                </div>
              </div>

              <p className="mt-3 text-center text-xs leading-relaxed text-[var(--nf-ink-muted)]">
                {levelMeta.summary}
              </p>
            </div>
          </section>

          {/* Moods */}
          <section className="order-2 lg:order-none lg:col-start-3 lg:row-start-1">
            <div className="flex h-full flex-col rounded-xl border border-[var(--nf-line)] p-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="nf-label">02 · Mood</p>
                <p className="nf-num font-mono text-[11px] text-[var(--nf-ink-muted)]">
                  {likedMoods.length ? `${likedMoods.length} on` : 'any'}
                </p>
              </div>

              <div className="mt-3 grid flex-1 grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-2">
                {MOOD_OPTIONS.map(({ value, label, Icon }) => {
                  const selected = likedMoods.includes(value);
                  const count = catalog.filter((song) => song.mood === value).length;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => toggleMood(value)}
                      aria-pressed={selected}
                      className="nf-stamp"
                    >
                      <Icon
                        className={`h-4 w-4 ${
                          selected ? 'text-[var(--nf-accent)]' : 'text-[var(--nf-ink-muted)]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="mt-1 block text-xs font-semibold text-[var(--nf-ink)] lg:mt-0 lg:text-sm">
                        {label}
                      </span>
                      <span className="nf-num nf-stamp-count font-mono text-[11px] text-[var(--nf-ink-muted)]">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[var(--nf-ink-muted)]">
                Numbers are how many pieces sit behind each mood. Skip it and the run stays
                balanced.
              </p>
            </div>
          </section>

          {/* Rack */}
          <aside className="order-3 lg:order-none lg:col-start-1 lg:row-start-1">
            <div className="flex h-full flex-col rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface)] p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="nf-label">The run</p>
                <p className="nf-num font-mono text-[11px] text-[var(--nf-ink-muted)]">
                  {pickedSongs.length}/{RUN_SLOTS}
                </p>
              </div>

              <ol className="mt-4 flex flex-1 flex-col">
                {slots.map((song, index) => (
                  <li
                    key={song ? song.id : `empty-${index}`}
                    style={{ '--i': index } as React.CSSProperties}
                    data-filled={Boolean(song)}
                    className={`nf-rack-slot ${song ? 'nf-drop' : ''}`}
                  >
                    <span className="nf-rack-spine">{String(index + 1).padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate font-display text-[1rem] leading-tight ${
                          song ? 'text-[var(--nf-ink)]' : 'text-[var(--nf-ink-faint)]'
                        }`}
                      >
                        {song ? song.title : 'auto'}
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-[11px] text-[var(--nf-ink-muted)]">
                        {song
                          ? song.composer
                          : index === pickedSongs.length
                            ? `${levelMeta.hands} · picked for you`
                            : '—'}
                      </span>
                    </span>
                    {song && (
                      <button
                        type="button"
                        onClick={() => toggleSong(song.id)}
                        aria-label={`Remove ${song.title}`}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[var(--nf-ink-muted)] transition-colors hover:bg-[var(--nf-surface-2)] hover:text-[var(--nf-ink)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ol>

              <p className="nf-num mt-4 border-t border-[var(--nf-line)] pt-3 font-mono text-[11px] text-[var(--nf-ink-muted)]">
                {estimatedRunMinutes > 0
                  ? `≈ ${estimatedRunMinutes} min of music`
                  : 'length once the catalog loads'}
              </p>
            </div>
          </aside>
        </div>

        {/* Action bar — closes the console */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface)] px-4 py-3">
          <div className="min-w-0">
            <p className="font-display text-[1.35rem] leading-none text-[var(--nf-ink)]">
              {pickedSongs.length}/{RUN_SLOTS} loaded
            </p>
            <p className="mt-2 truncate font-mono text-[11px] text-[var(--nf-ink-muted)]">
              {levelMeta.label} · {chosenMoodNames.length ? chosenMoodNames.join(', ') : 'any mood'}
              {estimatedRunMinutes > 0 ? ` · ≈ ${estimatedRunMinutes} min` : ''}
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <SubmitButton isGenerating={isGenerating} catalogLoading={catalogLoading} />
          </form>
        </div>

        {generateError && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-200"
          >
            {generateError}
          </p>
        )}

        {/* ——— The crate ——— */}
        <section className="mt-12 border-t border-[var(--nf-line)] pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="nf-label">03 · The crate</p>
              <h2 className="nf-subhead mt-2 text-[var(--nf-ink)]">
                {catalogLoading
                  ? 'Pulling the catalog…'
                  : `${catalog.length} pieces. Slide one into the rack.`}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="nf-num hidden font-mono text-[11px] text-[var(--nf-ink-muted)] sm:block">
                {likedSongIds.length ? `${likedSongIds.length} in the rack` : 'optional'}
              </span>
              <button
                type="button"
                onClick={() => scrollCrate(-1)}
                aria-label="Scroll the crate back"
                className="nf-btn-quiet px-2.5 py-2.5"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollCrate(1)}
                aria-label="Scroll the crate forward"
                className="nf-btn-quiet px-2.5 py-2.5"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {catalogError ? (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-200"
            >
              {catalogError}
            </p>
          ) : catalogLoading ? (
            <div className="mt-5 flex items-center gap-2 py-8 text-sm text-[var(--nf-ink-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading the catalog…
            </div>
          ) : (
            <div className="nf-crate mt-5" ref={crateRef}>
              {catalog.map((song, index) => {
                const selected = likedSongIds.includes(song.id);
                return (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => toggleSong(song.id)}
                    aria-pressed={selected}
                    style={{ '--j': index % 2 === 0 ? -1 : 1 } as React.CSSProperties}
                    className="nf-sleeve"
                  >
                    <span className="nf-sleeve-art">
                      <span className="nf-sleeve-grooves" aria-hidden="true" />
                      <span className="nf-sleeve-initial" aria-hidden="true">
                        {song.title.trim().charAt(0)}
                      </span>
                      <span className="absolute left-2 top-2 font-mono text-[11px] text-[var(--nf-ink-faint)]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="absolute right-2 top-2 font-mono text-[11px] text-[var(--nf-ink-muted)]">
                        {song.difficulty}
                      </span>
                      {selected && (
                        <span className="absolute bottom-2 right-2 grid h-5 w-5 place-items-center rounded-full bg-[var(--nf-accent)] text-[var(--nf-accent-ink)]">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </span>

                    <span className="flex flex-1 flex-col p-3">
                      <span className="font-display line-clamp-2 text-[1.05rem] leading-tight text-[var(--nf-ink)]">
                        {song.title}
                      </span>
                      <span className="mt-1 block truncate text-[11px] text-[var(--nf-ink-muted)]">
                        {song.composer}
                      </span>
                      <span className="mt-auto flex items-center justify-between gap-2 pt-3">
                        <span className="nf-num font-mono text-[11px] text-[var(--nf-ink-muted)]">
                          {formatTime(song.durationSec, false)}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--nf-ink-faint)]">
                          {song.tempoBpm} bpm
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <footer className="-mx-4 border-t border-[var(--nf-line)] sm:-mx-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <p className="max-w-[52ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            NoteFall is a free visual piano studio: lessons cost money and many learners have no
            teacher, so practice here is guided, slow and personal. It supports UN SDG 4 (quality
            education) and SDG 10 (reduced inequalities).
          </p>
          <p className="nf-label shrink-0">SDG 4 · SDG 10 · 2026</p>
        </div>
      </footer>
    </div>
  );
};

function SubmitButton({
  isGenerating,
  catalogLoading,
  full,
}: {
  isGenerating: boolean;
  catalogLoading: boolean;
  full?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={isGenerating || catalogLoading}
      className={`nf-btn ${full ? 'w-full' : ''}`}
    >
      {isGenerating ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Building your run…
        </>
      ) : (
        <>
          Generate my run
          <ArrowRight className="h-3.5 w-3.5" />
        </>
      )}
    </button>
  );
}
