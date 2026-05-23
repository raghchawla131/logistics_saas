// backend/src/controllers/logController.js
import { supabase } from '../config/supabaseClient.js';

/**
 * Exposes a secure endpoint to retrieve all historical email logs from Supabase.
 * Bypasses client-side limit constraints to load the complete sync history.
 * 
 * Route: GET /api/logs
 */
export const getEmailLogs = async (req, res) => {
  try {
    console.log(`📡 [logController] Fetching email logs requested by authenticated user: ${req.user?.email}`);

    // Fetch email logs with robust fallback ordering
    let emailLogs = [];
    const { data: logsResult, error: logsError } = await supabase
      .from('email_logs')
      .select('*')
      .order('created_at', { ascending: false });

    if (logsError) {
      console.warn('⚠️ [logController] created_at ordering failed, trying received_at fallback...', logsError.message);
      const { data: fallbackResult, error: fallbackError } = await supabase
        .from('email_logs')
        .select('*')
        .order('received_at', { ascending: false });

      if (fallbackError) {
        console.warn('⚠️ [logController] received_at ordering failed, fetching plain logs...', fallbackError.message);
        const { data: plainResult, error: plainError } = await supabase
          .from('email_logs')
          .select('*');
        
        if (plainError) {
          console.error('❌ [logController] Database fetch completely failed:', plainError.message);
          return res.status(500).json({ error: 'Database logs fetch failed', details: plainError.message });
        }
        emailLogs = plainResult || [];
      } else {
        emailLogs = fallbackResult || [];
      }
    } else {
      emailLogs = logsResult || [];
    }

    console.log(`✅ [logController] Successfully fetched ${emailLogs.length} historical logs.`);
    return res.status(200).json(emailLogs);

  } catch (error) {
    console.error(`❌ [logController] Unhandled crash during logs fetch:`, error);
    return res.status(500).json({ 
      error: 'An internal server error occurred while retrieving logs',
      details: error.message || error
    });
  }
};
