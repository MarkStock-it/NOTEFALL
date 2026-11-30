import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2, Play, Sparkles, Trophy, Waves } from 'lucide-react';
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
  tagline: string;
  summary: string;
  glyph: string;
}> = [
  {
    value: 'beginner',
    label: 'Day one',
    tagline: 'Level 01',
    summary: 'Brand new to piano or still learning to read notes.',
    glyph: '✦',
  },
  {
    value: 'some experience',
    label: 'Can play a tune',
    tagline: 'Level 02',
    summary: 'Know a few chords and can follow a simple melody.',
    glyph: '✦✦',
  },
  {
    value: 'intermediate',
    label: 'Two hands, no fear',
    tagline: 'Level 03',
    summary: 'Comfortable playing both hands together at tempo.',
    glyph: '✦✦✦',
  },
];

const MOOD_OPTIONS = [
  { value: 'calm', label: 'Calm', glyph: '🌙' },
  { value: 'happy', label: 'Happy', glyph: '☀️' },
  { value: 'sad', label: 'Sad', glyph: '🌧️' },
  { value: 'dramatic', label: 'Dramatic', glyph: '⚡' },
];

function StepLabel({
  index,
  title,
  hint,
}: {
  index: string;
  title: string;
  hint: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cyan-300/40 bg-cyan-400/10 font-mono text-[11px] font-bold text-cyan-200 shadow-[0_0_18px_-4px_rgba(56,189,248,0.8)]">
        {index}
      </span>
      <div className="space-y-1">
        <h2 className="font-display text-base font-semibold tracking-tight text-white sm:text-lg">
          {title}
        </h2>
        <p className="text-xs leading-relaxed text-slate-400 sm:text-sm">{hint}</p>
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
  const [combo, setCombo] = useState(0);
  const lastNoteAt = useRef(0);
  const comboTimer = useRef<number | null>(null);

  const handleNotePlayed = useCallback(() => {
    const now = Date.now();
    setPlayedKeys((count) => count + 1);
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

  return (
    <div className="flex-1 overflow-y-auto">
      {/* ——— Hero: the playable stage ——— */}
      <section className="relative -mx-4 -mt-4 overflow-hidden border-b border-white/5 bg-[#070A12] sm:-mx-6">
        <div className="nf-aurora pointer-events-none absolute inset-0" aria-hidden="true" />
        <NoteRain />
        <div
          className="nf-grid-floor pointer-events-none absolute inset-x-0 bottom-0 h-64 opacity-70"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_-10%,transparent_35%,rgba(4,6,12,0.85)_92%)]"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-4xl px-4 pb-[178px] pt-10 text-center sm:px-6 sm:pb-[214px] sm:pt-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-200/90 backdrop-blur">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-300" />
            </span>
            Free piano studio · SDG 4 &amp; 10
          </span>

          <h1 className="mt-5 font-display text-[2.9rem] font-bold leading-[0.95] tracking-[-0.045em] sm:text-7xl">
            <span className="nf-wordmark">NoteFall</span>
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-lg">
            Practice that feels like play. Tap the piano below — it is live, with real
            sampled keys — then build a five-song run that grows with you.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={scrollToSetup}
              className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-violet-500 px-6 py-3.5 text-sm font-bold text-white shadow-[0_18px_40px_-18px_rgba(56,189,248,0.9)] transition-transform hover:-translate-y-0.5 active:translate-y-0 sm:w-auto"
            >
              <Play className="h-4 w-4" fill="currentColor" />
              Start my run
            </button>
            {cachedPlaylist && (
              <button
                type="button"
                onClick={onOpenSavedPlaylist}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-slate-100 backdrop-blur transition-colors hover:border-cyan-300/50 hover:bg-white/[0.08] sm:w-auto"
              >
                Resume saved playlist
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Waves className="h-3 w-3 text-cyan-400" />
              Keys played {playedKeys}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 transition-opacity ${
                combo > 1 ? 'opacity-100' : 'opacity-40'
              }`}
            >
              <Trophy className={`h-3 w-3 ${combo > 1 ? 'text-amber-300' : 'text-slate-500'}`} />
              {combo > 1 ? `Combo ×${combo}` : 'Combo'}
            </span>
            <span className="hidden sm:inline-flex">A–K to play</span>
          </div>
        </div>

        {/* The keyboard itself, pinned to the bottom of the stage */}
        <div className="absolute inset-x-0 bottom-0 z-20 mx-auto max-w-6xl px-2 sm:px-6">
          <PianoStage onNotePlayed={handleNotePlayed} />
        </div>
      </section>

      {/* ——— Configure the run ——— */}
      <div id="start-run" className="mx-auto max-w-4xl scroll-mt-6 space-y-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-300/80">
              Build your run
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
              Three quick choices, five songs
            </h2>
          </div>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-200">
            Saved locally
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_40px_90px_-60px_rgba(56,189,248,0.9)] backdrop-blur-sm sm:p-8"
        >
          {/* Step 1: skill level */}
          <div className="space-y-4">
            <StepLabel
              index="01"
              title="Choose your level"
              hint="We order your five songs from easiest to hardest and pick a comfortable starting speed."
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {SKILL_LEVELS.map((opt) => {
                const selected = level === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setLevel(opt.value)}
                    aria-pressed={selected}
                    className={`group relative overflow-hidden rounded-xl border p-4 text-left transition-all ${
                      selected
                        ? 'border-cyan-300/70 bg-cyan-400/10 shadow-[0_0_30px_-12px_rgba(56,189,248,0.9)]'
                        : 'border-white/10 bg-[#0A0E18] hover:-translate-y-0.5 hover:border-white/25 hover:bg-[#0D1220]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
                        {opt.tagline}
                      </span>
                      <span
                        className={`font-mono text-[10px] tracking-[0.24em] ${
                          selected ? 'text-cyan-300' : 'text-slate-600'
                        }`}
                        aria-hidden="true"
                      >
                        {opt.glyph}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{opt.label}</span>
                      {selected && <Check className="h-4 w-4 shrink-0 text-cyan-300" />}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{opt.summary}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: moods + catalog */}
          <div className="space-y-5 border-t border-white/5 pt-7">
            <StepLabel
              index="02"
              title="Pick your vibe"
              hint="Choose moods and pieces you actually like — or skip it and we will pick a balanced mix."
            />

            <div className="space-y-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
                Moods
              </span>
              <div className="flex flex-wrap gap-2">
                {MOOD_OPTIONS.map((mood) => {
                  const selected = likedMoods.includes(mood.value);
                  return (
                    <button
                      key={mood.value}
                      type="button"
                      onClick={() => toggleMood(mood.value)}
                      aria-pressed={selected}
                      className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-medium transition-all sm:text-sm ${
                        selected
                          ? 'border-emerald-300/70 bg-emerald-400/15 text-emerald-100 shadow-[0_0_24px_-12px_rgba(52,211,153,0.9)]'
                          : 'border-white/10 bg-[#0A0E18] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span aria-hidden="true">{mood.glyph}</span>
                      {mood.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
                Catalog songs
              </span>
              {catalogLoading ? (
                <div className="flex items-center gap-2 py-3 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                  <span>Loading song catalog…</span>
                </div>
              ) : catalogError ? (
                <p className="rounded-lg border border-red-800/80 bg-red-950/50 px-3 py-2 text-xs text-red-300">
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
                        className={`rounded-lg border px-3.5 py-2 text-left text-xs font-medium transition-all ${
                          selected
                            ? 'border-violet-300/60 bg-violet-400/15 text-violet-100 shadow-[0_0_24px_-14px_rgba(167,139,250,0.9)]'
                            : 'border-white/10 bg-[#0A0E18] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span className="font-semibold">{song.title}</span>
                        <span className="mx-1.5 text-slate-500" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-400">{song.composer}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {generateError && (
            <div
              role="alert"
              className="rounded-lg border border-red-800/80 bg-red-950/60 px-4 py-3 text-xs text-red-200 sm:text-sm"
            >
              {generateError}
            </div>
          )}

          {/* Step 3: launch */}
          <div className="flex flex-col gap-3 border-t border-white/5 pt-7 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
              03 · Your five-song path is saved for instant return
            </span>

            <button
              type="submit"
              disabled={isGenerating || catalogLoading}
              className="group inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-cyan-500 via-sky-500 to-violet-500 px-6 py-3 text-sm font-bold text-white shadow-[0_18px_40px_-20px_rgba(56,189,248,0.95)] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:shadow-none"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Composing your run…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate my run</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </div>
        </form>

        <p className="rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 text-[11px] leading-relaxed text-slate-500">
          NoteFall supports UN SDG 4 (Quality Education) and SDG 10 (Reduced Inequalities): piano
          lessons are expensive and many learners have no teacher, so this gives them a free,
          personalised, slow-and-visual way to learn.
        </p>
      </div>
    </div>
  );
};
