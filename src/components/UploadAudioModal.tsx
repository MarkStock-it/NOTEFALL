import React, { useRef, useState } from 'react';
import { AlertCircle, FileAudio, Loader2, Music, Upload, X } from 'lucide-react';
import { SongData } from '../types/note';
import { transcribeAudioFile, TranscriptionProgress } from '../audio/transcriber';

interface UploadAudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSongLoaded: (song: SongData) => void;
}

const ACCEPTED_EXTENSIONS = '.mp3,.wav,.m4a,.mp4,.mid,.midi';

export const UploadAudioModal: React.FC<UploadAudioModalProps> = ({
  isOpen,
  onClose,
  onSongLoaded,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<TranscriptionProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop() || '';
    const allowed = ['mp3', 'wav', 'm4a', 'mp4', 'mid', 'midi'];
    if (!allowed.includes(ext)) {
      setErrorMsg('Unsupported file format. Please upload an .mp3, .wav, .m4a, .mp4, or .mid file.');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setErrorMsg(null);
    setSelectedFileName(file.name);
    setIsProcessing(true);
    setProgress({ stage: 'decoding', percent: 2, message: 'Preparing file...' });

    try {
      const song = await transcribeAudioFile(file, setProgress, controller.signal);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#111520] border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <FileAudio className="w-5 h-5 text-blue-400 shrink-0" />
            <h2
              id="upload-modal-title"
              className="font-display text-lg font-semibold text-white"
            >
              Load Audio or MIDI into Player
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close upload dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            Works best on solo piano or clean instrumental recordings. Everything runs locally in your browser—files are never uploaded to a server.
          </p>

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
            className={`rounded-xl border border-dashed p-7 text-center transition-colors ${
              isProcessing
                ? 'border-slate-700 bg-slate-900/50 cursor-default'
                : isDragging
                ? 'border-blue-400 bg-blue-500/10 cursor-pointer'
                : 'border-slate-700 hover:border-slate-500 bg-[#0C0F17] cursor-pointer'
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
              <div className="flex flex-col items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-slate-800/90 border border-slate-700 flex items-center justify-center text-blue-400">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-100">
                    Drop a recording here, or click to choose a file
                  </p>
                  <p className="text-xs text-slate-400">
                    Audio/Video: MP3, WAV, M4A, MP4 (up to 5 min) · Fallback: MID / MIDI
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-sm font-medium text-slate-100">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                  <span className="truncate max-w-[320px]">{selectedFileName}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-[width] duration-200"
                    style={{ width: `${progress?.percent ?? 10}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
                  <span className="font-sans">{progress?.message ?? 'Processing...'}</span>
                  <span>{progress?.percent ?? 0}%</span>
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
          <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-slate-500" />
              <span>Already have MIDI? Drop any .mid file for instant loading.</span>
            </span>

            {isProcessing ? (
              <button
                type="button"
                onClick={handleCancelProcessing}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors whitespace-nowrap shrink-0"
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
