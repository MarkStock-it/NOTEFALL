import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CloudRain,
  Loader2,
  Minus,
  Moon,
  Play,
  Sun,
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
  summary: string;
  hands: string;
}> = [
  {
    value: 'beginner',
    label: 'Day one',
    summary: 'New to piano, or still learning to read notes.',
    hands: 'one hand',
  },
  {
    value: 'some experience',
    label: 'Played a little',
    summary: 'A few chords, and simple melodies by ear.',
    hands: 'hands take turns',
  },
  {
    value: 'intermediate',
    label: 'Both hands',
    summary: 'Comfortable playing hands together at tempo.',
    hands: 'both, together',
  },
];

const MOOD_OPTIONS = [
  { value: 'calm', label: 'Calm', Icon: Moon },
  { value: 'happy', label: 'Happy', Icon: Sun },
  { value: 'sad', label: 'Sad', Icon: CloudRain },
  { value: 'dramatic', label: 'Dramatic', Icon: Zap },
];

function StepHead({
  index,
  title,
  hint,
}: {
  index: string;
  title: string;
  hint: string;
}) {
  return (
    <div className="flex items-baseline gap-4">
      <span className="nf-label nf-num shrink-0 text-[var(--nf-accent)]">{index}</span>
      <div className="min-w-0">
        <h2 className="nf-subhead text-[var(--nf-ink)]">{title}</h2>
        <p className="mt-1.5 max-w-[54ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
          {hint}
        </p>
      </div>
    </div>
  );
}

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

  const levelMeta = SKILL_LEVELS.find((l) => l.value === level) ?? SKILL_LEVELS[0];
  const maxDuration = Math.max(1, ...catalog.map((song) => song.durationSec));
  const averageDuration = catalog.length
    ? catalog.reduce((total, song) => total + song.durationSec, 0) / catalog.length
    : 0;
  const estimatedRunMinutes = Math.round(((averageDuration * 5) / 60) * 10) / 10;
  const chosenMoodNames = MOOD_OPTIONS.filter((m) => likedMoods.includes(m.value)).map(
    (m) => m.label
  );

  return (
    <div className="flex-1 overflow-y-auto">
      {/* ——— The stage: a real keyboard you can play ——— */}
      <section className="nf-stage relative -mx-4 -mt-4 overflow-hidden border-b border-[var(--nf-line)] sm:-mx-6">
        <NoteRain />
        <div
          className="nf-grid-floor pointer-events-none absolute inset-x-0 bottom-0 h-64"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-[176px] pt-10 sm:px-6 sm:pb-[214px] sm:pt-16">
          <div className="max-w-[42rem]">
            <p className="nf-label">Free piano studio · SDG 4 &amp; 10</p>

            <h1 className="nf-display mt-4 text-[var(--nf-ink)]">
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

            <dl className="mt-9 flex items-center gap-8">
              <div>
                <dt className="nf-label">Keys played</dt>
                <dd className="nf-num mt-1 text-lg tabular-nums text-[var(--nf-ink)]">
                  {playedKeys}
                </dd>
              </div>
              <div>
                <dt className="nf-label">Streak</dt>
                <dd className="nf-num mt-1 text-lg tabular-nums text-[var(--nf-ink)]">
                  {combo > 1 ? `×${combo}` : '—'}
                </dd>
              </div>
              <div className="hidden sm:block">
                <dt className="nf-label">Typing</dt>
                <dd className="mt-1 text-sm text-[var(--nf-ink-muted)]">A – K</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 z-20">
          <PianoStage onNotePlayed={handleNotePlayed} />
        </div>
      </section>

      {/* ——— Build the run ——— */}
      <div id="start-run" className="mx-auto max-w-6xl scroll-mt-6 pt-12 sm:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--nf-line)] pb-5">
          <div>
            <p className="nf-label">Build your run</p>
            <h2 className="nf-title mt-2 text-[var(--nf-ink)]">Five pieces, shaped by you.</h2>
          </div>
          <p className="max-w-[34ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            Your level sets the order, easiest first. Moods and pieces nudge what gets chosen.
          </p>
        </div>

        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-14">
          <form onSubmit={handleSubmit} className="space-y-12 lg:col-start-1 lg:row-start-1">
            {/* 01 — level */}
            <section>
              <StepHead
                index="01"
                title="Where are you starting?"
                hint="This sets the order of the five pieces and the speed each one opens at."
              />

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {SKILL_LEVELS.map((opt, index) => {
                  const selected = level === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setLevel(opt.value)}
                      aria-pressed={selected}
                      className={`group flex flex-col rounded-xl border px-5 py-4 text-left transition-colors ${
                        selected
                          ? 'border-[var(--nf-accent)] bg-[var(--nf-accent-soft)]'
                          : 'border-[var(--nf-line)] bg-[var(--nf-surface)] hover:border-[var(--nf-line-strong)]'
                      }`}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="nf-label">Level {index + 1}</span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            selected ? 'bg-[var(--nf-accent)]' : 'bg-transparent'
                          }`}
                          aria-hidden="true"
                        />
                      </span>

                      <span className="mt-3 block font-display text-[1.6rem] leading-none text-[var(--nf-ink)]">
                        {opt.label}
                      </span>
                      <span className="mt-2 block text-xs leading-relaxed text-[var(--nf-ink-muted)] sm:min-h-[4.2em]">
                        {opt.summary}
                      </span>

                      <span className="mt-auto flex items-center gap-1.5 pt-3">
                        {[0, 1, 2].map((step) => (
                          <span
                            key={step}
                            className={`h-1 flex-1 rounded-full ${
                              step <= index
                                ? 'bg-[var(--nf-accent)]'
                                : 'bg-[var(--nf-ink-muted)]/25'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="mt-2 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[var(--nf-ink-muted)]">
                          {opt.hands}
                        </span>
                        {selected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[var(--nf-accent)]" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 02 — mood */}
            <section>
              <StepHead
                index="02"
                title="What do you want to hear?"
                hint="Pick a mood, specific pieces, or neither — an empty pick still gets a balanced run."
              />

              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {MOOD_OPTIONS.map(({ value, label, Icon }) => {
                  const selected = likedMoods.includes(value);
                  const count = catalog.filter((song) => song.mood === value).length;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => toggleMood(value)}
                      aria-pressed={selected}
                      className={`flex flex-col rounded-xl border px-4 py-3 text-left transition-colors ${
                        selected
                          ? 'border-[var(--nf-accent)] bg-[var(--nf-accent-soft)]'
                          : 'border-[var(--nf-line)] bg-[var(--nf-surface)] hover:border-[var(--nf-line-strong)]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon
                          className={`h-4 w-4 ${
                            selected ? 'text-[var(--nf-accent)]' : 'text-[var(--nf-ink-muted)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="block text-sm font-semibold text-[var(--nf-ink)]">
                          {label}
                        </span>
                      </span>
                      <span className="mt-5 flex items-baseline gap-1.5">
                        <span
                          className={`nf-num font-display text-[1.6rem] leading-none ${
                            selected ? 'text-[var(--nf-accent)]' : 'text-[var(--nf-ink-muted)]'
                          }`}
                        >
                          {count}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--nf-ink-muted)]">
                          {count === 1 ? 'piece' : 'pieces'}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {generateError && (
              <p
                role="alert"
                className="rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-200"
              >
                {generateError}
              </p>
            )}
          </form>

          {/* 03 — the catalog, as a setlist */}
          <section className="border-t border-[var(--nf-line)] pt-10 lg:col-span-2">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <StepHead
                index="03"
                title="Anything you already love?"
                hint="Optional. Length and difficulty are listed so you can pick something you can finish."
              />
              <p className="nf-label shrink-0">
                {likedSongIds.length
                  ? `${likedSongIds.length} selected`
                  : `${catalog.length} pieces`}
              </p>
            </div>

            <div className="mt-6">
              {catalogLoading ? (
                <div className="flex items-center gap-2 border-t border-[var(--nf-line)] py-6 text-sm text-[var(--nf-ink-muted)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading the catalog…
                </div>
              ) : catalogError ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-200"
                >
                  {catalogError}
                </p>
              ) : (
                <ul className="grid border-t border-[var(--nf-line)] lg:grid-cols-2 lg:gap-x-10">
                  {catalog.map((song, index) => {
                    const selected = likedSongIds.includes(song.id);
                    return (
                      <li key={song.id}>
                        <button
                          type="button"
                          onClick={() => toggleSong(song.id)}
                          aria-pressed={selected}
                          className={`group flex w-full items-center gap-3 border-b border-[var(--nf-line)] py-2.5 pl-2 pr-2 text-left transition-colors ${
                            selected ? 'bg-[var(--nf-accent-soft)]' : 'hover:bg-[var(--nf-surface)]'
                          }`}
                        >
                          <span className="nf-num w-5 shrink-0 font-mono text-[11px] text-[var(--nf-ink-muted)]">
                            {String(index + 1).padStart(2, '0')}
                          </span>

                          <span className="min-w-0 flex-1">
                            <span
                              className={`block truncate font-display text-[1.05rem] leading-snug ${
                                selected ? 'text-[var(--nf-accent)]' : 'text-[var(--nf-ink)]'
                              }`}
                            >
                              {song.title}
                            </span>
                            <span className="block truncate text-[11px] text-[var(--nf-ink-muted)]">
                              {song.composer}
                            </span>
                          </span>

                          <span className="hidden w-24 shrink-0 sm:block">
                            <span className="block h-[3px] w-full rounded-full bg-[var(--nf-line-strong)]">
                              <span
                                className={`block h-[3px] rounded-full ${
                                  selected
                                    ? 'bg-[var(--nf-accent)]'
                                    : 'bg-[var(--nf-ink-muted)]/70'
                                }`}
                                style={{ width: `${(song.durationSec / maxDuration) * 100}%` }}
                              />
                            </span>
                            <span className="nf-num mt-1.5 block font-mono text-[11px] text-[var(--nf-ink-muted)]">
                              {formatTime(song.durationSec, false)}
                            </span>
                          </span>

                          <span className="hidden w-20 shrink-0 text-right font-mono text-[11px] text-[var(--nf-ink-muted)] sm:block">
                            {song.difficulty}
                          </span>

                          <span className="w-4 shrink-0 text-[var(--nf-accent)]">
                            {selected ? <Check className="h-3.5 w-3.5" /> : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* ——— The ticket ——— */}
          <aside className="lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:self-start">
            <div className="nf-card overflow-hidden">
              <div className="border-b border-[var(--nf-line)] px-5 pb-4 pt-5">
                <p className="nf-label">Your run</p>
                <p className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-[3rem] leading-none text-[var(--nf-ink)]">
                    5
                  </span>
                  <span className="text-sm text-[var(--nf-ink-muted)]">tracks</span>
                </p>
                <p className="nf-num mt-1 font-mono text-[11px] text-[var(--nf-ink-muted)]">
                  {estimatedRunMinutes > 0
                    ? `≈ ${estimatedRunMinutes} min of music`
                    : 'length shown once the catalog loads'}
                </p>
              </div>

              <dl className="space-y-2.5 px-5 py-4 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Level</dt>
                  <dd className="text-right text-[var(--nf-ink)]">{levelMeta.label}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-[var(--nf-ink-muted)]">Mood</dt>
                  <dd className="text-right text-[var(--nf-ink)]">
                    {chosenMoodNames.length ? chosenMoodNames.join(', ') : 'any'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Pieces picked</dt>
                  <dd className="nf-num text-right tabular-nums text-[var(--nf-ink)]">
                    {likedSongIds.length || <Minus className="inline h-3.5 w-3.5" />}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Hands</dt>
                  <dd className="text-right text-[var(--nf-ink)]">{levelMeta.hands}</dd>
                </div>
              </dl>

              <div className="border-t border-[var(--nf-line)] px-5 py-4">
                <SubmitButton isGenerating={isGenerating} catalogLoading={catalogLoading} full />
                <p className="mt-3 text-[11px] leading-relaxed text-[var(--nf-ink-muted)]">
                  Saved in this browser. No sign-in, no cost.
                </p>
              </div>
            </div>
          </aside>
        </div>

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
