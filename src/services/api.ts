import {
  CachedPlaylist,
  CatalogSongMeta,
  NoteEvent,
  PlaylistItem,
  PromptLogEntry,
  SkillLevel,
  SongData,
  TutorMessage,
} from '../types/note';

interface ApiSongResponse {
  song: {
    id: string;
    title: string;
    composer: string;
    difficulty: 'beginner' | 'easy' | 'intermediate';
    mood: string;
    tempoBpm: number;
    durationSec: number;
    notes: NoteEvent[];
  };
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function fetchCatalog(): Promise<CatalogSongMeta[]> {
  const res = await fetch('/api/catalog');
  const data = await parseJsonOrThrow<{ songs: CatalogSongMeta[] }>(res);
  return data.songs;
}

export async function fetchSongById(id: string): Promise<SongData> {
  const res = await fetch(`/api/songs/${encodeURIComponent(id)}`);
  const data = await parseJsonOrThrow<ApiSongResponse>(res);
  const s = data.song;
  const maxEnd = s.notes.reduce((max, n) => Math.max(max, n.start + n.duration), 0);
  return {
    id: s.id,
    title: s.title,
    composer: s.composer,
    difficulty: s.difficulty,
    mood: s.mood,
    tempoBpm: s.tempoBpm,
    durationSec: s.durationSec,
    notes: s.notes,
    duration: Number(Math.max(s.durationSec, maxEnd + 0.4).toFixed(2)),
  };
}

export async function generatePlaylist(params: {
  level: SkillLevel;
  likedSongIds: string[];
  likedMoods: string[];
}): Promise<CachedPlaylist> {
  const res = await fetch('/api/playlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonOrThrow<{
    playlist: PlaylistItem[];
    fallback: boolean;
    notice: string | null;
  }>(res);

  return {
    ...params,
    playlist: data.playlist,
    fallback: Boolean(data.fallback),
    notice: data.notice ?? null,
    createdAt: new Date().toISOString(),
  };
}

export async function askPianoTutor(params: {
  songId: string;
  question: string;
  history: TutorMessage[];
}): Promise<string> {
  const res = await fetch('/api/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      songId: params.songId,
      question: params.question,
      history: params.history.slice(-6),
    }),
  });
  const data = await parseJsonOrThrow<{ reply: string }>(res);
  return data.reply;
}

export async function fetchPromptLogs(): Promise<PromptLogEntry[]> {
  const res = await fetch('/api/logs');
  const data = await parseJsonOrThrow<{ logs: PromptLogEntry[] }>(res);
  return data.logs;
}
