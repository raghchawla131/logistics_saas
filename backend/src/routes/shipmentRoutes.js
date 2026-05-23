// backend/src/routes/shipmentRoutes.js
import express from 'express';
import { updateShipmentStatus } from '../controllers/shipmentController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * Route: PATCH /api/shipments/:id/status
 * Description: Securely updates a shipment's operational status.
 */
router.patch('/:id/status', authenticateToken, updateShipmentStatus);

export default router;
