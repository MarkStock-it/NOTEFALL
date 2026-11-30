import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CloudRain,
  Loader2,
  Moon,
  Play,
  Sun,
  Zap,
} from 'lucide-react';
import { CachedPlaylist, CatalogSongMeta, SkillLevel } from '../types/note';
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
}> = [
  {
    value: 'beginner',
    label: 'Day one',
    summary: 'New to piano, or still learning to read notes.',
  },
  {
    value: 'some experience',
    label: 'Played a little',
    summary: 'A few chords, and simple melodies by ear.',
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

function Step({
  index,
  title,
  hint,
  children,
}: {
  index: string;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="nf-divide pt-7 first:border-t-0 first:pt-0">
      <div className="flex items-baseline gap-3">
        <span className="nf-label nf-num text-[var(--nf-accent)]">{index}</span>
        <div>
          <h2 className="font-display text-[1.35rem] leading-tight tracking-tight text-[var(--nf-ink)]">
            {title}
          </h2>
          <p className="mt-1 max-w-[52ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
            {hint}
          </p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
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

  const levelLabel = SKILL_LEVELS.find((l) => l.value === level)?.label ?? 'Day one';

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
                <span className="text-sm text-[var(--nf-ink-muted)]">
                  No account, no cost.
                </span>
              )}
            </div>

            <dl className="mt-9 flex items-center gap-6">
              <div>
                <dt className="nf-label">Keys played</dt>
                <dd className="nf-num mt-1 text-lg text-[var(--nf-ink)] tabular-nums">
                  {playedKeys}
                </dd>
              </div>
              <div>
                <dt className="nf-label">Streak</dt>
                <dd className="nf-num mt-1 text-lg text-[var(--nf-ink)] tabular-nums">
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

      {/* ——— Configure, and commit ——— */}
      <div id="start-run" className="mx-auto max-w-6xl scroll-mt-6 py-12 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-14">
          <form id="run-form" onSubmit={handleSubmit} className="space-y-8">
            <Step
              index="01"
              title="Where are you starting?"
              hint="This sets the order of the five pieces, easiest first, and the speed each one opens at."
            >
              <div className="grid gap-2 sm:grid-cols-3">
                {SKILL_LEVELS.map((opt) => {
                  const selected = level === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setLevel(opt.value)}
                      aria-pressed={selected}
                      className="nf-chip flex-col items-start gap-1 px-4 py-3"
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--nf-ink)]">{opt.label}</span>
                        {selected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[var(--nf-accent)]" />
                        )}
                      </span>
                      <span className="text-xs leading-relaxed text-[var(--nf-ink-muted)]">
                        {opt.summary}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Step>

            <Step
              index="02"
              title="What do you want to hear?"
              hint="Moods and pieces you like. Skip it and the run stays balanced."
            >
              <div className="space-y-5">
                <div className="flex flex-wrap gap-2">
                  {MOOD_OPTIONS.map(({ value, label, Icon }) => {
                    const selected = likedMoods.includes(value);
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => toggleMood(value)}
                        aria-pressed={selected}
                        className="nf-chip"
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <p className="nf-label mb-2">Catalog</p>
                  {catalogLoading ? (
                    <p className="flex items-center gap-2 py-2 text-sm text-[var(--nf-ink-muted)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Loading the catalog…
                    </p>
                  ) : catalogError ? (
                    <p
                      role="alert"
                      className="rounded-lg border border-red-900/70 bg-red-950/30 px-3 py-2 text-sm text-red-200"
                    >
                      {catalogError}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {catalog.map((song) => {
                        const selected = likedSongIds.includes(song.id);
                        return (
                          <button
                            key={song.id}
                            type="button"
                            onClick={() => toggleSong(song.id)}
                            aria-pressed={selected}
                            className="nf-chip"
                          >
                            <span className="font-medium text-[var(--nf-ink)]">{song.title}</span>
                            <span className="text-[var(--nf-ink-muted)]">{song.composer}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </Step>

            {generateError && (
              <p
                role="alert"
                className="rounded-lg border border-red-900/70 bg-red-950/30 px-4 py-3 text-sm text-red-200"
              >
                {generateError}
              </p>
            )}

            {/* CTA also lives in the rail; this one carries small screens. */}
            <div className="lg:hidden">
              <SubmitButton isGenerating={isGenerating} catalogLoading={catalogLoading} />
            </div>
          </form>

          {/* The rail: what you have chosen so far, and the one action. */}
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <div className="nf-card p-5">
              <p className="nf-label">Your run</p>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Level</dt>
                  <dd className="text-right text-[var(--nf-ink)]">{levelLabel}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Moods</dt>
                  <dd className="nf-num text-right text-[var(--nf-ink)] tabular-nums">
                    {likedMoods.length || '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-[var(--nf-ink-muted)]">Pieces picked</dt>
                  <dd className="nf-num text-right text-[var(--nf-ink)] tabular-nums">
                    {likedSongIds.length || '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-[var(--nf-line)] pt-3">
                  <dt className="text-[var(--nf-ink-muted)]">Tracks</dt>
                  <dd className="nf-num text-right text-[var(--nf-ink)] tabular-nums">5</dd>
                </div>
              </dl>

              <div className="mt-5 hidden lg:block">
                <SubmitButton isGenerating={isGenerating} catalogLoading={catalogLoading} full />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[var(--nf-ink-muted)]">
                Saved in this browser. No sign-in.
              </p>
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
