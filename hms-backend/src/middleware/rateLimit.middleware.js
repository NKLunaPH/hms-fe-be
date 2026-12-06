const env = require('../config/env');

function createRateLimiter({
  windowMs = env.rateLimit.windowMs,
  max = env.rateLimit.max,
  keyPrefix = 'global',
} = {}) {
  const hits = new Map();

  return (req, res, next) => {
    if (env.nodeEnv === 'test' && !req.headers['x-enable-rate-limit']) {
      return next();
    }

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    let bucket = hits.get(key);
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      hits.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, max - bucket.count);

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > max) {
      return res.status(429).json({
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please slow down and try again shortly.',
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
