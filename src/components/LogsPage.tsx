import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, RefreshCw } from 'lucide-react';
import { PromptLogEntry } from '../types/note';
import { fetchPromptLogs } from '../services/api';

export const LogsPage: React.FC = () => {
  const [logs, setLogs] = useState<PromptLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const entries = await fetchPromptLogs();
      setLogs(entries);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load prompt logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const successCount = logs.filter((l) => l.success).length;
  const failCount = logs.length - successCount;

  return (
    <div className="flex-1 overflow-y-auto py-4 sm:py-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--nf-accent)]/80">
              Diagnostics
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--nf-ink)]">
              AI Prompt Logs
            </h1>
            <p className="text-xs sm:text-sm text-[var(--nf-ink-muted)] mt-1 font-mono tabular-nums">
              {logs.length} calls · {successCount} succeeded · {failCount} failed · source:
              /server/logs/ai-prompts.jsonl
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink)] text-xs sm:text-sm font-medium border border-[var(--nf-line-strong)] transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="text-xs sm:text-sm text-red-200 bg-red-950/60 border border-red-800/80 rounded-lg px-4 py-3"
          >
            {errorMsg}
          </div>
        )}

        {loading && logs.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-[var(--nf-ink-muted)] py-8">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--nf-accent)]" />
            <span>Loading prompt logs...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="rounded-xl bg-[var(--nf-surface)] border border-[var(--nf-line)] p-8 text-center text-sm text-[var(--nf-ink-muted)]">
            No Gemini API calls logged yet. Create a playlist or ask the Piano Tutor a question to record entries.
          </div>
        ) : (
          <div className="space-y-3">
            {logs.map((entry, idx) => {
              const isExpanded = expandedIndex === idx;
              return (
                <div
                  key={`${entry.timestamp}-${idx}`}
                  className="rounded-xl bg-[var(--nf-surface)] border border-[var(--nf-line)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                    className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[var(--nf-surface-2)]/30 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-[var(--nf-ink-muted)] shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[var(--nf-ink-muted)] shrink-0" />
                      )}
                      <span className="font-mono text-xs font-semibold text-[var(--nf-ink)]">
                        {entry.endpoint}
                      </span>
                      <span className="text-[var(--nf-ink-muted)]" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-[var(--nf-ink-muted)]">{entry.model}</span>
                      <span className="text-[var(--nf-ink-muted)]" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-[var(--nf-ink-muted)] tabular-nums">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                      <span className="text-[var(--nf-ink-muted)]">{entry.latencyMs} ms</span>
                      <span
                        className={`px-2 py-0.5 rounded font-sans font-semibold ${
                          entry.success
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                            : 'bg-red-500/15 text-red-300 border border-red-500/40'
                        }`}
                      >
                        {entry.success ? 'Success' : 'Failed'}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-[var(--nf-line)] space-y-3 text-xs">
                      {entry.error && (
                        <div>
                          <div className="font-semibold text-red-300 mb-1">Error</div>
                          <pre className="p-3 rounded-lg bg-red-950/40 border border-red-800/60 text-red-200 whitespace-pre-wrap font-mono overflow-x-auto">
                            {entry.error}
                          </pre>
                        </div>
                      )}

                      <div>
                        <div className="font-semibold text-[var(--nf-ink-muted)] mb-1">System Prompt</div>
                        <pre className="p-3 rounded-lg bg-[var(--nf-bg)] border border-[var(--nf-line)] text-[var(--nf-ink-muted)] whitespace-pre-wrap font-mono overflow-x-auto">
                          {entry.systemPrompt}
                        </pre>
                      </div>

                      <div>
                        <div className="font-semibold text-[var(--nf-ink-muted)] mb-1">User Prompt</div>
                        <pre className="p-3 rounded-lg bg-[var(--nf-bg)] border border-[var(--nf-line)] text-[var(--nf-ink-muted)] whitespace-pre-wrap font-mono max-h-56 overflow-auto">
                          {entry.userPrompt}
                        </pre>
                      </div>

                      <div>
                        <div className="font-semibold text-[var(--nf-ink-muted)] mb-1">Response</div>
                        <pre className="p-3 rounded-lg bg-[var(--nf-bg)] border border-[var(--nf-line)] text-[var(--nf-ink)] whitespace-pre-wrap font-mono max-h-56 overflow-auto">
                          {entry.response ?? '(no response)'}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
