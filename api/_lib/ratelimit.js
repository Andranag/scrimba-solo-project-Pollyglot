// Simple in-memory per-IP rate limiter for the serverless functions.
//
// NOTE: serverless instances are stateless and scale horizontally, so
// this only throttles abuse within a warm instance — it is NOT a hard
// global limit. For stronger protection, also enable rate limiting in
// the Vercel dashboard (Firewall → Rate Limiting).

const buckets = new Map();
const WINDOW_MS = 60_000; // 1 minute

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

// Returns true if the request is allowed, false if rate-limited
// (a 429 response has already been sent in that case).
export function rateLimit(req, res, maxRequests) {
  const now = Date.now();
  const ip = clientIp(req);

  let bucket = buckets.get(ip);
  if (!bucket || now - bucket.start > WINDOW_MS) {
    bucket = { start: now, count: 0 };
    buckets.set(ip, bucket);
  }
  bucket.count += 1;

  // Opportunistic cleanup so the map can't grow unbounded.
  if (buckets.size > 5000) {
    for (const [key, b] of buckets) {
      if (now - b.start > WINDOW_MS) buckets.delete(key);
    }
  }

  if (bucket.count > maxRequests) {
    res.status(429).json({
      error: 'Too many requests. Please wait a moment and try again.',
    });
    return false;
  }
  return true;
}
