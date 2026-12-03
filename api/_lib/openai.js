// Shared OpenAI helpers used by BOTH the Vercel serverless functions
// (api/chat.js, api/image.js) and the Vite dev middleware (vite.config.js).
// Each function takes the API key explicitly so the key never lives
// in client-side code.

const CHAT_MODEL = 'gpt-4o-mini';
const IMAGE_MODEL = 'gpt-image-2';

function withStatus(err, status) {
  err.status = status;
  return err;
}

export async function chatCompletion(prompt, apiKey) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw withStatus(
      new Error(data?.error?.message || `OpenAI request failed (${res.status})`),
      res.status
    );
  }

  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw withStatus(new Error('Empty response from the model.'), 500);
  return text;
}

export async function generateImage(prompt, apiKey) {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: IMAGE_MODEL,
      prompt,
      n: 1,
      size: '1024x1024',
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw withStatus(
      new Error(data?.error?.message || `OpenAI image request failed (${res.status})`),
      res.status
    );
  }

  // gpt-image-1 returns base64 (b64_json); older models return a url.
  // Handle both so the frontend always gets a usable image source.
  const item = data?.data?.[0];
  if (item?.url) return item.url;
  if (item?.b64_json) return `data:image/png;base64,${item.b64_json}`;
  throw withStatus(new Error('No image returned from the model.'), 500);
}
