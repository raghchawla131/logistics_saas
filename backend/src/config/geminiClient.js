// backend/src/config/geminiClient.js
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

// Read our .env variables defensively
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.warn("⚠️ WARNING: GEMINI_API_KEY environment variable is missing inside your .env file! AI integration endpoints may fail.");
}

// Initialize the client using our system environment variable
export const ai = new GoogleGenAI({ apiKey: apiKey || 'MOCK_KEY_FALLBACK' });
