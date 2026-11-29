export interface NoteEvent {
  midi: number;
  start: number;
  duration: number;
  velocity: number;
}

export interface SongData {
  id?: string;
  title: string;
  composer?: string;
  difficulty?: 'beginner' | 'easy' | 'intermediate';
  mood?: string;
  tempoBpm?: number;
  durationSec?: number;
  notes: NoteEvent[];
  duration: number;
}

export type SkillLevel = 'beginner' | 'some experience' | 'intermediate';

export interface CatalogSongMeta {
  id: string;
  title: string;
  composer: string;
  difficulty: 'beginner' | 'easy' | 'intermediate';
  mood: string;
  tempoBpm: number;
  durationSec: number;
}

export interface PlaylistItem {
  songId: string;
  reason: string;
  startSpeed: number;
  focusTip: string;
}

export interface CachedPlaylist {
  level: SkillLevel;
  likedSongIds: string[];
  likedMoods: string[];
  playlist: PlaylistItem[];
  fallback: boolean;
  notice: string | null;
  createdAt: string;
}

export interface TutorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface PromptLogEntry {
  timestamp: string;
  endpoint: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  response: string | null;
  latencyMs: number;
  success: boolean;
  error: string | null;
}
