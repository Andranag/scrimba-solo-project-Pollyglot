// Vercel serverless function: proxies chat-completion requests to OpenAI.
// The API key stays server-side (process.env.OPENAI_API_KEY) and is NEVER
// exposed to the browser. The frontend POSTs { prompt } and gets { text }.

import { chatCompletion } from './_lib/openai.js';
import { rateLimit } from './_lib/ratelimit.js';

const MAX_PROMPT_LENGTH = 8000;
const RATE_LIMIT = 30; // requests per IP per minute

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!rateLimit(req, res, RATE_LIMIT)) return;

  const { prompt } = req.body || {};
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid prompt' });
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return res.status(400).json({ error: 'Prompt is too long.' });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server is missing OPENAI_API_KEY configuration.' });
  }

  try {
    const text = await chatCompletion(prompt, apiKey);
    return res.status(200).json({ text });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
}
