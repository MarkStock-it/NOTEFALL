import { GoogleGenAI, Type } from '@google/genai';
import { CATALOG_SONGS, getCatalogMetadata } from '../data/catalog.js';
import { appendPromptLog } from './logger.js';

const MODEL_NAME = 'gemini-4-hydrogen';

const PLAYLIST_SYSTEM_PROMPT =
  'You are a friendly, beginner-focused piano teacher. Choose ONLY songs from the provided catalog, using their exact ids. Never invent songs. Keep reasons to one or two short sentences.';

const TUTOR_SYSTEM_PROMPT =
  'You are a patient piano tutor for beginners. Answer in at most 4 short sentences, in simple language. Only talk about the current song and learning piano. If asked something unrelated, politely steer back. If you are unsure about a detail of the piece, say so instead of guessing.';

const DIFFICULTY_RANK = {
  beginner: 0,
  easy: 1,
  intermediate: 2,
};

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampSpeed(value, difficulty = 'beginner') {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return difficulty === 'beginner' ? 0.75 : difficulty === 'easy' ? 0.65 : 0.5;
  }
  return Number(Math.min(1.0, Math.max(0.25, num)).toFixed(2));
}

function buildFallbackPlaylist({ level, likedSongIds, likedMoods }) {
  const catalog = getCatalogMetadata();
  const likedIdsSet = new Set(Array.isArray(likedSongIds) ? likedSongIds : []);
  const likedMoodsSet = new Set(Array.isArray(likedMoods) ? likedMoods : []);

  const defaultSpeedByLevel = {
    beginner: { beginner: 0.75, easy: 0.6, intermediate: 0.45 },
    'some experience': { beginner: 0.9, easy: 0.75, intermediate: 0.6 },
    intermediate: { beginner: 1.0, easy: 0.85, intermediate: 0.7 },
  };
  const speedMap = defaultSpeedByLevel[level] || defaultSpeedByLevel.beginner;

  const scored = catalog.map((song) => {
    let score = 0;
    if (likedIdsSet.has(song.id)) score += 3;
    if (likedMoodsSet.has(song.mood)) score += 2;
    if (level === 'beginner' && song.difficulty === 'beginner') score += 2;
    if (level === 'some experience' && song.difficulty === 'easy') score += 2;
    if (level === 'intermediate' && song.difficulty === 'intermediate') score += 2;
    return { song, score };
  });

  scored.sort((a, b) => {
    const diffDelta =
      (DIFFICULTY_RANK[a.song.difficulty] ?? 1) - (DIFFICULTY_RANK[b.song.difficulty] ?? 1);
    if (b.score !== a.score) return b.score - a.score;
    return diffDelta;
  });

  const chosen = scored
    .slice(0, 5)
    .map((item) => item.song)
    .sort(
      (a, b) => (DIFFICULTY_RANK[a.difficulty] ?? 1) - (DIFFICULTY_RANK[b.difficulty] ?? 1)
    );

  return chosen.map((song) => ({
    songId: song.id,
    reason: `A ${song.mood} ${song.difficulty} piece by ${song.composer} that builds steady timing and hand coordination.`,
    startSpeed: speedMap[song.difficulty] ?? 0.7,
    focusTip: `Start at ${Math.round((speedMap[song.difficulty] ?? 0.7) * 100)}% speed and loop the first few seconds until both hands feel comfortable.`,
  }));
}

export async function generatePlaylist({ level, likedSongIds, likedMoods }) {
  const catalogMeta = getCatalogMetadata();
  const validIds = new Set(CATALOG_SONGS.map((s) => s.id));
  const songById = new Map(CATALOG_SONGS.map((s) => [s.id, s]));

  const userPrompt = JSON.stringify(
    {
      learnerLevel: level,
      likedSongIds,
      likedMoods,
      instruction:
        'Pick 5 songs from the catalog ordered from easiest to hardest. Tailor startSpeed (0.25 to 1.0) and focusTip to the learner level.',
      catalog: catalogMeta,
    },
    null,
    2
  );

  const ai = getClient();
  const startMs = Date.now();

  if (!ai) {
    await appendPromptLog({
      endpoint: '/api/playlist',
      model: MODEL_NAME,
      systemPrompt: PLAYLIST_SYSTEM_PROMPT,
      userPrompt,
      response: null,
      latencyMs: Date.now() - startMs,
      success: false,
      error: 'GEMINI_API_KEY is not configured; using fallback playlist.',
    });
    return {
      playlist: buildFallbackPlaylist({ level, likedSongIds, likedMoods }),
      fallback: true,
      notice: 'AI unavailable, showing a default playlist',
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: userPrompt,
      config: {
        systemInstruction: PLAYLIST_SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            playlist: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  songId: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  startSpeed: { type: Type.NUMBER },
                  focusTip: { type: Type.STRING },
                },
                required: ['songId', 'reason', 'startSpeed', 'focusTip'],
              },
            },
          },
          required: ['playlist'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    const latencyMs = Date.now() - startMs;

    const parsed = JSON.parse(rawText || '{}');
    const items = Array.isArray(parsed.playlist) ? parsed.playlist : [];

    const seen = new Set();
    const validated = [];

    for (const item of items) {
      if (!item || typeof item.songId !== 'string') continue;
      if (!validIds.has(item.songId) || seen.has(item.songId)) continue;
      seen.add(item.songId);

      const meta = songById.get(item.songId);
      validated.push({
        songId: item.songId,
        reason:
          typeof item.reason === 'string' && item.reason.trim()
            ? item.reason.trim()
            : `Great ${meta?.difficulty || 'practice'} choice for building confidence.`,
        startSpeed: clampSpeed(item.startSpeed, meta?.difficulty),
        focusTip:
          typeof item.focusTip === 'string' && item.focusTip.trim()
            ? item.focusTip.trim()
            : 'Practice slowly and keep your wrists relaxed.',
      });

      if (validated.length >= 5) break;
    }

    if (validated.length === 0) {
      await appendPromptLog({
        endpoint: '/api/playlist',
        model: MODEL_NAME,
        systemPrompt: PLAYLIST_SYSTEM_PROMPT,
        userPrompt,
        response: rawText,
        latencyMs,
        success: false,
        error: 'Gemini returned an empty or invalid playlist; using fallback.',
      });
      return {
        playlist: buildFallbackPlaylist({ level, likedSongIds, likedMoods }),
        fallback: true,
        notice: 'AI unavailable, showing a default playlist',
      };
    }

    await appendPromptLog({
      endpoint: '/api/playlist',
      model: MODEL_NAME,
      systemPrompt: PLAYLIST_SYSTEM_PROMPT,
      userPrompt,
      response: rawText,
      latencyMs,
      success: true,
    });

    return {
      playlist: validated,
      fallback: false,
      notice: null,
    };
  } catch (err) {
    const latencyMs = Date.now() - startMs;
    const errorMessage = err instanceof Error ? err.message : 'Gemini request failed';
    await appendPromptLog({
      endpoint: '/api/playlist',
      model: MODEL_NAME,
      systemPrompt: PLAYLIST_SYSTEM_PROMPT,
      userPrompt,
      response: null,
      latencyMs,
      success: false,
      error: errorMessage,
    });

    return {
      playlist: buildFallbackPlaylist({ level, likedSongIds, likedMoods }),
      fallback: true,
      notice: 'AI unavailable, showing a default playlist',
    };
  }
}

export async function askTutor({ song, question, history }) {
  const safeHistory = Array.isArray(history) ? history.slice(-6) : [];
  const songContext = `Current song metadata:
- Title: ${song.title}
- Composer: ${song.composer}
- Difficulty: ${song.difficulty}
- Mood: ${song.mood}
- Tempo: ${song.tempoBpm} BPM
- Duration: ${song.durationSec} seconds`;

  const historyLines = safeHistory
    .map((msg) => {
      const role = msg.role === 'assistant' ? 'Tutor' : 'Student';
      const content = typeof msg.content === 'string' ? msg.content.trim().slice(0, 500) : '';
      return content ? `${role}: ${content}` : '';
    })
    .filter(Boolean)
    .join('\n');

  const userPrompt = `${songContext}

${historyLines ? `Recent conversation:\n${historyLines}\n\n` : ''}Student question: ${question}`;

  const ai = getClient();
  const startMs = Date.now();

  if (!ai) {
    const errMsg = 'GEMINI_API_KEY is not configured on the server.';
    await appendPromptLog({
      endpoint: '/api/tutor',
      model: MODEL_NAME,
      systemPrompt: TUTOR_SYSTEM_PROMPT,
      userPrompt,
      response: null,
      latencyMs: Date.now() - startMs,
      success: false,
      error: errMsg,
    });
    const error = new Error('The AI tutor is not configured right now. Please try again later.');
    error.statusCode = 503;
    throw error;
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: userPrompt,
      config: {
        systemInstruction: TUTOR_SYSTEM_PROMPT,
      },
    });

    const answer = (response.text ?? '').trim();
    const latencyMs = Date.now() - startMs;

    if (!answer) {
      throw new Error('Empty response from Gemini tutor.');
    }

    await appendPromptLog({
      endpoint: '/api/tutor',
      model: MODEL_NAME,
      systemPrompt: TUTOR_SYSTEM_PROMPT,
      userPrompt,
      response: answer,
      latencyMs,
      success: true,
    });

    return { reply: answer };
  } catch (err) {
    const latencyMs = Date.now() - startMs;
    const errorMessage = err instanceof Error ? err.message : 'Gemini tutor request failed';
    await appendPromptLog({
      endpoint: '/api/tutor',
      model: MODEL_NAME,
      systemPrompt: TUTOR_SYSTEM_PROMPT,
      userPrompt,
      response: null,
      latencyMs,
      success: false,
      error: errorMessage,
    });
    throw err;
  }
}
