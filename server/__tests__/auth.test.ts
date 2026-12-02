import { describe, expect, it } from 'vitest';
import http from 'node:http';
import { Readable } from 'node:stream';
import { createAccessToken, handleAuthRoutes, hashPassword, verifyAccessToken, verifyPassword } from '../auth';
import { MemoryDatabaseStore } from '../db';
import { consumeRateLimit } from '../rateLimit';

const secret = 'a-test-secret-with-more-than-thirty-two-characters';

function requestWithJson(body: unknown): http.IncomingMessage {
  const request = Readable.from([Buffer.from(JSON.stringify(body))]) as unknown as http.IncomingMessage;
  Object.assign(request, { headers: {}, method: 'POST', url: '/api/auth/register' });
  return request;
}

function captureResponse(): { response: http.ServerResponse; status: () => number; json: () => Record<string, unknown> } {
  let code = 0;
  let body = '';
  const response = {
    writeHead(statusCode: number) { code = statusCode; return this; },
    end(payload?: string) { body = payload ?? ''; },
  } as unknown as http.ServerResponse;
  return { response, status: () => code, json: () => JSON.parse(body) as Record<string, unknown> };
}

describe('user authentication', () => {
  it('hashes passwords and verifies only the matching password', async () => {
    const password = 'kata-sandi-pengguna-yang-kuat';
    const result = await hashPassword(password);
    expect(result.hash).not.toBe(password);
    expect(await verifyPassword(password, { passwordHash: result.hash, passwordSalt: result.salt })).toBe(true);
    expect(await verifyPassword('kata-sandi-salah', { passwordHash: result.hash, passwordSalt: result.salt })).toBe(false);
  });

  it('signs short-lived tokens and rejects tampering or expiry', () => {
    const now = Date.UTC(2026, 0, 1);
    const token = createAccessToken({ id: 'user-1', email: 'pemain@example.test' }, secret, now);
    expect(verifyAccessToken(token, secret, now)).toEqual({ id: 'user-1', email: 'pemain@example.test' });
    expect(verifyAccessToken(`${token}x`, secret, now)).toBeNull();
    expect(verifyAccessToken(token, secret, now + 13 * 60 * 60 * 1000)).toBeNull();
  });

  it('keeps cloud saves private to their account in memory fallback', async () => {
    const store = new MemoryDatabaseStore('auth-test');
    const save = await store.createSave({
      ownerId: 'owner-a',
      title: 'Sesi pribadi',
      gameMode: 'SURVIVAL',
      cycleRound: 1,
      activePlayerIndex: 0,
      players: [],
      perimeterTiles: [],
      macro: {},
    });

    expect(await store.listSaves('owner-a')).toHaveLength(1);
    expect(await store.listSaves('owner-b')).toHaveLength(0);
    expect(await store.getSaveById(save.id, 'owner-b')).toBeNull();
    expect(await store.deleteSave(save.id, 'owner-b')).toBe(false);
    await store.close();
  });

  it('registers accounts and issues a login token through the REST auth handler', async () => {
    const store = new MemoryDatabaseStore('auth-route-test');
    const body = { email: 'Pemain@Example.test', password: 'kata-sandi-pengguna-yang-kuat' };
    const registerResponse = captureResponse();
    await handleAuthRoutes('POST', '/api/auth/register', requestWithJson(body), registerResponse.response, store, secret);
    expect(registerResponse.status()).toBe(201);
    const registered = registerResponse.json().data as { user: { id: string; email: string }; accessToken: string };
    expect(registered.user.email).toBe('pemain@example.test');
    expect(verifyAccessToken(registered.accessToken, secret)?.id).toBe(registered.user.id);

    const loginResponse = captureResponse();
    await handleAuthRoutes('POST', '/api/auth/login', requestWithJson(body), loginResponse.response, store, secret);
    expect(loginResponse.status()).toBe(200);
    expect((loginResponse.json().data as { user: { id: string } }).user.id).toBe(registered.user.id);
    await store.close();
  });

  it('blocks attempts after the configured window limit and resets at the next window', async () => {
    const store = new MemoryDatabaseStore('rate-limit-test');
    const windowMs = 60_000;
    const start = Date.now();
    expect((await consumeRateLimit(store, 'login:peer', 2, windowMs, start)).allowed).toBe(true);
    expect((await consumeRateLimit(store, 'login:peer', 2, windowMs, start + 1)).allowed).toBe(true);
    const blocked = await consumeRateLimit(store, 'login:peer', 2, windowMs, start + 2);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect((await consumeRateLimit(store, 'login:peer', 2, windowMs, start + windowMs)).allowed).toBe(true);
    await store.close();
  });
});
