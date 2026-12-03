// Vercel serverless function: proxies chat-completion requests to OpenAI.
// The API key stays server-side (process.env.OPENAI_API_KEY) and is NEVER
// exposed to the browser. The frontend POSTs { prompt } and gets { text }.

import { chatCompletion } from './_lib/openai.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { prompt } = req.body || {};
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid prompt' });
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
