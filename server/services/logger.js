import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOG_DIR = path.resolve(__dirname, '../logs');
const LOG_FILE_PATH = path.join(LOG_DIR, 'ai-prompts.jsonl');

export async function appendPromptLog(entry) {
  try {
    await fs.mkdir(LOG_DIR, { recursive: true });
    const record = {
      timestamp: new Date().toISOString(),
      endpoint: entry.endpoint,
      model: entry.model,
      systemPrompt: entry.systemPrompt,
      userPrompt: entry.userPrompt,
      response: entry.response,
      latencyMs: entry.latencyMs,
      success: Boolean(entry.success),
      error: entry.error || null,
    };
    await fs.appendFile(LOG_FILE_PATH, `${JSON.stringify(record)}\n`, 'utf8');
  } catch (err) {
    console.error('Failed to write prompt log:', err);
  }
}

export async function readPromptLogs(limit = 100) {
  try {
    const raw = await fs.readFile(LOG_FILE_PATH, 'utf8');
    const lines = raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const parsed = [];
    for (const line of lines) {
      try {
        parsed.push(JSON.parse(line));
      } catch {
        // Skip malformed lines
      }
    }

    // Most recent first, bounded by limit
    return parsed.slice(-limit).reverse();
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}
