import http from 'node:http';
import { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryDatabaseStore } from '../db';
import { handleApiRequest } from '../routes';
import { RoomManager } from '../rooms';

const TEST_AUTH_SECRET = 'test-secret-long-enough-for-hmac-signatures-32';

async function startTestServer(store = new MemoryDatabaseStore('test_db')) {
  const roomManager = new RoomManager();
  const server = http.createServer((req, res) => {
    void handleApiRequest(req, res, store, { geminiApiKey: '', authSecret: TEST_AUTH_SECRET, roomManager, serveStatic: false });
  });

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return {
    store,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close(err => (err ? reject(err) : resolve()));
      })
  };
}

async function registerTestUser(baseUrl: string, email = 'pemain@example.test'): Promise<string> {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'kata-sandi-uji-yang-kuat' }),
  });
  const result = await response.json() as { data?: { accessToken?: string } };
  if (!response.ok || !result.data?.accessToken) throw new Error('Gagal membuat akun uji.');
  return result.data.accessToken;
}

describe('RESTful API routes', () => {
  let activeClose: (() => Promise<void>) | null = null;

  afterEach(async () => {
    if (activeClose) {
      await activeClose();
      activeClose = null;
    }
  });

  it('returns database status on GET /api/health', async () => {
    const srv = await startTestServer();
    activeClose = srv.close;

    const res = await fetch(`${srv.baseUrl}/api/health`);
    const body = (await res.json()) as { ok: boolean; database: { mode: string; connected: boolean } };

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.database.connected).toBe(true);
    expect(body.database.mode).toBe('memory');
  });

  it('enforces configured CORS origins and rejects oversized JSON bodies', async () => {
    const srv = await startTestServer();
    activeClose = srv.close;
    const originalOrigins = process.env.CORS_ORIGINS;
    process.env.CORS_ORIGINS = 'https://frontend.example.com';

    try {
      const preflight = await fetch(`${srv.baseUrl}/api/saves`, {
        method: 'OPTIONS',
        headers: { Origin: 'https://frontend.example.com' }
      });
      expect(preflight.status).toBe(204);
      expect(preflight.headers.get('access-control-allow-origin')).toBe('https://frontend.example.com');

      const oversized = await fetch(`${srv.baseUrl}/api/saves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await registerTestUser(srv.baseUrl)}` },
        body: JSON.stringify({ payload: 'x'.repeat(2 * 1024 * 1024) })
      });
      expect(oversized.status).toBe(413);
    } finally {
      if (originalOrigins === undefined) delete process.env.CORS_ORIGINS;
      else process.env.CORS_ORIGINS = originalOrigins;
    }
  });

  it('supports full CRUD lifecycle on /api/saves', async () => {
    const srv = await startTestServer();
    activeClose = srv.close;
    const token = await registerTestUser(srv.baseUrl);
    const otherToken = await registerTestUser(srv.baseUrl, 'pemain-lain@example.test');
    const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const unauthorizedList = await fetch(`${srv.baseUrl}/api/saves`);
    expect(unauthorizedList.status).toBe(401);

    // 1. Create
    const createRes = await fetch(`${srv.baseUrl}/api/saves`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Sesi Malam Minggu',
        gameMode: 'FAST',
        cycleRound: 4,
        activePlayerIndex: 1,
        players: [{ id: 'p1', name: 'Bambang' }],
        perimeterTiles: [{ id: 0, name: 'START' }],
        macro: { inflationRate: 5.5 }
      })
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { data: { id: string; title: string; cycleRound: number } };
    const saveId = created.data.id;
    expect(created.data.title).toBe('Sesi Malam Minggu');

    // 2. List
    const listRes = await fetch(`${srv.baseUrl}/api/saves`, { headers: { Authorization: `Bearer ${token}` } });
    const listBody = (await listRes.json()) as { data: unknown[]; count: number };
    expect(listRes.status).toBe(200);
    expect(listBody.count).toBe(1);

    // 3. Get by ID
    const getRes = await fetch(`${srv.baseUrl}/api/saves/${saveId}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(getRes.status).toBe(200);
    const otherAccountRead = await fetch(`${srv.baseUrl}/api/saves/${saveId}`, { headers: { Authorization: `Bearer ${otherToken}` } });
    expect(otherAccountRead.status).toBe(404);

    // 4. Update
    const putRes = await fetch(`${srv.baseUrl}/api/saves/${saveId}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ cycleRound: 9, title: 'Sesi Update' })
    });
    const updated = (await putRes.json()) as { data: { cycleRound: number; title: string } };
    expect(putRes.status).toBe(200);
    expect(updated.data.cycleRound).toBe(9);
    expect(updated.data.title).toBe('Sesi Update');

    // 5. Delete
    const delRes = await fetch(`${srv.baseUrl}/api/saves/${saveId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    expect(delRes.status).toBe(200);

    const missingRes = await fetch(`${srv.baseUrl}/api/saves/${saveId}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(missingRes.status).toBe(404);
  });

  it('validates required fields on POST /api/saves and handles /api/leaderboard', async () => {
    const srv = await startTestServer();
    activeClose = srv.close;
    const token = await registerTestUser(srv.baseUrl);

    const badSave = await fetch(`${srv.baseUrl}/api/saves`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: 'Kosong' })
    });
    expect(badSave.status).toBe(400);

    const unauthLb = await fetch(`${srv.baseUrl}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        winnerName: 'Penipu',
        archetypeId: 'kevin_sultan',
        netWorth: 999_000_000,
        cash: 100_000_000,
        cycleRound: 5,
        gameMode: 'FAST',
      })
    });
    expect(unauthLb.status).toBe(401);

    const forgedLb = await fetch(`${srv.baseUrl}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        winnerName: 'Cheater',
        archetypeId: 'kevin_sultan',
        netWorth: 99_000_000_000,
        cash: 100_000_000,
        cycleRound: 5,
        gameMode: 'FAST',
      })
    });
    expect(forgedLb.status).toBe(400);

    const lb1 = await fetch(`${srv.baseUrl}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        winnerName: 'Kevin Sultan',
        archetypeId: 'kevin_sultan',
        netWorth: 250_000_000,
        cash: 120_000_000,
        cycleRound: 15,
        gameMode: 'FAST',
        reason: 'Mode Cepat selesai'
      })
    });
    expect(lb1.status).toBe(201);

    const lb2 = await fetch(`${srv.baseUrl}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        winnerName: 'Bambang UMR',
        archetypeId: 'bambang_umr',
        netWorth: 310_000_000,
        cash: 180_000_000,
        cycleRound: 22,
        gameMode: 'SURVIVAL',
        reason: 'Penyintas terakhir'
      })
    });
    expect(lb2.status).toBe(201);

    const lbRes = await fetch(`${srv.baseUrl}/api/leaderboard?gameMode=FAST`);
    const lbBody = (await lbRes.json()) as { data: Array<{ winnerName: string }>; count: number };
    expect(lbRes.status).toBe(200);
    expect(lbBody.count).toBe(1);
    expect(lbBody.data[0].winnerName).toBe('Kevin Sultan');
  });

  it('supports multiplayer room create, join, start, sync, and leave lifecycle', async () => {
    const srv = await startTestServer();
    activeClose = srv.close;

    const createRes = await fetch(`${srv.baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hostClientId: 'c1',
        hostName: 'HostSatu',
        archetypeId: 'bambang_umr',
        gameMode: 'FAST'
      })
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { data: { code: string; participants: unknown[] } };
    const code = created.data.code;
    expect(created.data.participants).toHaveLength(1);

    const openRoomsRes = await fetch(`${srv.baseUrl}/api/rooms`);
    const openRoomsBody = (await openRoomsRes.json()) as { count: number; data: Array<{ code: string }> };
    expect(openRoomsRes.status).toBe(200);
    expect(openRoomsBody.count).toBe(1);
    expect(openRoomsBody.data[0].code).toBe(code);

    const joinRes = await fetch(`${srv.baseUrl}/api/rooms/${code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: 'c2',
        name: 'TamuDua',
        archetypeId: 'kevin_sultan'
      })
    });
    expect(joinRes.status).toBe(200);
    const joined = (await joinRes.json()) as { data: { participants: unknown[] } };
    expect(joined.data.participants).toHaveLength(2);

    const startRes = await fetch(`${srv.baseUrl}/api/rooms/${code}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: 'c1',
        gameState: { cycleRound: 1, activePlayerIndex: 0 }
      })
    });
    expect(startRes.status).toBe(200);

    const syncRes = await fetch(`${srv.baseUrl}/api/rooms/${code}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: 'c1',
        gameState: { cycleRound: 1, activePlayerIndex: 1 }
      })
    });
    const syncBody = (await syncRes.json()) as { stateVersion: number };
    expect(syncRes.status).toBe(200);
    expect(syncBody.stateVersion).toBe(2);

    const leaveRes = await fetch(`${srv.baseUrl}/api/rooms/${code}/leave`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: 'c2' })
    });
    expect(leaveRes.status).toBe(200);
  });

  it('enforces operator-authorized legacy save claim policy and password change', async () => {
    const srv = await startTestServer();
    activeClose = srv.close;
    const token = await registerTestUser(srv.baseUrl, 'klaim@example.test');

    // Create a legacy save without ownerId directly in store
    const legacy = await srv.store.createSave({
      ownerId: '',
      title: 'Simpanan Lama Tanpa Pemilik',
      gameMode: 'SURVIVAL',
      cycleRound: 4,
      activePlayerIndex: 0,
      players: [],
      perimeterTiles: [],
      macro: {},
    });

    // Without LEGACY_CLAIM_SECRET header -> 403
    const prevSecret = process.env.LEGACY_CLAIM_SECRET;
    process.env.LEGACY_CLAIM_SECRET = 'operator-claim-secret-32-bytes-ok';
    try {
      const forbiddenRes = await fetch(`${srv.baseUrl}/api/saves/${legacy.id}/claim`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(forbiddenRes.status).toBe(403);

      // With matching operator secret -> 200 and now visible to owner
      const claimRes = await fetch(`${srv.baseUrl}/api/saves/${legacy.id}/claim`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-legacy-claim-secret': 'operator-claim-secret-32-bytes-ok',
        },
      });
      expect(claimRes.status).toBe(200);

      // Re-claiming already-owned save -> 404
      const secondToken = await registerTestUser(srv.baseUrl, 'penyusup@example.test');
      const hijackRes = await fetch(`${srv.baseUrl}/api/saves/${legacy.id}/claim`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secondToken}`,
          'x-legacy-claim-secret': 'operator-claim-secret-32-bytes-ok',
        },
      });
      expect(hijackRes.status).toBe(404);
    } finally {
      if (prevSecret === undefined) delete process.env.LEGACY_CLAIM_SECRET;
      else process.env.LEGACY_CLAIM_SECRET = prevSecret;
    }

    // Password change flow
    const badChange = await fetch(`${srv.baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword: 'salah', newPassword: 'kata-sandi-baru-123' }),
    });
    expect(badChange.status).toBe(401);

    const goodChange = await fetch(`${srv.baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        currentPassword: 'kata-sandi-uji-yang-kuat',
        newPassword: 'kata-sandi-baru-123',
      }),
    });
    expect(goodChange.status).toBe(200);

    const oldLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'klaim@example.test', password: 'kata-sandi-uji-yang-kuat' }),
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'klaim@example.test', password: 'kata-sandi-baru-123' }),
    });
    expect(newLogin.status).toBe(200);
  });

  it('enforces shared rate limits across two independent server instances', async () => {
    const sharedStore = new MemoryDatabaseStore('shared_rate_limit_db');
    const srvA = await startTestServer(sharedStore);
    const srvB = await startTestServer(sharedStore);
    activeClose = async () => {
      await srvA.close();
      await srvB.close();
    };

    // Register limit is 10/hour per connection address across sharedStore
    for (let i = 0; i < 10; i++) {
      const targetUrl = i % 2 === 0 ? srvA.baseUrl : srvB.baseUrl;
      const res = await fetch(`${targetUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: `multi${i}@example.test`, password: 'kata-sandi-uji-yang-kuat' }),
      });
      expect(res.status).toBe(201);
    }

    // 11th attempt on instance B must be blocked by shared counter
    const blockedRes = await fetch(`${srvB.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'multi10@example.test', password: 'kata-sandi-uji-yang-kuat' }),
    });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get('Retry-After')).toBeTruthy();
  });
});
