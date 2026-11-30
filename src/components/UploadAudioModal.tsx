import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Cpu, FileAudio, Loader2, Music, Upload, X, Zap } from 'lucide-react';
import { SongData } from '../types/note';
import {
  detectWebGpuSupport,
  type GpuCapabilityInfo,
  transcribeAudioFile,
  type TranscriptionEngine,
  type TranscriptionMode,
  type TranscriptionProgress,
} from '../audio/transcriber';

interface UploadAudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSongLoaded: (song: SongData) => void;
}

const ACCEPTED_EXTENSIONS = '.mp3,.wav,.m4a,.mp4,.mov,.webm,.ogg,.flac,.aac,.m4v,.mkv,.mid,.midi';

const MODE_OPTIONS: Array<{
  id: TranscriptionMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'expressive',
    label: 'Expressive',
    hint: 'Preserves sustain pedal phrasing & soft (pp) emotion',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    hint: 'Natural dynamics & balanced sustain decay',
  },
  {
    id: 'clean',
    label: 'Clean',
    hint: 'Dry note endings without sustain-pedal extension',
  },
];

export const UploadAudioModal: React.FC<UploadAudioModalProps> = ({
  isOpen,
  onClose,
  onSongLoaded,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [engine, setEngine] = useState<TranscriptionEngine>('transkun-gpu');
  const [mode, setMode] = useState<TranscriptionMode>('expressive');
  const [gpuInfo, setGpuInfo] = useState<GpuCapabilityInfo | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<TranscriptionProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    detectWebGpuSupport().then((info) => {
      if (!cancelled) setGpuInfo(info);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop() || '';
    const allowed = [
      'mp3',
      'wav',
      'm4a',
      'mp4',
      'mov',
      'webm',
      'ogg',
      'flac',
      'aac',
      'm4v',
      'mkv',
      'avi',
      'mid',
      'midi',
    ];
    if (!allowed.includes(ext)) {
      setErrorMsg(
        'Unsupported file format. Please upload an audio/video file (.mp3, .wav, .m4a, .mp4, .mov, .webm) or .mid.'
      );
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setErrorMsg(null);
    setSelectedFileName(file.name);
    setIsProcessing(true);
    setProgress({ stage: 'decoding', percent: 2, message: 'Preparing file...' });

    try {
      const song = await transcribeAudioFile(
        file,
        setProgress,
        controller.signal,
        mode,
        engine
      );
      onSongLoaded(song);
      setIsProcessing(false);
      setProgress(null);
      setSelectedFileName(null);
      onClose();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMsg('Transcription cancelled.');
      } else {
        const message =
          err instanceof Error
            ? err.message
            : 'Could not transcribe this file. Please try another recording or a .mid file.';
        setErrorMsg(message);
      }
      setIsProcessing(false);
      setProgress(null);
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleCancelProcessing = () => {
    abortControllerRef.current?.abort();
  };

  const handleClose = () => {
    if (isProcessing) {
      abortControllerRef.current?.abort();
    }
    setErrorMsg(null);
    onClose();
  };

  const activeHint = MODE_OPTIONS.find((m) => m.id === mode)?.hint ?? '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--nf-line)] bg-[var(--nf-surface)] shadow-[0_50px_120px_-40px_rgba(56,189,248,0.55)] ring-1 ring-white/5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--nf-line)] bg-[var(--nf-surface)] px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileAudio className="w-5 h-5 text-[var(--nf-accent)] shrink-0" />
            <h2
              id="upload-modal-title"
              className="font-display text-lg font-semibold text-[var(--nf-ink)] truncate"
            >
              Analyze Video or Audio into Notes
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close upload dialog"
            className="p-1.5 rounded-lg text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)] hover:bg-[var(--nf-surface-2)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* GPU + Model Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-[var(--nf-ink-muted)]">Piano AI Engine</span>
              {gpuInfo && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium ${
                    gpuInfo.hasWebGpu
                      ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/70'
                      : 'bg-[var(--nf-surface-2)] text-[var(--nf-ink-muted)] border border-[var(--nf-line-strong)]'
                  }`}
                >
                  {gpuInfo.hasWebGpu ? (
                    <Zap className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Cpu className="w-3 h-3 text-[var(--nf-ink-muted)]" />
                  )}
                  <span className="truncate max-w-[200px]">
                    {gpuInfo.hasWebGpu ? 'WebGPU GPU Ready' : 'CPU WASM Mode'}
                  </span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setEngine('transkun-gpu')}
                className={`text-left p-2.5 rounded-lg border transition-colors disabled:opacity-60 ${
                  engine === 'transkun-gpu'
                    ? 'bg-blue-950/60 border-blue-500 text-[var(--nf-ink)]'
                    : 'bg-[var(--nf-bg)] border-[var(--nf-line)] text-[var(--nf-ink-muted)] hover:border-[var(--nf-line-strong)]'
                }`}
              >
                <div className="text-xs font-semibold flex items-center justify-between gap-1">
                  <span>Transkun V2 (GPU)</span>
                  <span className="text-[11px] font-mono text-emerald-400">Pro</span>
                </div>
                <p className="text-[11px] text-[var(--nf-ink-muted)] mt-0.5 leading-snug">
                  Dedicated grand-piano AI with sustain pedal &amp; velocity (~56 MB cached once)
                </p>
              </button>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setEngine('basic-pitch')}
                className={`text-left p-2.5 rounded-lg border transition-colors disabled:opacity-60 ${
                  engine === 'basic-pitch'
                    ? 'bg-blue-950/60 border-blue-500 text-[var(--nf-ink)]'
                    : 'bg-[var(--nf-bg)] border-[var(--nf-line)] text-[var(--nf-ink-muted)] hover:border-[var(--nf-line-strong)]'
                }`}
              >
                <div className="text-xs font-semibold flex items-center justify-between gap-1">
                  <span>BasicPitch (Fast)</span>
                  <span className="text-[11px] font-mono text-[var(--nf-ink-muted)]">Offline</span>
                </div>
                <p className="text-[11px] text-[var(--nf-ink-muted)] mt-0.5 leading-snug">
                  Built-in lightweight polyphonic model with zero download
                </p>
              </button>
            </div>
          </div>

          {/* Listening / Pedal Mode Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-[var(--nf-ink-muted)]">Pedal &amp; Sensitivity</span>
              <span className="text-[var(--nf-ink-muted)] truncate">{activeHint}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[var(--nf-bg)] border border-[var(--nf-line)]">
              {MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setMode(opt.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors text-center disabled:opacity-60 ${
                    mode === opt.id
                      ? 'bg-cyan-400 text-[#04121a] font-bold'
                      : 'text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)] hover:bg-[var(--nf-surface-2)]/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isProcessing) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (isProcessing) return;
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void handleFile(dropped);
            }}
            onClick={() => {
              if (!isProcessing) inputRef.current?.click();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={`rounded-xl border border-dashed p-6 text-center transition-colors ${
              isProcessing
                ? 'border-[var(--nf-line-strong)] bg-[var(--nf-bg-deep)]/50 cursor-default'
                : isDragging
                ? 'border-blue-400 bg-blue-500/10 cursor-pointer'
                : 'border-[var(--nf-line-strong)] hover:border-slate-500 bg-[var(--nf-bg)] cursor-pointer'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = '';
              }}
            />

            {!isProcessing ? (
              <div className="flex flex-col items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[var(--nf-surface-2)] border border-[var(--nf-line-strong)] flex items-center justify-center text-[var(--nf-accent)]">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[var(--nf-ink)]">
                    Drop a video or audio file here, or click to browse
                  </p>
                  <p className="text-xs text-[var(--nf-ink-muted)]">
                    MP4, MOV, WEBM, MP3, WAV, M4A (up to 10 min) · MIDI: .mid
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-sm font-medium text-[var(--nf-ink)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--nf-accent)]" />
                  <span className="truncate max-w-[320px]">{selectedFileName}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--nf-surface-2)] overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-[width] duration-200"
                    style={{ width: `${progress?.percent ?? 10}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[var(--nf-ink-muted)] font-mono tabular-nums gap-2">
                  <span className="font-sans truncate">{progress?.message ?? 'Processing...'}</span>
                  <span className="shrink-0">{progress?.percent ?? 0}%</span>
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-lg bg-red-950/60 border border-red-800/80 text-red-200 text-xs leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-between pt-1 text-xs text-[var(--nf-ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-[var(--nf-ink-muted)]" />
              <span>Already have MIDI? Drop any .mid file for instant loading.</span>
            </span>

            {isProcessing ? (
              <button
                type="button"
                onClick={handleCancelProcessing}
                className="px-3.5 py-2 rounded-lg bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink)] font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="px-3.5 py-2 rounded-lg bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink)] font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
