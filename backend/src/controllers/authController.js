// backend/src/controllers/authController.js
import { google } from 'googleapis';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/supabaseClient.js';
import { triggerInitialSync } from '../services/gmailService.js';

// Setup OAuth2 configuration client using process.env
const getOAuth2Client = () => {
  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

  // Validate configuration before returning
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_REDIRECT_URI) {
    console.error("❌ CRITICAL ERROR: Google OAuth credentials are missing from your .env file!");
  }

  return client;
};

/**
 * Initiates the Google OAuth 2.0 flow by redirecting the user to the consent screen.
 * Mounts on GET /api/auth/google
 */
export const redirectToGoogle = (req, res) => {
  try {
    const oauth2Client = getOAuth2Client();

    // Define the scopes required for DockFlow
    const scopes = [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/userinfo.email'
    ];

    // Generate the authorization URL
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline', // Demands a refresh token
      prompt: 'consent',     // Forces consent prompt so refresh token is guaranteed
      scope: scopes
    });

    console.log(`🔗 [authController] Redirecting user to Google OAuth consent screen.`);
    return res.redirect(authUrl);
  } catch (error) {
    console.error(`❌ [authController] Error generating Google Auth URL:`, error);
    return res.status(500).json({ error: 'Failed to initiate Google authentication flow' });
  }
};

/**
 * Handles the redirect callback from Google OAuth 2.0, exchanges the authorization
 * code for credentials, updates database, and triggers inbox sync.
 * Mounts on GET /api/auth/google/callback
 */
export const handleGoogleCallback = async (req, res) => {
  const { code } = req.query;

  if (!code) {
    console.warn(`⚠️ [authController] Callback received without code parameter.`);
    return res.status(400).json({ error: 'Authorization code is missing from callback query' });
  }

  try {
    const oauth2Client = getOAuth2Client();

    console.log(`🔑 [authController] Exchanging authorization code for tokens...`);
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Retrieve email address using google.oauth2 v2 client
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const userInfoResponse = await oauth2.userinfo.get();
    const emailAddress = userInfoResponse.data.email;

    if (!emailAddress) {
      throw new Error('Failed to retrieve user email address from Google APIs.');
    }

    console.log(`👤 [authController] Authenticated user email: ${emailAddress}`);

    // Check if the user email already exists in public.connected_inboxes
    console.log(`🔍 [authController] Searching for existing inbox: ${emailAddress}`);
    const { data: existingInboxes, error: findError } = await supabase
      .from('connected_inboxes')
      .select('*')
      .eq('email_address', emailAddress);

    if (findError) {
      console.error(`❌ [authController] Error reading connected_inboxes:`, findError.message);
      throw findError;
    }

    const existingInbox = existingInboxes && existingInboxes.length > 0 ? existingInboxes[0] : null;

    let dbResult;

    if (existingInbox) {
      // Update existing record
      console.log(`✏️ [authController] Existing inbox found. Updating tokens for ID: ${existingInbox.id}`);
      
      const updatePayload = {
        oauth_access_token: tokens.access_token,
        sync_status: 'active'
      };

      // Keep the existing refresh token if a new one was not provided
      if (tokens.refresh_token) {
        updatePayload.oauth_refresh_token = tokens.refresh_token;
      }

      dbResult = await supabase
        .from('connected_inboxes')
        .update(updatePayload)
        .eq('id', existingInbox.id)
        .select();
    } else {
      // Create new record
      console.log(`📥 [authController] No existing inbox found. Creating new record.`);
      
      const insertPayload = {
        user_id: '00000000-0000-0000-0000-000000000000', // Mocked user UUID
        email_address: emailAddress,
        oauth_access_token: tokens.access_token,
        oauth_refresh_token: tokens.refresh_token || null,
        sync_status: 'active'
      };

      dbResult = await supabase
        .from('connected_inboxes')
        .insert([insertPayload])
        .select();
    }

    if (dbResult.error) {
      console.error(`❌ [authController] Supabase write operation failed:`, dbResult.error.message);
      throw dbResult.error;
    }

    console.log(`💾 [authController] Successfully synchronized inbox credentials in Supabase.`);

    // Sign a long-lived JWT token containing their email address
    const token = jwt.sign({ email: emailAddress }, process.env.JWT_SECRET, { expiresIn: '7d' });

    // Trigger background task to sync emails asynchronously
    triggerInitialSync(emailAddress);

    // Redirect the user back to the frontend callback page with the token
    console.log(`✈️ [authController] Redirecting user back to frontend dashboard callback...`);
    return res.redirect(`http://localhost:5173/auth/callback?token=${token}`);

  } catch (error) {
    console.error(`❌ [authController] OAuth callback handler crashed:`, error);
    return res.status(500).json({ 
      error: 'OAuth exchange or database sync failed',
      details: error.message || error 
    });
  }
};
