import http from 'node:http';

export class ApiRequestError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.statusCode = statusCode;
  }
}

export function applyApiCorsHeaders(req: http.IncomingMessage, res: http.ServerResponse): void {
  const origin = req.headers.origin;
  if (!origin) return;

  const configuredOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  let allowed = configuredOrigins.includes(origin);

  if (!allowed && process.env.NODE_ENV !== 'production') {
    try {
      const parsedOrigin = new URL(origin);
      allowed =
        parsedOrigin.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(parsedOrigin.hostname) &&
        parsedOrigin.port === '3000';
    } catch {
      allowed = false;
    }
  }

  if (!allowed) return;

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Vary', 'Origin');
}

export function sendJson(res: http.ServerResponse, statusCode: number, payload?: unknown): void {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8'
  });
  if (statusCode === 204 || payload === undefined) {
    res.end();
    return;
  }
  res.end(JSON.stringify(payload));
}

export function sendRequestError(res: http.ServerResponse, error: unknown): void {
  const statusCode = error instanceof ApiRequestError ? error.statusCode : 400;
  const message = error instanceof Error ? error.message : 'Payload tidak valid';
  sendJson(res, statusCode, { error: message });
}

export function readRequestBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;
    const maxBytes = 2 * 1024 * 1024;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        reject(new ApiRequestError('Ukuran body melebihi batas 2 MB.', 413));
        return;
      }
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

export async function parseJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const raw = await readRequestBody(req);
  if (!raw.trim()) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ApiRequestError('Body JSON harus berupa objek.', 400);
  }
  return parsed as Record<string, unknown>;
}
