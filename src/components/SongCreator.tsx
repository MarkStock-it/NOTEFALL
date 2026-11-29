import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Tone from 'tone';
import { Play, Square, Plus, Minus, Trash2, ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { NoteEvent, SongData } from '../types/note';
import { isBlackKey, isLeftHandMidi, midiToNoteName } from '../utils/music';
import { pianoSynth } from '../audio/pianoSynth';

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

const CREATOR_MIDI_MIN = 36; // C2
const CREATOR_MIDI_MAX = 84; // C6
const ROW_HEIGHT = 20;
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

  const [snapBeats, setSnapBeats] = useState(0.5);
  const [defaultLengthBeats, setDefaultLengthBeats] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadBeat, setPlayheadBeat] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resizingState, setResizingState] = useState<{
    id: string;
    startBeat: number;
  } | null>(null);

  const isPlayingRef = useRef(false);
  const playheadBeatRef = useRef(0);
  const activePreviewIdsRef = useRef<Set<string>>(new Set());
  const justResizedRef = useRef(false);

  const midiRows = useMemo(() => {
    const rows: number[] = [];
    for (let m = CREATOR_MIDI_MAX; m >= CREATOR_MIDI_MIN; m--) {
      rows.push(m);
    }
    return rows;
  }, []);

  // Scroll vertically near Middle C (MIDI 60) on first mount
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const middleCIndex = CREATOR_MIDI_MAX - 60;
    const targetTop = Math.max(0, middleCIndex * ROW_HEIGHT - el.clientHeight * 0.45);
    el.scrollTop = targetTop;
  }, []);

  const stopPreview = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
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

      // Trigger notes crossed in (prevBeat, nextBeat]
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
      setPlayheadBeat(nextBeat);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, bpm, totalBeats, notes, stopPreview]);

  const handleTogglePreview = async () => {
    if (isPlaying) {
      stopPreview();
      return;
    }

    try {
      setErrorMsg(null);
      await Tone.start();
      await pianoSynth.ensureStarted();
    } catch {
      setErrorMsg('Unable to initialize audio playback in this browser.');
      return;
    }

    activePreviewIdsRef.current.clear();
    const startBeat = playheadBeatRef.current >= totalBeats - 0.05 ? 0 : playheadBeatRef.current;
    playheadBeatRef.current = startBeat;
    setPlayheadBeat(startBeat);

    // Trigger notes sitting right at startBeat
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
    const midi = CREATOR_MIDI_MAX - rowIdx;
    if (midi < CREATOR_MIDI_MIN || midi > CREATOR_MIDI_MAX) return;

    const rawBeat = x / BEAT_WIDTH;
    const snappedStart = Math.max(0, Math.min(totalBeats - snapBeats, Math.floor(rawBeat / snapBeats) * snapBeats));

    // Prevent exact duplicate overlap at same startBeat + midi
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

  // Drag right edge of note to resize duration
  useEffect(() => {
    if (!resizingState) return;

    const onPointerMove = (e: PointerEvent) => {
      const grid = gridRef.current;
      if (!grid) return;
      const rect = grid.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const targetEndBeat = snapValue(Math.max(resizingState.startBeat + snapBeats, x / BEAT_WIDTH));
      const clampedEnd = Math.min(totalBeats, targetEndBeat);
      const nextDuration = Math.max(snapBeats, Number((clampedEnd - resizingState.startBeat).toFixed(3)));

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
    setPlayheadBeat(beat);
    if (isPlayingRef.current) {
      activePreviewIdsRef.current.clear();
      pianoSynth.releaseAll();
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
      {/* Creator Toolbar */}
      <section className="bg-[#111520] border border-slate-800/90 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Song Title + BPM + Measures */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="Song title..."
              aria-label="Song title"
              className="px-3 py-1.5 rounded-lg bg-[#090B10] border border-slate-700/90 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 w-48 sm:w-56"
            />

            <div className="flex items-center gap-2 text-xs text-slate-300">
              <label htmlFor="bpm-input" className="text-slate-400">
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
                className="w-16 px-2 py-1.5 rounded-lg bg-[#090B10] border border-slate-700/90 font-mono text-xs text-white tabular-nums focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-300">
              <span className="text-slate-400">Bars</span>
              <button
                type="button"
                onClick={() => onTotalBeatsChange(Math.max(8, totalBeats - 4))}
                title="Remove 1 bar (4 beats)"
                className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums px-1.5 text-slate-100">
                {totalBeats / 4} ({totalSeconds.toFixed(1)}s)
              </span>
              <button
                type="button"
                onClick={() => onTotalBeatsChange(Math.min(128, totalBeats + 4))}
                title="Add 1 bar (4 beats)"
                className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTogglePreview()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isPlaying
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
              }`}
            >
              {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isPlaying ? 'Stop' : 'Preview'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopPreview();
                playheadBeatRef.current = 0;
                setPlayheadBeat(0);
              }}
              title="Reset preview playhead"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700/80"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onNotesChange(STARTER_COMPOSITION)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700/80 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Starter Idea</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopPreview();
                onNotesChange([]);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-red-950/70 hover:text-red-200 hover:border-red-800/80 text-slate-300 text-xs font-medium border border-slate-700/80 whitespace-nowrap shrink-0 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={handleExportToPlayer}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <span>Open in Player</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Snap & Note Length Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Snap</span>
              <div className="flex items-center gap-1 p-0.5 bg-[#090B10] border border-slate-800 rounded-lg">
                {SNAP_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSnapBeats(opt.value)}
                    className={`px-2 py-1 rounded-md font-mono transition-colors ${
                      snapBeats === opt.value
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-400">Note Length</span>
              <div className="flex items-center gap-1 p-0.5 bg-[#090B10] border border-slate-800 rounded-lg">
                {LENGTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDefaultLengthBeats(opt.value)}
                    className={`px-2 py-1 rounded-md font-mono transition-colors ${
                      defaultLengthBeats === opt.value
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <span className="text-slate-400">
            Click grid to add · Click note to remove · Drag right edge to resize ·{' '}
            <span className="font-mono tabular-nums text-slate-200">{notes.length} notes</span>
          </span>
        </div>

        {errorMsg && (
          <div className="text-xs text-red-300 bg-red-950/60 border border-red-800/80 rounded-lg px-3 py-2">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Piano Roll Editor */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-[340px] bg-[#0B0E15] border border-slate-800/90 rounded-xl overflow-auto relative select-none"
      >
        <div
          className="relative"
          style={{ width: `${72 + gridWidth}px`, height: `${28 + gridHeight}px` }}
        >
          {/* Top-Left Corner Spacer */}
          <div className="sticky top-0 left-0 z-30 w-[72px] h-7 bg-[#111520] border-b border-r border-slate-800 flex items-center justify-center text-[11px] font-mono text-slate-400">
            Pitch
          </div>

          {/* Sticky Beat Ruler */}
          <div
            onClick={handleRulerSeek}
            title="Click ruler to move playhead"
            className="sticky top-0 z-20 h-7 bg-[#111520] border-b border-slate-800 cursor-pointer"
            style={{ marginLeft: '72px', marginTop: '-28px', width: `${gridWidth}px` }}
          >
            {Array.from({ length: totalBeats }).map((_, beatIdx) => {
              const isBar = beatIdx % 4 === 0;
              return (
                <div
                  key={beatIdx}
                  className={`absolute top-0 bottom-0 border-l text-[10px] font-mono tabular-nums pl-1.5 flex items-center ${
                    isBar
                      ? 'border-slate-600 text-slate-200 font-semibold'
                      : 'border-slate-800/80 text-slate-500'
                  }`}
                  style={{ left: `${beatIdx * BEAT_WIDTH}px`, width: `${BEAT_WIDTH}px` }}
                >
                  {isBar ? `Bar ${beatIdx / 4 + 1}` : beatIdx + 1}
                </div>
              );
            })}

            {/* Playhead indicator triangle */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-red-500 pointer-events-none"
              style={{ left: `${playheadBeat * BEAT_WIDTH}px` }}
            />
          </div>

          {/* Left Sticky Piano Keys Column */}
          <div
            className="sticky left-0 z-10 w-[72px] bg-[#0F131D] border-r border-slate-800"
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
                  className={`w-full flex items-center justify-between px-2 border-b text-[10px] font-mono transition-colors ${
                    black
                      ? 'bg-slate-900 hover:bg-slate-800 text-slate-400 border-slate-800/80'
                      : isMiddleC
                      ? 'bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-200 font-semibold border-emerald-800/60'
                      : isC
                      ? 'bg-slate-800/70 hover:bg-slate-700 text-blue-200 font-semibold border-slate-700/80'
                      : 'bg-slate-800/45 hover:bg-slate-700/70 text-slate-300 border-slate-800/70'
                  }`}
                  style={{ height: `${ROW_HEIGHT}px` }}
                >
                  <span>{midiToNoteName(midi)}</span>
                  {isMiddleC && <span className="text-[9px] text-emerald-400 font-sans">Mid</span>}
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
                      ? 'bg-emerald-950/20 border-emerald-800/40'
                      : black
                      ? 'bg-[#080A0F] border-slate-800/60'
                      : 'bg-[#0D111A] border-slate-800/50'
                  }`}
                  style={{ top: `${rowIdx * ROW_HEIGHT}px`, height: `${ROW_HEIGHT}px` }}
                />
              );
            })}

            {/* Vertical Beat & Measure Lines */}
            {Array.from({ length: Math.floor(totalBeats / snapBeats) }).map((_, idx) => {
              const beat = idx * snapBeats;
              const isBar = Math.abs(beat % 4) < 0.001;
              const isWholeBeat = Math.abs(beat % 1) < 0.001;
              return (
                <div
                  key={idx}
                  className={`absolute top-0 bottom-0 pointer-events-none border-l ${
                    isBar
                      ? 'border-slate-600/80'
                      : isWholeBeat
                      ? 'border-slate-800'
                      : 'border-slate-800/35'
                  }`}
                  style={{ left: `${beat * BEAT_WIDTH}px` }}
                />
              );
            })}

            {/* Placed Notes */}
            {notes.map((note) => {
              const rowIdx = CREATOR_MIDI_MAX - note.midi;
              if (rowIdx < 0 || rowIdx >= midiRows.length) return null;
              const leftHand = isLeftHandMidi(note.midi);
              const leftPx = note.startBeat * BEAT_WIDTH;
              const widthPx = Math.max(12, note.durationBeats * BEAT_WIDTH - 2);

              return (
                <div
                  key={note.id}
                  onClick={(e) => handleRemoveNote(e, note.id)}
                  title={`${midiToNoteName(note.midi)} · ${note.durationBeats} beat(s) — Click to delete`}
                  className={`absolute rounded-sm border flex items-center justify-between pl-1.5 pr-0.5 text-[10px] font-mono font-semibold text-white cursor-pointer transition-colors ${
                    leftHand
                      ? 'bg-blue-500 hover:bg-blue-400 border-blue-300/70'
                      : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300/70'
                  }`}
                  style={{
                    top: `${rowIdx * ROW_HEIGHT + 2}px`,
                    left: `${leftPx + 1}px`,
                    width: `${widthPx}px`,
                    height: `${ROW_HEIGHT - 4}px`,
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
                    className="w-2 h-full cursor-ew-resize rounded-r-sm bg-black/25 hover:bg-white/40 shrink-0"
                  />
                </div>
              );
            })}

            {/* Live Playhead Vertical Line */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-red-500 pointer-events-none z-10"
              style={{ left: `${playheadBeat * BEAT_WIDTH}px` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
