import crypto from 'node:crypto';
import { promisify } from 'node:util';
import http from 'node:http';
import { UserRecord } from './db';
import { ApiRequestError, parseJsonBody, sendJson, sendRequestError } from './utils/http';
import { consumeAuthRateLimit } from './rateLimit';

const scrypt = promisify(crypto.scrypt);
const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 12;

export interface AuthenticatedUser {
  id: string;
  email: string;
}

function getTokenSecret(explicitSecret?: string): string {
  const secret = explicitSecret ?? process.env.AUTH_TOKEN_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ApiRequestError('Autentikasi belum dikonfigurasi. Isi AUTH_TOKEN_SECRET minimal 32 karakter.', 503);
  }
  return secret;
}

export async function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): Promise<{ hash: string; salt: string }> {
  const derived = await scrypt(password, salt, 64) as Buffer;
  return { hash: derived.toString('hex'), salt };
}

export async function verifyPassword(password: string, user: Pick<UserRecord, 'passwordHash' | 'passwordSalt'>): Promise<boolean> {
  const candidate = await hashPassword(password, user.passwordSalt);
  const expected = Buffer.from(user.passwordHash, 'hex');
  const actual = Buffer.from(candidate.hash, 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

export function createAccessToken(user: AuthenticatedUser, explicitSecret?: string, now = Date.now()): string {
  const secret = getTokenSecret(explicitSecret);
  const payload = Buffer.from(JSON.stringify({
    sub: user.id,
    email: user.email,
    exp: Math.floor(now / 1000) + ACCESS_TOKEN_TTL_SECONDS,
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyAccessToken(token: string, explicitSecret?: string, now = Date.now()): AuthenticatedUser | null {
  try {
    const secret = getTokenSecret(explicitSecret);
    const [payload, suppliedSignature, extra] = token.split('.');
    if (!payload || !suppliedSignature || extra) return null;
    const expectedSignature = crypto.createHmac('sha256', secret).update(payload).digest();
    const actualSignature = Buffer.from(suppliedSignature, 'base64url');
    if (actualSignature.length !== expectedSignature.length || !crypto.timingSafeEqual(actualSignature, expectedSignature)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown; email?: unknown; exp?: unknown;
    };
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= Math.floor(now / 1000)
    ) return null;
    return { id: decoded.sub, email: decoded.email };
  } catch {
    return null;
  }
}

export function authenticateRequest(req: http.IncomingMessage, explicitSecret?: string): AuthenticatedUser {
  const secret = getTokenSecret(explicitSecret);
  const authorization = req.headers.authorization;
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  const user = match ? verifyAccessToken(match[1], secret) : null;
  if (!user) throw new ApiRequestError('Token autentikasi tidak ada, kedaluwarsa, atau tidak valid.', 401);
  return user;
}

function publicUser(user: UserRecord): AuthenticatedUser {
  return { id: user.id, email: user.email };
}

export async function handleAuthRoutes(
  method: string,
  pathname: string,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  store: import('./db').DatabaseStore,
  explicitSecret?: string,
): Promise<boolean> {
  if (method === 'POST' && (pathname === '/api/auth/register' || pathname === '/api/auth/login')) {
    try {
      const secret = getTokenSecret(explicitSecret);
      let rateLimit;
      try {
        rateLimit = await consumeAuthRateLimit(store, req, pathname.endsWith('/register') ? 'register' : 'login', secret);
      } catch {
        throw new ApiRequestError('Pemeriksaan keamanan akun sedang tidak tersedia. Coba lagi sebentar.', 503);
      }
      if (!rateLimit.allowed) {
        res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
        sendJson(res, 429, { error: 'Terlalu banyak percobaan. Silakan tunggu sebelum mencoba lagi.' });
        return true;
      }
      const body = await parseJsonBody(req);
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        throw new ApiRequestError('Alamat email tidak valid.', 400);
      }

      let user: UserRecord | null;
      if (pathname.endsWith('/register')) {
        if (password.length < 12 || password.length > 128) {
          throw new ApiRequestError('Kata sandi harus terdiri dari 12–128 karakter.', 400);
        }
        if (await store.getUserByEmail(email)) throw new ApiRequestError('Email sudah terdaftar.', 409);
        const passwordData = await hashPassword(password);
        try {
          user = await store.createUser({ email, passwordHash: passwordData.hash, passwordSalt: passwordData.salt });
        } catch (error) {
          if (error instanceof Error && (error.message === 'EMAIL_ALREADY_EXISTS' || (error as Error & { code?: number }).code === 11000)) {
            throw new ApiRequestError('Email sudah terdaftar.', 409);
          }
          throw error;
        }
      } else {
        user = await store.getUserByEmail(email);
        if (!user || !(await verifyPassword(password, user))) {
          throw new ApiRequestError('Email atau kata sandi tidak cocok.', 401);
        }
      }

      sendJson(res, pathname.endsWith('/register') ? 201 : 200, {
        data: { user: publicUser(user), accessToken: createAccessToken(publicUser(user), secret), expiresIn: ACCESS_TOKEN_TTL_SECONDS },
      });
    } catch (error) {
      sendRequestError(res, error);
    }
    return true;
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    try {
      const identity = authenticateRequest(req, explicitSecret);
      const user = await store.getUserById(identity.id);
      if (!user) throw new ApiRequestError('Akun tidak ditemukan.', 401);
      sendJson(res, 200, { data: { user: publicUser(user) } });
    } catch (error) {
      sendRequestError(res, error);
    }
    return true;
  }

  if (method === 'POST' && pathname === '/api/auth/change-password') {
    try {
      const identity = authenticateRequest(req, explicitSecret);
      const user = await store.getUserById(identity.id);
      if (!user) throw new ApiRequestError('Akun tidak ditemukan.', 401);

      const body = await parseJsonBody(req);
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (!(await verifyPassword(currentPassword, user))) {
        throw new ApiRequestError('Kata sandi saat ini tidak cocok.', 401);
      }
      if (newPassword.length < 12 || newPassword.length > 128) {
        throw new ApiRequestError('Kata sandi baru harus terdiri dari 12–128 karakter.', 400);
      }

      const nextPassword = await hashPassword(newPassword);
      await store.updateUserPassword(user.id, nextPassword.hash, nextPassword.salt);
      sendJson(res, 200, { updated: true });
    } catch (error) {
      sendRequestError(res, error);
    }
    return true;
  }

  return false;
}
