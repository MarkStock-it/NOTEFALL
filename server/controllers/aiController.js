import { getSongById } from '../data/catalog.js';
import { askTutor, generatePlaylist } from '../services/gemini.js';
import { readPromptLogs } from '../services/logger.js';

const ALLOWED_LEVELS = new Set(['beginner', 'some experience', 'intermediate']);
const ALLOWED_MOODS = new Set(['calm', 'happy', 'sad', 'dramatic']);

export async function createPlaylist(req, res) {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawLevel = typeof body.level === 'string' ? body.level.trim().toLowerCase() : 'beginner';
    const level = ALLOWED_LEVELS.has(rawLevel) ? rawLevel : 'beginner';

    const likedSongIds = Array.isArray(body.likedSongIds)
      ? body.likedSongIds.filter((id) => typeof id === 'string').slice(0, 10)
      : [];

    const likedMoods = Array.isArray(body.likedMoods)
      ? body.likedMoods
          .filter((m) => typeof m === 'string' && ALLOWED_MOODS.has(m.toLowerCase()))
          .map((m) => m.toLowerCase())
          .slice(0, 4)
      : [];

    const result = await generatePlaylist({ level, likedSongIds, likedMoods });
    return res.json(result);
  } catch (err) {
    console.error('Playlist endpoint error:', err);
    return res.status(500).json({ error: 'Could not generate playlist right now.' });
  }
}

export async function chatWithTutor(req, res) {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const songId = typeof body.songId === 'string' ? body.songId.trim() : '';
    const question = typeof body.question === 'string' ? body.question.trim() : '';

    if (!songId) {
      return res.status(400).json({ error: 'Please select a song first.' });
    }
    if (!question || question.length > 500) {
      return res
        .status(400)
        .json({ error: 'Please enter a question under 500 characters.' });
    }

    const song = getSongById(songId);
    if (!song) {
      return res.status(404).json({ error: 'Selected song was not found in the catalog.' });
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (m) =>
              m &&
              typeof m === 'object' &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string'
          )
          .slice(-6)
      : [];

    const result = await askTutor({ song, question, history });
    return res.json(result);
  } catch (err) {
    console.error('Tutor endpoint error:', err);
    const status =
      err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
        ? err.statusCode
        : 500;
    const message =
      status === 503 && err instanceof Error
        ? err.message
        : 'The tutor ran into an issue answering that. Please try again in a moment.';
    return res.status(status).json({ error: message });
  }
}

export async function getPromptLogs(_req, res) {
  try {
    const logs = await readPromptLogs(100);
    return res.json({ logs });
  } catch (err) {
    console.error('Failed to read prompt logs:', err);
    return res.status(500).json({ error: 'Unable to read AI prompt logs.' });
  }
}
