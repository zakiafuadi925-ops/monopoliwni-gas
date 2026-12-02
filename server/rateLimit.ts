import crypto from 'node:crypto';
import http from 'node:http';
import { DatabaseStore } from './db';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export async function consumeRateLimit(
  store: DatabaseStore,
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<RateLimitResult> {
  const windowId = Math.floor(now / windowMs);
  const resetAt = (windowId + 1) * windowMs;
  const count = await store.incrementRateLimitCounter(key, windowId, new Date(resetAt));
  return {
    allowed: count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

export async function consumeAuthRateLimit(
  store: DatabaseStore,
  req: http.IncomingMessage,
  action: 'login' | 'register',
  secret: string,
  now = Date.now(),
): Promise<RateLimitResult> {
  // Use the socket peer address. Forwarded headers are omitted because they are
  // client-controlled unless a trusted proxy has been explicitly configured.
  const peerAddress = req.socket?.remoteAddress || 'unknown';
  const addressDigest = crypto.createHmac('sha256', secret).update(peerAddress).digest('hex');
  const policy = action === 'login'
    ? { limit: 30, windowMs: 15 * 60 * 1000 }
    : { limit: 10, windowMs: 60 * 60 * 1000 };
  return consumeRateLimit(store, `auth:${action}:${addressDigest}`, policy.limit, policy.windowMs, now);
}
