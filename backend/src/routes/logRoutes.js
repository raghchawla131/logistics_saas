// backend/src/routes/logRoutes.js
import express from 'express';
import { getEmailLogs } from '../controllers/logController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * Route: GET /api/logs
 * Description: Securely fetches all historical email logs.
 */
router.get('/', authenticateToken, getEmailLogs);

export default router;
