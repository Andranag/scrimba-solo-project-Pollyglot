import { defineConfig, loadEnv } from 'vite';
import { chatCompletion, generateImage } from './api/_lib/openai.js';

// Read the raw request body as JSON.
function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => {
      try {
        resolve(JSON.parse(data));
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

export default defineConfig(({ mode }) => {
  // Load ALL env vars (including non-VITE_ prefixed) for the dev middleware.
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.OPENAI_API_KEY || process.env.OPENAI_API_KEY;

  return {
    plugins: [
      {
        name: 'openai-api-dev',
        // Only runs during `vite` dev — production uses the Vercel
        // serverless functions in api/ instead.
        configureServer(server) {
          server.middlewares.use('/api/chat', async (req, res) => {
            if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
            const { prompt } = await readBody(req);
            if (!prompt || typeof prompt !== 'string') return sendJson(res, 400, { error: 'Missing or invalid prompt' });
            if (!apiKey) return sendJson(res, 500, { error: 'Missing OPENAI_API_KEY in .env' });
            try {
              const text = await chatCompletion(prompt, apiKey);
              sendJson(res, 200, { text });
            } catch (err) {
              sendJson(res, err.status || 500, { error: err.message || 'Server error' });
            }
          });

          server.middlewares.use('/api/image', async (req, res) => {
            if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
            const { prompt } = await readBody(req);
            if (!prompt || typeof prompt !== 'string') return sendJson(res, 400, { error: 'Missing or invalid prompt' });
            if (!apiKey) return sendJson(res, 500, { error: 'Missing OPENAI_API_KEY in .env' });
            try {
              const url = await generateImage(prompt, apiKey);
              sendJson(res, 200, { url });
            } catch (err) {
              sendJson(res, err.status || 500, { error: err.message || 'Server error' });
            }
          });
        },
      },
    ],
  };
});
