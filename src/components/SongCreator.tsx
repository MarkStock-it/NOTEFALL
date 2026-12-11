import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Tone from 'tone';
import {
  Play,
  Square,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Upload,
  CheckCircle2,
} from 'lucide-react';
import { NoteEvent, SongData } from '../types/note';
import { isBlackKey, isLeftHandMidi, MIDI_MAX, MIDI_MIN, midiToNoteName } from '../utils/music';
import { pianoSynth } from '../audio/pianoSynth';
import { UploadAudioModal } from './UploadAudioModal';

export interface ComposerNote {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
}

interface SongCreatorProps {
  title: string;
  bpm: number;
  totalBeats: number;
  notes: ComposerNote[];
  onTitleChange: (title: string) => void;
  onBpmChange: (bpm: number) => void;
  onTotalBeatsChange: (beats: number) => void;
  onNotesChange: (notes: ComposerNote[]) => void;
  onSendToPlayer: (song: SongData) => void;
}

const ROW_HEIGHT = 18;
const BEAT_WIDTH = 56; // pixels per quarter-note beat

const SNAP_OPTIONS = [
  { label: '1/1', value: 1 },
  { label: '1/2', value: 0.5 },
  { label: '1/4', value: 0.25 },
];

const LENGTH_OPTIONS = [
  { label: '1/4', value: 0.25 },
  { label: '1/2', value: 0.5 },
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '4', value: 4 },
];

const STARTER_COMPOSITION: ComposerNote[] = [
  { id: 's1', midi: 48, startBeat: 0, durationBeats: 4, velocity: 0.72 },
  { id: 's2', midi: 55, startBeat: 0.5, durationBeats: 3.5, velocity: 0.65 },
  { id: 's3', midi: 64, startBeat: 0, durationBeats: 1, velocity: 0.82 },
  { id: 's4', midi: 67, startBeat: 1, durationBeats: 1, velocity: 0.85 },
  { id: 's5', midi: 72, startBeat: 2, durationBeats: 2, velocity: 0.88 },
  { id: 's6', midi: 45, startBeat: 4, durationBeats: 4, velocity: 0.74 },
  { id: 's7', midi: 52, startBeat: 4.5, durationBeats: 3.5, velocity: 0.66 },
  { id: 's8', midi: 69, startBeat: 4, durationBeats: 1.5, velocity: 0.84 },
  { id: 's9', midi: 67, startBeat: 5.5, durationBeats: 1, velocity: 0.8 },
  { id: 's10', midi: 64, startBeat: 6.5, durationBeats: 1.5, velocity: 0.78 },
  { id: 's11', midi: 41, startBeat: 8, durationBeats: 4, velocity: 0.74 },
  { id: 's12', midi: 48, startBeat: 8.5, durationBeats: 3.5, velocity: 0.68 },
  { id: 's13', midi: 65, startBeat: 8, durationBeats: 1, velocity: 0.84 },
  { id: 's14', midi: 69, startBeat: 9, durationBeats: 1, velocity: 0.86 },
  { id: 's15', midi: 72, startBeat: 10, durationBeats: 2, velocity: 0.88 },
  { id: 's16', midi: 43, startBeat: 12, durationBeats: 4, velocity: 0.76 },
  { id: 's17', midi: 55, startBeat: 12.5, durationBeats: 3.5, velocity: 0.68 },
  { id: 's18', midi: 71, startBeat: 12, durationBeats: 1.5, velocity: 0.85 },
  { id: 's19', midi: 67, startBeat: 13.5, durationBeats: 1, velocity: 0.8 },
  { id: 's20', midi: 62, startBeat: 14.5, durationBeats: 1.5, velocity: 0.78 },
];

export const SongCreator: React.FC<SongCreatorProps> = ({
  title,
  bpm,
  totalBeats,
  notes,
  onTitleChange,
  onBpmChange,
  onTotalBeatsChange,
  onNotesChange,
  onSendToPlayer,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const playheadRulerRef = useRef<HTMLDivElement>(null);
  const playheadGridRef = useRef<HTMLDivElement>(null);

  const [snapBeats, setSnapBeats] = useState(0.5);
  const [defaultLengthBeats, setDefaultLengthBeats] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadBeat, setPlayheadBeat] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importBanner, setImportBanner] = useState<string | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [resizingState, setResizingState] = useState<{
    id: string;
    startBeat: number;
  } | null>(null);

  const isPlayingRef = useRef(false);
  const playheadBeatRef = useRef(0);
  const activePreviewIdsRef = useRef<Set<string>>(new Set());
  const justResizedRef = useRef(false);

  const syncPlayheadDom = useCallback((beat: number) => {
    const leftPx = `${beat * BEAT_WIDTH}px`;
    if (playheadRulerRef.current) {
      playheadRulerRef.current.style.left = leftPx;
    }
    if (playheadGridRef.current) {
      playheadGridRef.current.style.left = leftPx;
    }
  }, []);

  const midiRows = useMemo(() => {
    const rows: number[] = [];
    for (let m = MIDI_MAX; m >= MIDI_MIN; m--) {
      rows.push(m);
    }
    return rows;
  }, []);

  const scrollToMidi = useCallback((targetMidi: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const rowIndex = MIDI_MAX - Math.min(MIDI_MAX, Math.max(MIDI_MIN, targetMidi));
    const targetTop = Math.max(0, rowIndex * ROW_HEIGHT - el.clientHeight * 0.45);
    el.scrollTop = targetTop;
  }, []);

  // Scroll vertically near Middle C (MIDI 60) and preload grand piano samples on first mount
  useEffect(() => {
    scrollToMidi(60);
    pianoSynth.preload();
  }, [scrollToMidi]);

  const stopPreview = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    setPlayheadBeat(playheadBeatRef.current);
    activePreviewIdsRef.current.clear();
    pianoSynth.releaseAll();
  }, []);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      isPlayingRef.current = false;
      pianoSynth.releaseAll();
    };
  }, []);

  // Preview playback loop in beats
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastMs = performance.now();

    const step = (nowMs: number) => {
      if (!isPlayingRef.current) return;
      const dtSec = Math.min(Math.max((nowMs - lastMs) / 1000, 0), 0.1);
      lastMs = nowMs;

      const prevBeat = playheadBeatRef.current;
      const beatsPerSec = bpm / 60;
      const nextBeat = prevBeat + dtSec * beatsPerSec;

      if (nextBeat >= totalBeats) {
        playheadBeatRef.current = 0;
        syncPlayheadDom(0);
        setPlayheadBeat(0);
        stopPreview();
        return;
      }

      // Release finished notes
      for (const id of Array.from(activePreviewIdsRef.current)) {
        const note = notes.find((n) => n.id === id);
        if (!note || nextBeat >= note.startBeat + note.durationBeats) {
          activePreviewIdsRef.current.delete(id);
          if (note) pianoSynth.noteOff(note.midi);
        }
      }

      // Trigger notes crossed in [prevBeat, nextBeat]
      for (const note of notes) {
        if (
          !activePreviewIdsRef.current.has(note.id) &&
          note.startBeat >= prevBeat &&
          note.startBeat <= nextBeat &&
          nextBeat < note.startBeat + note.durationBeats
        ) {
          activePreviewIdsRef.current.add(note.id);
          pianoSynth.noteOn(note.midi, note.velocity);
        }
      }

      playheadBeatRef.current = nextBeat;
      syncPlayheadDom(nextBeat);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, bpm, totalBeats, notes, stopPreview, syncPlayheadDom]);

  const handleTogglePreview = async () => {
    if (isPlaying) {
      stopPreview();
      return;
    }

    try {
      setErrorMsg(null);
      await Tone.start();
      await pianoSynth.ensureStarted(true);
    } catch {
      setErrorMsg('Unable to initialize audio playback in this browser.');
      return;
    }

    activePreviewIdsRef.current.clear();
    const startBeat = playheadBeatRef.current >= totalBeats - 0.05 ? 0 : playheadBeatRef.current;
    playheadBeatRef.current = startBeat;
    setPlayheadBeat(startBeat);

    for (const note of notes) {
      if (note.startBeat >= startBeat - 0.04 && note.startBeat <= startBeat + 0.01) {
        activePreviewIdsRef.current.add(note.id);
        pianoSynth.noteOn(note.midi, note.velocity);
      }
    }

    isPlayingRef.current = true;
    setIsPlaying(true);
  };

  const snapValue = (val: number) => Math.round(val / snapBeats) * snapBeats;

  const handleGridClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (resizingState || justResizedRef.current) return;
    const grid = gridRef.current;
    if (!grid) return;

    const rect = grid.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const rowIdx = Math.floor(y / ROW_HEIGHT);
    const midi = MIDI_MAX - rowIdx;
    if (midi < MIDI_MIN || midi > MIDI_MAX) return;

    const rawBeat = x / BEAT_WIDTH;
    const snappedStart = Math.max(
      0,
      Math.min(totalBeats - snapBeats, Math.floor(rawBeat / snapBeats) * snapBeats)
    );

    const existing = notes.find(
      (n) => n.midi === midi && Math.abs(n.startBeat - snappedStart) < 0.01
    );
    if (existing) return;

    const maxAllowedDur = Math.max(snapBeats, totalBeats - snappedStart);
    const durationBeats = Math.min(defaultLengthBeats, maxAllowedDur);

    const newNote: ComposerNote = {
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      midi,
      startBeat: Number(snappedStart.toFixed(3)),
      durationBeats: Number(durationBeats.toFixed(3)),
      velocity: 0.8,
    };

    onNotesChange([...notes, newNote]);

    try {
      await Tone.start();
      await pianoSynth.ensureStarted();
      pianoSynth.triggerShortNote(midi, 0.25, 0.8);
    } catch {
      // Audition silently fails if browser blocks before Play
    }
  };

  const handleRemoveNote = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    onNotesChange(notes.filter((n) => n.id !== id));
  };

  useEffect(() => {
    if (!resizingState) return;

    const onPointerMove = (e: PointerEvent) => {
      const grid = gridRef.current;
      if (!grid) return;
      const rect = grid.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const targetEndBeat = snapValue(Math.max(resizingState.startBeat + snapBeats, x / BEAT_WIDTH));
      const clampedEnd = Math.min(totalBeats, targetEndBeat);
      const nextDuration = Math.max(
        snapBeats,
        Number((clampedEnd - resizingState.startBeat).toFixed(3))
      );

      onNotesChange(
        notes.map((n) => (n.id === resizingState.id ? { ...n, durationBeats: nextDuration } : n))
      );
    };

    const onPointerUp = () => {
      justResizedRef.current = true;
      setTimeout(() => {
        justResizedRef.current = false;
      }, 60);
      setResizingState(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [resizingState, notes, onNotesChange, snapBeats, totalBeats]);

  const handleAuditionKey = async (midi: number) => {
    try {
      await Tone.start();
      await pianoSynth.ensureStarted();
      pianoSynth.triggerShortNote(midi, 0.3, 0.82);
    } catch {
      // Ignore if audio context not unlocked yet
    }
  };

  const handleRulerSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const beat = Math.max(0, Math.min(totalBeats, snapValue(x / BEAT_WIDTH)));
    playheadBeatRef.current = beat;
    syncPlayheadDom(beat);
    setPlayheadBeat(beat);
    if (isPlayingRef.current) {
      activePreviewIdsRef.current.clear();
      pianoSynth.releaseAll();
    }
  };

  const handleAnalyzedSongLoaded = (song: SongData) => {
    stopPreview();
    playheadBeatRef.current = 0;
    syncPlayheadDom(0);
    setPlayheadBeat(0);

    const targetBpm = song.tempoBpm
      ? Math.min(200, Math.max(50, Math.round(song.tempoBpm)))
      : bpm;
    if (song.tempoBpm) {
      onBpmChange(targetBpm);
    }

    const beatsPerSec = targetBpm / 60;
    const converted: ComposerNote[] = song.notes.map((n, idx) => ({
      id: `imp-${Date.now()}-${idx}`,
      midi: Math.min(MIDI_MAX, Math.max(MIDI_MIN, Math.round(n.midi))),
      startBeat: Math.max(0, Number((n.start * beatsPerSec).toFixed(3))),
      durationBeats: Math.max(0.15, Number((n.duration * beatsPerSec).toFixed(3))),
      velocity: n.velocity,
    }));

    const maxBeatEnd = converted.reduce(
      (max, n) => Math.max(max, n.startBeat + n.durationBeats),
      16
    );
    const nextTotalBeats = Math.min(1200, Math.max(16, Math.ceil(maxBeatEnd / 4) * 4));

    onTitleChange(song.title);
    onTotalBeatsChange(nextTotalBeats);
    onNotesChange(converted);
    setErrorMsg(null);
    const tempoLabel = song.tempoBpm ? ` (~${targetBpm} BPM)` : '';
    setImportBanner(
      `Analyzed ${converted.length} notes${tempoLabel} from "${song.title}". Edit notes below or open directly in the Player.`
    );

    if (converted.length > 0) {
      const avgMidi = Math.round(
        converted.reduce((sum, n) => sum + n.midi, 0) / converted.length
      );
      setTimeout(() => scrollToMidi(avgMidi), 30);
    }
  };

  const handleExportToPlayer = () => {
    if (notes.length === 0) {
      setErrorMsg('Add at least one note on the grid before opening in the visualizer.');
      return;
    }

    stopPreview();
    const secPerBeat = 60 / bpm;
    const convertedNotes: NoteEvent[] = notes
      .map((n) => ({
        midi: n.midi,
        start: Number((n.startBeat * secPerBeat).toFixed(3)),
        duration: Number(Math.max(0.08, n.durationBeats * secPerBeat).toFixed(3)),
        velocity: n.velocity,
      }))
      .sort((a, b) => a.start - b.start || a.midi - b.midi);

    const maxEnd = convertedNotes.reduce((max, n) => Math.max(max, n.start + n.duration), 0);

    onSendToPlayer({
      id: `custom-${Date.now()}`,
      title: title.trim() || 'Untitled Piano Piece',
      notes: convertedNotes,
      duration: Number(Math.max(2, maxEnd + 0.6).toFixed(2)),
    });
  };

  const gridWidth = totalBeats * BEAT_WIDTH;
  const gridHeight = midiRows.length * ROW_HEIGHT;
  const secPerBeat = 60 / bpm;
  const totalSeconds = totalBeats * secPerBeat;

  return (
    <div className="flex flex-col flex-1 gap-4 min-h-0">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--nf-line)] pb-4">
        <div>
          <p className="nf-eyebrow">Song creator</p>
          <h1 className="nf-title mt-2 text-[var(--nf-ink)]">Write a bar. Hear it back.</h1>
        </div>
        <p className="max-w-[42ch] text-sm leading-relaxed text-[var(--nf-ink-muted)]">
          Click the grid to place a note. Drag its edge to hold it longer. Upload a
          recording, and NoteFall will write the notes for you.
        </p>
      </header>

      {/* Creator Toolbar */}
      <section className="bg-[var(--nf-surface)] border border-[var(--nf-line)] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Song Title + BPM + Measures */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="Song title..."
              aria-label="Song title"
              className="px-3 py-1.5 rounded-lg bg-[var(--nf-bg)] border border-[var(--nf-line-strong)] text-sm font-medium text-[var(--nf-ink)] placeholder:text-[var(--nf-ink-muted)] focus:outline-none focus:border-[var(--nf-accent)] w-44 sm:w-52"
            />

            <div className="flex items-center gap-2 text-xs text-[var(--nf-ink-muted)]">
              <label htmlFor="bpm-input" className="text-[var(--nf-ink-muted)]">
                BPM
              </label>
              <input
                id="bpm-input"
                type="number"
                min={50}
                max={200}
                value={bpm}
                onChange={(e) =>
                  onBpmChange(Math.min(200, Math.max(50, Number(e.target.value) || 110)))
                }
                className="w-16 px-2 py-1.5 rounded-lg bg-[var(--nf-bg)] border border-[var(--nf-line-strong)] font-mono text-xs text-[var(--nf-ink)] tabular-nums focus:outline-none focus:border-[var(--nf-accent)]"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs text-[var(--nf-ink-muted)]">
              <span className="text-[var(--nf-ink-muted)]">Bars</span>
              <button
                type="button"
                onClick={() => onTotalBeatsChange(Math.max(8, totalBeats - 4))}
                title="Remove 1 bar (4 beats)"
                className="p-1.5 rounded-md bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink)] border border-[var(--nf-line-strong)]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums px-1.5 text-[var(--nf-ink)]">
                {totalBeats / 4} ({totalSeconds.toFixed(1)}s)
              </span>
              <button
                type="button"
                onClick={() => onTotalBeatsChange(Math.min(1200, totalBeats + 4))}
                title="Add 1 bar (4 beats)"
                className="p-1.5 rounded-md bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink)] border border-[var(--nf-line-strong)]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Video / Audio</span>
            </button>

            <button
              type="button"
              onClick={() => void handleTogglePreview()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isPlaying
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink)] border border-[var(--nf-line-strong)]'
              }`}
            >
              {isPlaying ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>{isPlaying ? 'Stop' : 'Preview'}</span>
            </button>

              <button
              type="button"
              onClick={() => {
                stopPreview();
                playheadBeatRef.current = 0;
                syncPlayheadDom(0);
                setPlayheadBeat(0);
              }}
              title="Reset preview playhead"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink-muted)] text-xs border border-[var(--nf-line-strong)]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setImportBanner(null);
                onTotalBeatsChange(16);
                onNotesChange(STARTER_COMPOSITION);
                scrollToMidi(60);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink)] text-xs font-medium border border-[var(--nf-line-strong)] whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Starter Idea</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopPreview();
                setImportBanner(null);
                onNotesChange([]);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--nf-surface-2)] hover:bg-red-950/70 hover:text-red-200 hover:border-red-800/80 text-[var(--nf-ink-muted)] text-xs font-medium border border-[var(--nf-line-strong)] whitespace-nowrap shrink-0 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={handleExportToPlayer}
              className="nf-btn px-4 py-2 text-xs whitespace-nowrap shrink-0"
            >
              <span>Open in Player</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Snap & Note Length Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--nf-line)] text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[var(--nf-ink-muted)]">Snap</span>
              <div className="flex items-center gap-1 p-0.5 bg-[var(--nf-bg)] border border-[var(--nf-line)] rounded-lg">
                {SNAP_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSnapBeats(opt.value)}
                    className={`px-2 py-1 rounded-md font-mono transition-colors ${
                      snapBeats === opt.value
                        ? 'bg-cyan-400 text-[#04121a] font-bold'
                        : 'text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[var(--nf-ink-muted)]">Note Length</span>
              <div className="flex items-center gap-1 p-0.5 bg-[var(--nf-bg)] border border-[var(--nf-line)] rounded-lg">
                {LENGTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDefaultLengthBeats(opt.value)}
                    className={`px-2 py-1 rounded-md font-mono transition-colors ${
                      defaultLengthBeats === opt.value
                        ? 'bg-emerald-700 text-white font-semibold'
                        : 'text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <span className="text-[var(--nf-ink-muted)]">
            Click grid to add · Click note to remove · Drag right edge to resize ·{' '}
            <span className="font-mono tabular-nums text-[var(--nf-ink)]">{notes.length} notes</span>
          </span>
        </div>

        {importBanner && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{importBanner}</span>
            </div>
            <button
              type="button"
              onClick={handleExportToPlayer}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold whitespace-nowrap shrink-0"
            >
              <span>Play in Visualizer</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="text-xs text-red-800 bg-red-50 border border-red-300 rounded-lg px-3 py-2">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Piano Roll Editor (Full 88-key range A0-C8) */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-[340px] w-fit max-w-full self-start bg-[var(--nf-bg)] border border-[var(--nf-line)] rounded-xl overflow-auto relative select-none"
      >
        <div
          className="relative"
          style={{ width: `${72 + gridWidth}px`, height: `${28 + gridHeight}px` }}
        >
          {/* Top-Left Corner Spacer */}
          <div className="sticky top-0 left-0 z-30 w-[72px] h-7 bg-[var(--nf-surface)] border-b border-r border-[var(--nf-line)] flex items-center justify-center text-[11px] font-mono text-[var(--nf-ink-muted)]">
            Pitch
          </div>

          {/* Sticky Beat Ruler */}
          <div
            onClick={handleRulerSeek}
            title="Click ruler to move playhead"
            className="sticky top-0 z-20 h-7 bg-[var(--nf-surface)] border-b border-[var(--nf-line)] cursor-pointer"
            style={{ marginLeft: '72px', marginTop: '-28px', width: `${gridWidth}px` }}
          >
            {Array.from({ length: totalBeats }).map((_, beatIdx) => {
              const isBar = beatIdx % 4 === 0;
              return (
                <div
                  key={beatIdx}
                  className={`absolute top-0 bottom-0 border-l text-[11px] font-mono tabular-nums pl-1.5 flex items-center ${
                    isBar
                      ? 'border-slate-600 text-[var(--nf-ink)] font-semibold'
                      : 'border-[var(--nf-line)] text-[var(--nf-ink-muted)]'
                  }`}
                  style={{ left: `${beatIdx * BEAT_WIDTH}px`, width: `${BEAT_WIDTH}px` }}
                >
                  {isBar ? `Bar ${beatIdx / 4 + 1}` : beatIdx + 1}
                </div>
              );
            })}

            {/* Playhead indicator */}
            <div
              ref={playheadRulerRef}
              className="absolute top-0 bottom-0 w-px bg-[var(--nf-accent)] pointer-events-none"
              style={{ left: `${playheadBeat * BEAT_WIDTH}px` }}
            />
          </div>

          {/* Left Sticky Piano Keys Column */}
          <div
            className="sticky left-0 z-10 w-[72px] bg-[var(--nf-surface-2)] border-r border-[var(--nf-line)]"
            style={{ height: `${gridHeight}px` }}
          >
            {midiRows.map((midi) => {
              const black = isBlackKey(midi);
              const isC = midi % 12 === 0;
              const isMiddleC = midi === 60;
              return (
                <button
                  key={midi}
                  type="button"
                  onClick={() => void handleAuditionKey(midi)}
                  className={`w-full flex items-center justify-between px-2 border-b text-[11px] font-mono transition-colors ${
                    black
                      ? 'bg-[var(--nf-bg-deep)] hover:bg-[var(--nf-surface-2)] text-[var(--nf-ink-muted)] border-[var(--nf-line)]'
                      : isMiddleC
                      ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-semibold border-emerald-300'
                      : isC
                      ? 'bg-[var(--nf-surface-2)]/70 hover:bg-[var(--nf-line)] text-[var(--nf-accent)] font-semibold border-[var(--nf-line-strong)]'
                      : 'bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink-muted)] border-[var(--nf-line)]'
                  }`}
                  style={{ height: `${ROW_HEIGHT}px` }}
                >
                  <span>{midiToNoteName(midi)}</span>
                  {isMiddleC && <span className="text-[11px] text-emerald-700 font-sans">Mid</span>}
                </button>
              );
            })}
          </div>

          {/* Piano Roll Note Grid */}
          <div
            ref={gridRef}
            onClick={(e) => void handleGridClick(e)}
            className="relative cursor-crosshair"
            style={{
              marginLeft: '72px',
              marginTop: `-${gridHeight}px`,
              width: `${gridWidth}px`,
              height: `${gridHeight}px`,
            }}
          >
            {/* Horizontal Pitch Rows */}
            {midiRows.map((midi, rowIdx) => {
              const black = isBlackKey(midi);
              const isMiddleC = midi === 60;
              return (
                <div
                  key={midi}
                  className={`absolute left-0 right-0 border-b ${
                    isMiddleC
                      ? 'bg-emerald-50 border-emerald-300'
                      : black
                      ? 'bg-[var(--nf-bg-deep)] border-[var(--nf-line)]'
                      : 'bg-[var(--nf-surface)] border-[var(--nf-line)]'
                  }`}
                  style={{ top: `${rowIdx * ROW_HEIGHT}px`, height: `${ROW_HEIGHT}px` }}
                />
              );
            })}

            {/* Vertical Beat, Snap & Measure Lines (CSS gradient for O(1) DOM cost) */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage: [
                  `repeating-linear-gradient(to right, rgba(27, 24, 19, 0.38) 0, rgba(27, 24, 19, 0.38) 1px, transparent 1px, transparent ${BEAT_WIDTH * 4}px)`,
                  `repeating-linear-gradient(to right, rgba(27, 24, 19, 0.16) 0, rgba(27, 24, 19, 0.16) 1px, transparent 1px, transparent ${BEAT_WIDTH}px)`,
                  `repeating-linear-gradient(to right, rgba(27, 24, 19, 0.07) 0, rgba(27, 24, 19, 0.07) 1px, transparent 1px, transparent ${BEAT_WIDTH * snapBeats}px)`,
                ].join(', '),
              }}
            />

            {/* Placed Notes */}
            {notes.map((note) => {
              const rowIdx = MIDI_MAX - note.midi;
              if (rowIdx < 0 || rowIdx >= midiRows.length) return null;
              const leftHand = isLeftHandMidi(note.midi);
              const leftPx = note.startBeat * BEAT_WIDTH;
              const widthPx = Math.max(12, note.durationBeats * BEAT_WIDTH - 2);

              return (
                <div
                  key={note.id}
                  onClick={(e) => handleRemoveNote(e, note.id)}
                  title={`${midiToNoteName(note.midi)} · ${note.durationBeats} beat(s) — Click to delete`}
                  className={`absolute rounded-sm border flex items-center justify-between pl-1.5 pr-0.5 text-[11px] font-mono font-semibold text-[var(--nf-ink)] cursor-pointer transition-colors ${
                    leftHand
                      ? 'bg-blue-500 hover:bg-blue-400 border-blue-300/70'
                      : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300/70'
                  }`}
                  style={{
                    top: `${rowIdx * ROW_HEIGHT + 1}px`,
                    left: `${leftPx + 1}px`,
                    width: `${widthPx}px`,
                    height: `${ROW_HEIGHT - 2}px`,
                  }}
                >
                  <span className="truncate pointer-events-none">{midiToNoteName(note.midi)}</span>
                  <span
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setResizingState({ id: note.id, startBeat: note.startBeat });
                    }}
                    onClick={(e) => e.stopPropagation()}
                    title="Drag to resize note duration"
                    className="w-2 h-full cursor-ew-resize rounded-r-sm bg-black/20 hover:bg-[var(--nf-accent)]/50 shrink-0"
                  />
                </div>
              );
            })}

            {/* Live Playhead Vertical Line */}
            <div
              ref={playheadGridRef}
              className="absolute top-0 bottom-0 w-px bg-[var(--nf-accent)] pointer-events-none z-10"
              style={{ left: `${playheadBeat * BEAT_WIDTH}px` }}
            />
          </div>
        </div>
      </div>

      <UploadAudioModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSongLoaded={handleAnalyzedSongLoaded}
      />
    </div>
  );
};
