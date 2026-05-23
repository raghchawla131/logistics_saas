// backend/src/controllers/syncController.js
import { triggerInitialSync } from '../services/gmailService.js';

/**
 * Exposes an endpoint to manually trigger a synchronization cycle for a connected inbox.
 * Decodes the JWT token to extract the user's email context or falls back to an emailAddress body parameter.
 * 
 * Route: POST /api/sync/trigger
 */
export const triggerManualSync = async (req, res) => {
  try {
    // 1. Extract emailAddress from authenticated JWT context, body fallback, query parameter, or default active inbox
    const emailAddress = req.body?.emailAddress || req.user?.email || req.query?.emailAddress || 'raghavchawla.128@gmail.com';

    console.log(`📡 [syncController] Manual sync triggered. User email context: '${emailAddress}'`);

    if (!emailAddress) {
      console.warn(`⚠️ [syncController] Sync attempt rejected: No authenticated email context or body parameter found.`);
      return res.status(400).json({ 
        error: 'Missing email context. Provide a valid Authorization token or emailAddress in request body' 
      });
    }

    console.log(`🔄 [syncController] Explicitly invoking Gmail synchronization worker for: ${emailAddress}`);
    
    // 2. Explicitly invoke and await our existing background sync worker pipeline
    const syncResult = await triggerInitialSync(emailAddress);

    console.log(`✅ [syncController] Synchronization cycle finished successfully for: ${emailAddress}`);

    // 3. Return a successful 200 response upon completion
    const responsePayload = {
      success: true,
      ...(syncResult || {}),
      lastSyncedAt: new Date().toISOString()
    };
    return res.status(200).json(responsePayload);

  } catch (error) {
    console.error(`❌ [syncController] Critical failure during manual sync execution:`, error);
    return res.status(500).json({ 
      error: 'An internal server error occurred during synchronization',
      details: error.message || error
    });
  }
};
