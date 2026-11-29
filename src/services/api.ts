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
import {
  getCatalogMetadata,
  getSongById as getLocalCatalogSong,
} from '../../server/data/catalog.js';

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

function buildLocalSongData(s: {
  id: string;
  title: string;
  composer: string;
  difficulty: string;
  mood: string;
  tempoBpm: number;
  durationSec: number;
  notes: NoteEvent[];
}): SongData {
  const maxEnd = s.notes.reduce((max, n) => Math.max(max, n.start + n.duration), 0);
  const difficulty =
    s.difficulty === 'beginner' || s.difficulty === 'easy' || s.difficulty === 'intermediate'
      ? s.difficulty
      : 'beginner';
  return {
    id: s.id,
    title: s.title,
    composer: s.composer,
    difficulty,
    mood: s.mood,
    tempoBpm: s.tempoBpm,
    durationSec: s.durationSec,
    notes: s.notes,
    duration: Number(Math.max(s.durationSec, maxEnd + 0.4).toFixed(2)),
  };
}

function buildStaticFallbackPlaylist(params: {
  level: SkillLevel;
  likedSongIds: string[];
  likedMoods: string[];
}): CachedPlaylist {
  const rank: Record<string, number> = { beginner: 0, easy: 1, intermediate: 2 };
  const speedMap: Record<SkillLevel, Record<string, number>> = {
    beginner: { beginner: 0.75, easy: 0.6, intermediate: 0.45 },
    'some experience': { beginner: 0.9, easy: 0.75, intermediate: 0.6 },
    intermediate: { beginner: 1.0, easy: 0.85, intermediate: 0.7 },
  };
  const speeds = speedMap[params.level] || speedMap.beginner;
  const likedIds = new Set(params.likedSongIds);
  const likedMoods = new Set(params.likedMoods);

  const catalog = getCatalogMetadata() as CatalogSongMeta[];
  const chosen = [...catalog]
    .sort((a, b) => {
      const scoreA = (likedIds.has(a.id) ? 3 : 0) + (likedMoods.has(a.mood) ? 2 : 0);
      const scoreB = (likedIds.has(b.id) ? 3 : 0) + (likedMoods.has(b.mood) ? 2 : 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return (rank[a.difficulty] ?? 1) - (rank[b.difficulty] ?? 1);
    })
    .slice(0, 5)
    .sort((a, b) => (rank[a.difficulty] ?? 1) - (rank[b.difficulty] ?? 1));

  const playlist: PlaylistItem[] = chosen.map((song) => {
    const startSpeed = speeds[song.difficulty] ?? 0.7;
    return {
      songId: song.id,
      reason: `A ${song.mood} ${song.difficulty} piece by ${song.composer} to build rhythm and hand coordination.`,
      startSpeed,
      focusTip: `Start at ${Math.round(startSpeed * 100)}% speed and loop short phrases until both hands feel comfortable.`,
    };
  });

  return {
    ...params,
    playlist,
    fallback: true,
    notice: 'AI unavailable, showing a default playlist',
    createdAt: new Date().toISOString(),
  };
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Unexpected response (${res.status})`);
  }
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
  try {
    const res = await fetch('/api/catalog');
    const data = await parseJsonOrThrow<{ songs: CatalogSongMeta[] }>(res);
    return data.songs;
  } catch {
    // Graceful fallback when running as a static site (e.g., GitHub Pages)
    return getCatalogMetadata() as CatalogSongMeta[];
  }
}

export async function fetchSongById(id: string): Promise<SongData> {
  try {
    const res = await fetch(`/api/songs/${encodeURIComponent(id)}`);
    const data = await parseJsonOrThrow<ApiSongResponse>(res);
    return buildLocalSongData(data.song);
  } catch {
    const localSong = getLocalCatalogSong(id);
    if (!localSong) {
      throw new Error('Song not found in catalog.');
    }
    return buildLocalSongData(localSong);
  }
}

export async function generatePlaylist(params: {
  level: SkillLevel;
  likedSongIds: string[];
  likedMoods: string[];
}): Promise<CachedPlaylist> {
  try {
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
  } catch (err) {
    // Preserve rate limit / explicit server errors, fall back when backend is absent (static host)
    if (err instanceof Error && err.message.startsWith('Too many requests')) {
      throw err;
    }
    return buildStaticFallbackPlaylist(params);
  }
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
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('The AI tutor requires the Node.js backend server to be running.');
  }
  const data = await parseJsonOrThrow<{ reply: string }>(res);
  return data.reply;
}

export async function fetchPromptLogs(): Promise<PromptLogEntry[]> {
  const res = await fetch('/api/logs');
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Prompt logs are only available when running the Node.js backend server.');
  }
  const data = await parseJsonOrThrow<{ logs: PromptLogEntry[] }>(res);
  return data.logs;
}
