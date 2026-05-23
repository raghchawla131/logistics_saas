// backend/src/routes/syncRoutes.js
import express from 'express';
import { triggerManualSync } from '../controllers/syncController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * Route: POST /api/sync/trigger
 * Description: Securely triggers a manual sync of the authenticated user's Gmail inbox.
 */
router.post('/trigger', authenticateToken, triggerManualSync);
router.post('/', authenticateToken, triggerManualSync);

/**
 * Route: GET /api/sync
 * Description: Allows manual sync triggers via GET requests (e.g., direct browser visits) with optional auth
 */
router.get('/', (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return triggerManualSync(req, res);
  }
  return authenticateToken(req, res, next);
}, triggerManualSync);

export default router;
