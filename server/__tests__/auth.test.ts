import { describe, expect, it } from 'vitest';
import { createAccessToken, hashPassword, verifyAccessToken, verifyPassword } from '../auth';
import { MemoryDatabaseStore } from '../db';

const secret = 'a-test-secret-with-more-than-thirty-two-characters';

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
});
