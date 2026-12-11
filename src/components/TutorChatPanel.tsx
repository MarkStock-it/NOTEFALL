import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, MessageSquare, Send } from 'lucide-react';
import { TutorMessage } from '../types/note';
import { askPianoTutor } from '../services/api';

interface TutorChatPanelProps {
  songId: string | undefined;
  songTitle: string;
  isCatalogSong: boolean;
}

const STARTER_QUESTIONS = [
  'What should I focus on first?',
  'How should I practice the left hand?',
];

export const TutorChatPanel: React.FC<TutorChatPanelProps> = ({
  songId,
  songTitle,
  isCatalogSong,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Reset chat when switching songs
  useEffect(() => {
    setMessages([]);
    setInput('');
    setErrorMsg(null);
  }, [songId, songTitle]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading || !songId || !isCatalogSong) return;

    const prevHistory = messages.slice(-6);
    const nextMessages: TutorMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const reply = await askPianoTutor({
        songId,
        question: trimmed,
        history: prevHistory,
      });
      setMessages((curr) => [...curr, { role: 'assistant', content: reply }]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not reach the piano tutor right now. Please try again.';
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <section
      aria-label="Piano Tutor Chat"
      className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--nf-stage-line)] bg-[var(--nf-surface)]"
    >
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[var(--nf-surface-2)]/40 transition-colors border-b border-[var(--nf-line)]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-[var(--nf-accent)] shrink-0" />
          <span className="font-display text-sm font-semibold text-[var(--nf-ink)] truncate">
            Piano Tutor
          </span>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-[var(--nf-ink-muted)] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[var(--nf-ink-muted)] shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="flex flex-col p-3.5 gap-3">
          {!isCatalogSong ? (
            <p className="text-xs text-[var(--nf-ink-muted)] leading-relaxed">
              The AI piano tutor works on songs from your playlist or the NoteFall catalog.
            </p>
          ) : (
            <>
              {/* Messages list */}
              <div className="max-h-40 space-y-2.5 overflow-y-auto pr-1 xl:max-h-56">
                {messages.length === 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-[var(--nf-ink-muted)] leading-relaxed">
                      Ask anything about playing <span className="text-[var(--nf-ink)]">{songTitle}</span>.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {STARTER_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void sendQuestion(q)}
                          className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-[var(--nf-bg)] hover:bg-[var(--nf-surface-2)] border border-[var(--nf-line)] text-[var(--nf-ink-muted)] transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[var(--nf-accent-soft)] border border-[var(--nf-accent)]/40 text-[var(--nf-ink)] ml-5'
                          : 'bg-[var(--nf-bg)] border border-[var(--nf-line)] text-[var(--nf-ink)] mr-3'
                      }`}
                    >
                      {msg.content}
                    </div>
                  ))
                )}

                {isLoading && (
                  <div className="flex items-center gap-2 text-xs text-[var(--nf-ink-muted)] px-2 py-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--nf-accent)]" />
                    <span>Tutor is thinking...</span>
                  </div>
                )}

                <div ref={endRef} />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="text-xs text-red-200 bg-red-950/60 border border-red-800/80 rounded-lg px-3 py-2"
                >
                  {errorMsg}
                </div>
              )}

              {/* Input form */}
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={500}
                  disabled={isLoading}
                  placeholder="Ask about rhythm, tempo, hands..."
                  aria-label="Ask the piano tutor a question"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[var(--nf-bg)] border border-[var(--nf-line)] text-xs text-[var(--nf-ink)] placeholder:text-[var(--nf-ink-muted)] focus:outline-none focus:border-[var(--nf-accent)]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  aria-label="Send question"
                  className="nf-btn p-2 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </section>
  );
};
