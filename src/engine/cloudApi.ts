import { GameMode } from '../types/game';
import { NewGameSnapshotInput, SavedGameSnapshot } from './persistence';

export interface CloudSaveRecord extends SavedGameSnapshot {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface CloudLeaderboardEntry {
  id: string;
  winnerName: string;
  archetypeId: string;
  netWorth: number;
  cash: number;
  cycleRound: number;
  gameMode: GameMode;
  reason: string;
  createdAt: string;
}

export interface CloudApiOptions {
  baseUrl?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface CloudAuthUser { id: string; email: string }

let cloudAccessToken: string | null = null;
let cloudAuthUser: CloudAuthUser | null = null;

export function getCloudAuthUser(): CloudAuthUser | null { return cloudAuthUser; }

export function clearCloudAuth(): void {
  cloudAccessToken = null;
  cloudAuthUser = null;
}

export async function validateCloudSession(options: CloudApiOptions = {}): Promise<CloudAuthUser | null> {
  if (!cloudAccessToken) return null;
  try {
    const response = await fetchWithTimeout(
      `${getApiBaseUrl(options.baseUrl)}/api/auth/me`,
      { method: 'GET', headers: authenticatedHeaders() },
      options,
    );
    const result = await response.json() as { data?: { user?: CloudAuthUser } };
    if (!response.ok || !result.data?.user) {
      clearCloudAuth();
      return null;
    }
    cloudAuthUser = result.data.user;
    return cloudAuthUser;
  } catch {
    return cloudAuthUser;
  }
}

function authenticatedHeaders(headers?: HeadersInit): Headers {
  const result = new Headers(headers);
  if (cloudAccessToken) result.set('Authorization', `Bearer ${cloudAccessToken}`);
  return result;
}

export async function authenticateCloudUser(
  email: string,
  password: string,
  mode: 'login' | 'register',
  options: CloudApiOptions = {},
): Promise<{ user: CloudAuthUser; error?: undefined } | { user?: undefined; error: string }> {
  try {
    const response = await fetchWithTimeout(`${getApiBaseUrl(options.baseUrl)}/api/auth/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }, options);
    const result = await response.json() as {
      data?: { user?: CloudAuthUser; accessToken?: string };
      error?: string;
    };
    if (!response.ok || !result.data?.user || !result.data.accessToken) {
      return { error: result.error || 'Autentikasi gagal. Periksa koneksi dan data akun.' };
    }
    cloudAccessToken = result.data.accessToken;
    cloudAuthUser = result.data.user;
    return { user: cloudAuthUser };
  } catch {
    return { error: 'Server akun tidak dapat dihubungi.' };
  }
}

let detectedBaseUrl: string | null = null;

export function getApiBaseUrl(overrideUrl?: string): string {
  if (overrideUrl) return overrideUrl.replace(/\/$/, '');
  const env = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
  const raw = env?.VITE_API_URL || env?.VITE_AI_PROXY_URL;
  if (raw) return String(raw).replace(/\/$/, '');
  if (detectedBaseUrl) return detectedBaseUrl;

  if (typeof window !== 'undefined' && window.location?.origin) {
    if (env?.DEV) {
      return `${window.location.protocol}//${window.location.hostname}:3001`;
    }
    return window.location.origin;
  }

  return 'http://localhost:3001';
}

export function setDetectedApiBaseUrl(url: string): void {
  detectedBaseUrl = url.replace(/\/$/, '');
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  options: CloudApiOptions = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 2500;
  const fetchFn = options.fetchFn ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkBackendHealth(
  options: CloudApiOptions = {}
): Promise<{ online: boolean; mode?: 'mongodb' | 'memory'; dbName?: string }> {
  const env = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
  const hasExplicitUrl = Boolean(options.baseUrl || env?.VITE_API_URL || env?.VITE_AI_PROXY_URL);
  const sameOrigin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : null;
  const candidates = hasExplicitUrl
    ? [getApiBaseUrl(options.baseUrl)]
    : Array.from(
        new Set([
          ...(sameOrigin ? [sameOrigin] : []),
          getApiBaseUrl(),
          'http://localhost:3001',
          'http://localhost:3002'
        ])
      );

  for (const baseUrl of candidates) {
    try {
      const res = await fetchWithTimeout(`${baseUrl}/api/health`, { method: 'GET' }, options);
      if (!res.ok) continue;
      const data = (await res.json()) as {
        ok?: boolean;
        database?: { mode?: 'mongodb' | 'memory'; dbName?: string };
      };
      if (data.ok) {
        if (!hasExplicitUrl) setDetectedApiBaseUrl(baseUrl);
        return {
          online: true,
          mode: data.database?.mode,
          dbName: data.database?.dbName
        };
      }
    } catch {
      // Coba kandidat port berikutnya
    }
  }
  return { online: false };
}

export async function listCloudSaves(limit = 5, options: CloudApiOptions = {}): Promise<CloudSaveRecord[]> {
  try {
    const res = await fetchWithTimeout(
      `${getApiBaseUrl(options.baseUrl)}/api/saves?limit=${limit}`,
      { method: 'GET', headers: authenticatedHeaders() },
      options
    );
    if (!res.ok) return [];
    const body = (await res.json()) as { data?: CloudSaveRecord[] };
    return Array.isArray(body.data) ? body.data : [];
  } catch {
    return [];
  }
}

export async function saveGameToCloud(
  snapshot: NewGameSnapshotInput,
  title: string,
  existingId?: string | null,
  options: CloudApiOptions = {}
): Promise<CloudSaveRecord | null> {
  try {
    const baseUrl = getApiBaseUrl(options.baseUrl);
    const url = existingId ? `${baseUrl}/api/saves/${encodeURIComponent(existingId)}` : `${baseUrl}/api/saves`;
    const method = existingId ? 'PUT' : 'POST';

    const res = await fetchWithTimeout(
      url,
      {
        method,
        headers: authenticatedHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          title,
          ...snapshot,
          version: 1,
          savedAt: new Date().toISOString()
        })
      },
      options
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: CloudSaveRecord };
    return body.data ?? null;
  } catch {
    return null;
  }
}

export async function deleteCloudSave(id: string, options: CloudApiOptions = {}): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(
      `${getApiBaseUrl(options.baseUrl)}/api/saves/${encodeURIComponent(id)}`,
      { method: 'DELETE', headers: authenticatedHeaders() },
      options
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchGlobalLeaderboard(
  gameMode?: GameMode,
  limit = 5,
  options: CloudApiOptions = {}
): Promise<{ entries: CloudLeaderboardEntry[]; online: boolean }> {
  try {
    const query = new URLSearchParams({ limit: String(limit) });
    if (gameMode) query.set('gameMode', gameMode);
    const res = await fetchWithTimeout(
      `${getApiBaseUrl(options.baseUrl)}/api/leaderboard?${query.toString()}`,
      { method: 'GET' },
      options
    );
    if (!res.ok) return { entries: [], online: false };
    const body = (await res.json()) as { data?: CloudLeaderboardEntry[] };
    return {
      entries: Array.isArray(body.data) ? body.data : [],
      online: true
    };
  } catch {
    return { entries: [], online: false };
  }
}

export async function submitLeaderboardScore(
  payload: Omit<CloudLeaderboardEntry, 'id' | 'createdAt'>,
  options: CloudApiOptions = {}
): Promise<CloudLeaderboardEntry | null> {
  if (!cloudAccessToken) return null;
  try {
    const res = await fetchWithTimeout(
      `${getApiBaseUrl(options.baseUrl)}/api/leaderboard`,
      {
        method: 'POST',
        headers: authenticatedHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      },
      options
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: CloudLeaderboardEntry };
    return body.data ?? null;
  } catch {
    return null;
  }
}
