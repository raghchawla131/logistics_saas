// backend/src/config/supabaseClient.js
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import ws from 'ws';

// Polyfill WebSocket globally for Node.js versions < 22
globalThis.WebSocket = ws;

// Read our .env variables
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("❌ CRITICAL ERROR: Supabase environment credentials are completely missing inside your .env file!");
}

// Create the single master communication bridge to your database
export const supabase = createClient(supabaseUrl, supabaseAnonKey);