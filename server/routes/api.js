import { Router } from 'express';
import { getSong, listCatalog } from '../controllers/catalogController.js';
import { chatWithTutor, createPlaylist, getPromptLogs } from '../controllers/aiController.js';
import { aiRateLimit } from '../middleware/rateLimit.js';

const router = Router();

router.get('/catalog', listCatalog);
router.get('/songs/:id', getSong);
router.post('/playlist', aiRateLimit, createPlaylist);
router.post('/tutor', aiRateLimit, chatWithTutor);
router.get('/logs', getPromptLogs);

export default router;
