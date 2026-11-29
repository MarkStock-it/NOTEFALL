import { getCatalogMetadata, getSongById } from '../data/catalog.js';

export function listCatalog(_req, res) {
  res.json({ songs: getCatalogMetadata() });
}

export function getSong(req, res) {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  const song = getSongById(id);
  if (!song) {
    return res.status(404).json({ error: 'Song not found in catalog.' });
  }
  return res.json({ song });
}
