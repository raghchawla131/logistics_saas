// backend/src/routes/authRoutes.js
import express from 'express';
import { redirectToGoogle, handleGoogleCallback } from '../controllers/authController.js';

const router = express.Router();

/**
 * Route: GET /api/auth/google
 * Description: Redirects user to Google OAuth 2.0 consent page.
 */
router.get('/google', redirectToGoogle);

/**
 * Route: GET /api/auth/google/callback
 * Description: Redirect landing page that receives authorization code from Google.
 */
router.get('/google/callback', handleGoogleCallback);

export default router;
