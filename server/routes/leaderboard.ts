import http from 'node:http';
import { authenticateRequest } from '../auth';
import { DatabaseStore } from '../db';
import { consumeRateLimit } from '../rateLimit';
import { parseJsonBody, sendJson, sendRequestError } from '../utils/http';

const VALID_ARCHETYPE_IDS = new Set([
  'bambang_umr',
  'pak_joko_asn',
  'jessica_jaksel',
  'daud_politisi',
  'kevin_sultan',
  'raka_startup',
  'haji_mandor',
  'sri_aktivis',
]);

const MAX_LEADERBOARD_NET_WORTH = 5_000_000_000;
const MAX_LEADERBOARD_ROUNDS = 500;
const LEADERBOARD_SUBMIT_LIMIT = 10;
const LEADERBOARD_SUBMIT_WINDOW_MS = 15 * 60 * 1000;

export async function handleLeaderboardRoutes(
  method: string,
  pathname: string,
  parsedUrl: URL,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  store: DatabaseStore,
  authSecret?: string
): Promise<boolean> {
  if (method === 'GET' && pathname === '/api/leaderboard') {
    const limitParam = Number(parsedUrl.searchParams.get('limit') ?? 10);
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(100, limitParam) : 10;
    const modeParam = parsedUrl.searchParams.get('gameMode');
    const gameMode = modeParam === 'FAST' || modeParam === 'SURVIVAL' ? modeParam : undefined;

    const entries = await store.listLeaderboard({ limit, gameMode });
    sendJson(res, 200, { data: entries, count: entries.length });
    return true;
  }

  if (method === 'POST' && pathname === '/api/leaderboard') {
    let user;
    try {
      user = authenticateRequest(req, authSecret);
    } catch (error) {
      sendRequestError(res, error);
      return true;
    }

    const rate = await consumeRateLimit(
      store,
      `leaderboard:submit:${user.id}`,
      LEADERBOARD_SUBMIT_LIMIT,
      LEADERBOARD_SUBMIT_WINDOW_MS
    );
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      sendJson(res, 429, { error: 'Terlalu banyak pengiriman skor leaderboard. Coba lagi nanti.' });
      return true;
    }

    try {
      const body = await parseJsonBody(req);
      const winnerName = typeof body.winnerName === 'string' ? body.winnerName.trim() : '';
      const netWorth = typeof body.netWorth === 'number' ? body.netWorth : Number.NaN;
      const cash = body.cash === undefined ? 0 : Number(body.cash);
      const cycleRound = body.cycleRound === undefined ? 1 : Number(body.cycleRound);
      const archetypeId = typeof body.archetypeId === 'string' ? body.archetypeId : 'bambang_umr';
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 160) : 'Menang permainan';

      if (!winnerName || winnerName.length > 60 || !Number.isFinite(netWorth)) {
        sendJson(res, 400, { error: 'Field wajib: winnerName (1-60 karakter) dan netWorth (angka valid).' });
        return true;
      }

      if (!VALID_ARCHETYPE_IDS.has(archetypeId)) {
        sendJson(res, 400, { error: 'archetypeId karakter tidak valid.' });
        return true;
      }

      if (netWorth < 0 || netWorth > MAX_LEADERBOARD_NET_WORTH) {
        sendJson(res, 400, { error: 'Nilai netWorth di luar batas wajar permainan.' });
        return true;
      }

      if (!Number.isFinite(cash) || cash < 0 || cash > netWorth) {
        sendJson(res, 400, { error: 'Nilai cash tidak valid atau melebihi netWorth.' });
        return true;
      }

      if (!Number.isInteger(cycleRound) || cycleRound < 1 || cycleRound > MAX_LEADERBOARD_ROUNDS) {
        sendJson(res, 400, { error: 'Nilai cycleRound harus bilangan bulat 1 sampai 500.' });
        return true;
      }

      const entry = await store.addLeaderboardEntry({
        winnerName,
        archetypeId,
        netWorth: Math.round(netWorth),
        cash: Math.round(cash),
        cycleRound,
        gameMode: body.gameMode === 'FAST' ? 'FAST' : 'SURVIVAL',
        reason: reason || 'Menang permainan',
      });
      sendJson(res, 201, { data: entry });
    } catch (error) {
      sendRequestError(res, error);
    }
    return true;
  }

  return false;
}
