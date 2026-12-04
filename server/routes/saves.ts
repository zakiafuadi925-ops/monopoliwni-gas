import crypto from 'node:crypto';
import http from 'node:http';
import { DatabaseStore } from '../db';
import { parseJsonBody, sendJson, sendRequestError } from '../utils/http';
import { authenticateRequest } from '../auth';

function isValidClaimSecret(req: http.IncomingMessage): boolean {
  const configured = process.env.LEGACY_CLAIM_SECRET;
  const provided = req.headers['x-legacy-claim-secret'];
  if (!configured || typeof provided !== 'string') return false;
  const a = Buffer.from(configured);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function handleSavesRoutes(
  method: string,
  pathname: string,
  parsedUrl: URL,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  store: DatabaseStore,
  authSecret?: string,
): Promise<boolean> {
  if (pathname === '/api/saves' || /^\/api\/saves\/[^/]+(\/claim)?$/.test(pathname)) {
    let ownerId: string;
    try {
      ownerId = authenticateRequest(req, authSecret).id;
    } catch (error) {
      sendRequestError(res, error);
      return true;
    }

  const claimMatch = pathname.match(/^\/api\/saves\/([^/]+)\/claim$/);
  if (method === 'POST' && claimMatch) {
    if (!isValidClaimSecret(req)) {
      sendJson(res, 403, { error: 'Klaim simpanan lama memerlukan otorisasi operator yang sah.' });
      return true;
    }
    const saveId = decodeURIComponent(claimMatch[1]);
    const claimed = await store.claimLegacySave(saveId, ownerId);
    if (!claimed) {
      sendJson(res, 404, { error: 'Simpanan lama tanpa pemilik tidak ditemukan atau sudah diklaim.' });
      return true;
    }
    sendJson(res, 200, { data: claimed });
    return true;
  }

  if (method === 'GET' && pathname === '/api/saves') {
    const limitParam = Number(parsedUrl.searchParams.get('limit') ?? 20);
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(100, limitParam) : 20;
    const saves = await store.listSaves(ownerId, limit);
    sendJson(res, 200, { data: saves, count: saves.length });
    return true;
  }

  if (method === 'POST' && pathname === '/api/saves') {
    try {
      const body = await parseJsonBody(req);
      if (
        !Array.isArray(body.players) ||
        !Array.isArray(body.perimeterTiles) ||
        !body.macro ||
        typeof body.macro !== 'object'
      ) {
        sendJson(res, 400, { error: 'Field wajib: players (array), perimeterTiles (array), dan macro (object).' });
        return true;
      }

      const gameMode = body.gameMode === 'FAST' ? 'FAST' : 'SURVIVAL';
      const created = await store.createSave({
        id: typeof body.id === 'string' ? body.id : undefined,
        ownerId,
        title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : 'Sesi Monopoli WNI',
        gameMode,
        cycleRound: Number(body.cycleRound ?? 1),
        activePlayerIndex: Number(body.activePlayerIndex ?? 0),
        players: body.players,
        perimeterTiles: body.perimeterTiles,
        corruptionTiles: Array.isArray(body.corruptionTiles) ? body.corruptionTiles : undefined,
        macro: body.macro as Record<string, unknown>,
        activeLaws: Array.isArray(body.activeLaws) ? body.activeLaws : undefined
      });
      sendJson(res, 201, { data: created });
    } catch (error) {
      sendRequestError(res, error);
    }
    return true;
  }

  const saveIdMatch = pathname.match(/^\/api\/saves\/([^/]+)$/);
  if (!saveIdMatch) return false;

  const saveId = decodeURIComponent(saveIdMatch[1]);

  if (method === 'GET') {
    const found = await store.getSaveById(saveId, ownerId);
    if (!found) {
      sendJson(res, 404, { error: 'Data simpanan tidak ditemukan' });
      return true;
    }
    sendJson(res, 200, { data: found });
    return true;
  }

  if (method === 'PUT') {
    try {
      const body = await parseJsonBody(req);
      const updated = await store.updateSave(saveId, ownerId, {
        ...(typeof body.title === 'string' ? { title: body.title.trim() } : {}),
        ...(body.gameMode === 'FAST' || body.gameMode === 'SURVIVAL' ? { gameMode: body.gameMode } : {}),
        ...(body.cycleRound !== undefined ? { cycleRound: Number(body.cycleRound) } : {}),
        ...(body.activePlayerIndex !== undefined ? { activePlayerIndex: Number(body.activePlayerIndex) } : {}),
        ...(Array.isArray(body.players) ? { players: body.players } : {}),
        ...(Array.isArray(body.perimeterTiles) ? { perimeterTiles: body.perimeterTiles } : {}),
        ...(Array.isArray(body.corruptionTiles) ? { corruptionTiles: body.corruptionTiles } : {}),
        ...(body.macro && typeof body.macro === 'object' ? { macro: body.macro as Record<string, unknown> } : {}),
        ...(Array.isArray(body.activeLaws) ? { activeLaws: body.activeLaws } : {})
      });
      if (!updated) {
        sendJson(res, 404, { error: 'Data simpanan tidak ditemukan' });
        return true;
      }
      sendJson(res, 200, { data: updated });
    } catch (error) {
      sendRequestError(res, error);
    }
    return true;
  }

  if (method === 'DELETE') {
    const deleted = await store.deleteSave(saveId, ownerId);
    if (!deleted) {
      sendJson(res, 404, { error: 'Data simpanan tidak ditemukan' });
      return true;
    }
    sendJson(res, 200, { deleted: true, id: saveId });
    return true;
  }
  }

  return false;
}
