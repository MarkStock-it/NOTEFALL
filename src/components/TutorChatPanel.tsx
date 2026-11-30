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
      className="rounded-xl bg-white/[0.035] border border-white/10 flex flex-col overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40 transition-colors border-b border-white/10"
      >
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-cyan-300 shrink-0" />
          <span className="font-display text-sm font-semibold text-white truncate">
            Piano Tutor
          </span>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="flex flex-col p-3.5 gap-3">
          {!isCatalogSong ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              The AI piano tutor works on songs from your playlist or the NoteFall catalog.
            </p>
          ) : (
            <>
              {/* Messages list */}
              <div className="max-h-56 lg:max-h-64 overflow-y-auto space-y-2.5 pr-1">
                {messages.length === 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Ask anything about playing <span className="text-slate-200">{songTitle}</span>.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {STARTER_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void sendQuestion(q)}
                          className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-[#080B13] hover:bg-slate-800 border border-white/10 text-slate-300 transition-colors"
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
                          ? 'bg-blue-600/20 border border-blue-500/40 text-blue-100 ml-5'
                          : 'bg-[#080B13] border border-white/10 text-slate-200 mr-3'
                      }`}
                    >
                      {msg.content}
                    </div>
                  ))
                )}

                {isLoading && (
                  <div className="flex items-center gap-2 text-xs text-slate-400 px-2 py-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />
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
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#070A12] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  aria-label="Send question"
                  className="inline-flex items-center justify-center p-2 rounded-lg bg-gradient-to-r from-cyan-500 via-sky-500 to-violet-500 hover:brightness-110 disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white transition-colors shrink-0"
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
