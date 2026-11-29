import React, { useState } from 'react';
import { ArrowRight, Check, Loader2, Sparkles } from 'lucide-react';
import { CachedPlaylist, CatalogSongMeta, SkillLevel } from '../types/note';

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

const SKILL_LEVELS: Array<{ value: SkillLevel; label: string; summary: string }> = [
  {
    value: 'beginner',
    label: 'Beginner',
    summary: 'Brand new to piano or reading notes',
  },
  {
    value: 'some experience',
    label: 'Some experience',
    summary: 'Know basic chords and simple melodies',
  },
  {
    value: 'intermediate',
    label: 'Intermediate',
    summary: 'Comfortable playing both hands together',
  },
];

const MOOD_OPTIONS = [
  { value: 'calm', label: 'Calm' },
  { value: 'happy', label: 'Happy' },
  { value: 'sad', label: 'Sad' },
  { value: 'dramatic', label: 'Dramatic' },
];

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

  return (
    <div className="flex-1 overflow-y-auto py-4 sm:py-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Hero & SDG Purpose About Blurb */}
        <section className="rounded-xl bg-[#111520] border border-slate-800/90 p-5 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-2.5 max-w-2xl">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
                Build your personal piano practice playlist
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                NoteFall supports UN SDG 4 (Quality Education) and SDG 10 (Reduced Inequalities).
                Piano lessons are expensive and many learners have no teacher, so NoteFall gives them
                a free, personalized, slow-and-visual way to learn.
              </p>
            </div>

            {cachedPlaylist && (
              <button
                type="button"
                onClick={onOpenSavedPlaylist}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs sm:text-sm font-medium border border-slate-700 transition-colors whitespace-nowrap shrink-0 self-start"
              >
                <span>Resume saved playlist</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>

        {/* Pick-Your-Taste Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-[#111520] border border-slate-800/90 p-5 sm:p-7 space-y-7"
        >
          {/* Step 1: Skill Level */}
          <div className="space-y-3">
            <div className="space-y-1">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                01. Choose your skill level
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                We will order your 5 songs from easiest to hardest and pick a comfortable starting speed.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SKILL_LEVELS.map((opt) => {
                const selected = level === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setLevel(opt.value)}
                    aria-pressed={selected}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      selected
                        ? 'bg-blue-600/15 border-blue-500 text-white'
                        : 'bg-[#0C0F17] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{opt.label}</span>
                      {selected && <Check className="w-4 h-4 text-blue-400 shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{opt.summary}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Moods & Catalog Song Chips */}
          <div className="space-y-5 pt-2 border-t border-slate-800/80">
            <div className="space-y-1">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                02. Pick moods or pieces you enjoy
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Select as many moods and songs as you like, or leave blank for a balanced mix.
              </p>
            </div>

            {/* Mood chips */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-300">Moods</span>
              <div className="flex flex-wrap gap-2">
                {MOOD_OPTIONS.map((mood) => {
                  const selected = likedMoods.includes(mood.value);
                  return (
                    <button
                      key={mood.value}
                      type="button"
                      onClick={() => toggleMood(mood.value)}
                      aria-pressed={selected}
                      className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200'
                          : 'bg-[#0C0F17] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {mood.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Catalog song chips */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-300">Catalog songs</span>
              {catalogLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                  <span>Loading song catalog...</span>
                </div>
              ) : catalogError ? (
                <p className="text-xs text-red-300 bg-red-950/50 border border-red-800/80 rounded-lg px-3 py-2">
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
                        className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors text-left ${
                          selected
                            ? 'bg-blue-600/20 border-blue-500 text-blue-100'
                            : 'bg-[#0C0F17] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span className="font-semibold">{song.title}</span>
                        <span className="text-slate-500 mx-1.5" aria-hidden="true">·</span>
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
              className="text-xs sm:text-sm text-red-200 bg-red-950/60 border border-red-800/80 rounded-lg px-4 py-3"
            >
              {generateError}
            </div>
          )}

          {/* Step 3: Create my playlist CTA */}
          <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span className="text-xs text-slate-400">
              03. Your personalized 5-song learning path will be saved locally for instant return.
            </span>

            <button
              type="submit"
              disabled={isGenerating || catalogLoading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating playlist...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Create my playlist</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
