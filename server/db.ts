import crypto from 'node:crypto';

export interface GameSaveRecord {
  id: string;
  ownerId: string;
  title: string;
  gameMode: 'SURVIVAL' | 'FAST';
  cycleRound: number;
  activePlayerIndex: number;
  players: unknown[];
  perimeterTiles: unknown[];
  corruptionTiles?: unknown[];
  macro: Record<string, unknown>;
  activeLaws?: unknown[];
  createdAt: string;
  updatedAt: string;
}

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

export interface LeaderboardRecord {
  id: string;
  winnerName: string;
  archetypeId: string;
  netWorth: number;
  cash: number;
  cycleRound: number;
  gameMode: 'SURVIVAL' | 'FAST';
  reason: string;
  createdAt: string;
}

export interface DatabaseStatus {
  connected: boolean;
  mode: 'mongodb' | 'memory';
  dbName: string;
}

export interface DatabaseStore {
  getStatus(): DatabaseStatus;
  getUserByEmail(email: string): Promise<UserRecord | null>;
  getUserById(id: string): Promise<UserRecord | null>;
  createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord>;
  updateUserPassword(id: string, passwordHash: string, passwordSalt: string): Promise<boolean>;
  incrementRateLimitCounter(key: string, windowId: number, expiresAt: Date): Promise<number>;
  listSaves(ownerId: string, limit?: number): Promise<GameSaveRecord[]>;
  getSaveById(id: string, ownerId: string): Promise<GameSaveRecord | null>;
  createSave(input: Omit<GameSaveRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<GameSaveRecord>;
  updateSave(id: string, ownerId: string, input: Partial<Omit<GameSaveRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>): Promise<GameSaveRecord | null>;
  deleteSave(id: string, ownerId: string): Promise<boolean>;
  claimLegacySave(id: string, targetOwnerId: string): Promise<GameSaveRecord | null>;
  listLeaderboard(options?: { limit?: number; gameMode?: 'SURVIVAL' | 'FAST' }): Promise<LeaderboardRecord[]>;
  addLeaderboardEntry(input: Omit<LeaderboardRecord, 'id' | 'createdAt'>): Promise<LeaderboardRecord>;
  close(): Promise<void>;
}

/**
 * Store in-memory untuk pengujian otomatis & fallback lokal saat MONGODB_URI belum diset.
 */
export class MemoryDatabaseStore implements DatabaseStore {
  private saves = new Map<string, GameSaveRecord>();
  private users = new Map<string, UserRecord>();
  private rateLimitCounters = new Map<string, { count: number; expiresAt: number }>();
  private leaderboard: LeaderboardRecord[] = [];
  private dbName: string;

  constructor(dbName = 'monopoli_wni_memory') {
    this.dbName = dbName;
  }

  getStatus(): DatabaseStatus {
    return {
      connected: true,
      mode: 'memory',
      dbName: this.dbName
    };
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    return Array.from(this.users.values()).find(user => user.email === email) ?? null;
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    if (await this.getUserByEmail(input.email)) throw new Error('EMAIL_ALREADY_EXISTS');
    const user: UserRecord = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    this.users.set(user.id, user);
    return user;
  }

  async updateUserPassword(id: string, passwordHash: string, passwordSalt: string): Promise<boolean> {
    const existing = this.users.get(id);
    if (!existing) return false;
    this.users.set(id, { ...existing, passwordHash, passwordSalt });
    return true;
  }

  async incrementRateLimitCounter(key: string, windowId: number, expiresAt: Date): Promise<number> {
    const now = Date.now();
    for (const [counterKey, counter] of this.rateLimitCounters) {
      if (counter.expiresAt <= now) this.rateLimitCounters.delete(counterKey);
    }
    const counterKey = `${key}:${windowId}`;
    const counter = this.rateLimitCounters.get(counterKey) ?? { count: 0, expiresAt: expiresAt.getTime() };
    counter.count += 1;
    this.rateLimitCounters.set(counterKey, counter);
    return counter.count;
  }

  async listSaves(ownerId: string, limit = 20): Promise<GameSaveRecord[]> {
    return Array.from(this.saves.values())
      .filter(save => save.ownerId === ownerId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit);
  }

  async getSaveById(id: string, ownerId: string): Promise<GameSaveRecord | null> {
    const save = this.saves.get(id);
    return save?.ownerId === ownerId ? save : null;
  }

  async createSave(
    input: Omit<GameSaveRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<GameSaveRecord> {
    const now = new Date().toISOString();
    const record: GameSaveRecord = {
      ...input,
      id: input.id?.trim() || crypto.randomUUID(),
      createdAt: now,
      updatedAt: now
    };
    this.saves.set(record.id, record);
    return record;
  }

  async updateSave(
    id: string,
    ownerId: string,
    input: Partial<Omit<GameSaveRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ): Promise<GameSaveRecord | null> {
    const existing = this.saves.get(id);
    if (!existing || existing.ownerId !== ownerId) return null;

    const updated: GameSaveRecord = {
      ...existing,
      ...input,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString()
    };
    this.saves.set(id, updated);
    return updated;
  }

  async deleteSave(id: string, ownerId: string): Promise<boolean> {
    const existing = this.saves.get(id);
    return existing?.ownerId === ownerId ? this.saves.delete(id) : false;
  }

  async claimLegacySave(id: string, targetOwnerId: string): Promise<GameSaveRecord | null> {
    const targetUser = this.users.get(targetOwnerId);
    if (!targetUser) return null;
    const existing = this.saves.get(id);
    if (!existing || existing.ownerId) return null;
    const claimed: GameSaveRecord = {
      ...existing,
      ownerId: targetOwnerId,
      updatedAt: new Date().toISOString(),
    };
    this.saves.set(id, claimed);
    return claimed;
  }

  async listLeaderboard(options: { limit?: number; gameMode?: 'SURVIVAL' | 'FAST' } = {}): Promise<LeaderboardRecord[]> {
    const limit = options.limit ?? 10;
    return this.leaderboard
      .filter(entry => (!options.gameMode ? true : entry.gameMode === options.gameMode))
      .sort((a, b) => b.netWorth - a.netWorth)
      .slice(0, limit);
  }

  async addLeaderboardEntry(input: Omit<LeaderboardRecord, 'id' | 'createdAt'>): Promise<LeaderboardRecord> {
    const record: LeaderboardRecord = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString()
    };
    this.leaderboard.push(record);
    return record;
  }

  async close(): Promise<void> {
    this.saves.clear();
    this.users.clear();
    this.rateLimitCounters.clear();
    this.leaderboard = [];
  }
}

interface MongoCollectionLike<T> {
  find(filter?: Record<string, unknown>): {
    sort(spec: Record<string, 1 | -1>): {
      limit(n: number): { toArray(): Promise<T[]> };
    };
  };
  findOne(filter: Record<string, unknown>): Promise<T | null>;
  insertOne(doc: T): Promise<unknown>;
  findOneAndUpdate(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options: { returnDocument: 'after'; upsert?: boolean }
  ): Promise<T | null>;
  deleteOne(filter: Record<string, unknown>): Promise<{ deletedCount?: number }>;
  createIndex(spec: Record<string, 1 | -1>, options?: Record<string, unknown>): Promise<unknown>;
}

interface MongoDbLike {
  collection<T>(name: string): MongoCollectionLike<T>;
  command(cmd: Record<string, unknown>): Promise<unknown>;
}

interface MongoClientLike {
  connect(): Promise<unknown>;
  db(name: string): MongoDbLike;
  close(): Promise<void>;
}

/**
 * Implementasi DatabaseStore menggunakan driver resmi `mongodb`.
 */
export class MongoDatabaseStore implements DatabaseStore {
  private client: MongoClientLike;
  private db: MongoDbLike;
  private dbName: string;

  constructor(client: MongoClientLike, dbName: string) {
    this.client = client;
    this.dbName = dbName;
    this.db = client.db(dbName);
  }

  async initIndexes(): Promise<void> {
    const saves = this.db.collection<GameSaveRecord>('saves');
    const users = this.db.collection<UserRecord>('users');
    const rateLimits = this.db.collection<{ key: string; windowId: number; count: number; expiresAt: Date }>('rate_limits');
    const leaderboard = this.db.collection<LeaderboardRecord>('leaderboard');
    await saves.createIndex({ id: 1 }, { unique: true });
    await saves.createIndex({ updatedAt: -1 });
    await saves.createIndex({ ownerId: 1, updatedAt: -1 });
    await users.createIndex({ email: 1 }, { unique: true });
    await rateLimits.createIndex({ key: 1, windowId: 1 }, { unique: true });
    await rateLimits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await leaderboard.createIndex({ netWorth: -1 });
  }

  getStatus(): DatabaseStatus {
    return {
      connected: true,
      mode: 'mongodb',
      dbName: this.dbName
    };
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    const user = await this.db.collection<UserRecord>('users').findOne({ email });
    return user ? stripMongoId(user) : null;
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    const user = await this.db.collection<UserRecord>('users').findOne({ id });
    return user ? stripMongoId(user) : null;
  }

  async createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    const user: UserRecord = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    await this.db.collection<UserRecord>('users').insertOne({ ...user });
    return user;
  }

  async updateUserPassword(id: string, passwordHash: string, passwordSalt: string): Promise<boolean> {
    const result = await this.db
      .collection<UserRecord>('users')
      .findOneAndUpdate({ id }, { $set: { passwordHash, passwordSalt } }, { returnDocument: 'after' });
    return Boolean(result);
  }

  async incrementRateLimitCounter(key: string, windowId: number, expiresAt: Date): Promise<number> {
    const result = await this.db.collection<{ key: string; windowId: number; count: number; expiresAt: Date }>('rate_limits')
      .findOneAndUpdate(
        { key, windowId },
        { $inc: { count: 1 }, $setOnInsert: { key, windowId, expiresAt } },
        { returnDocument: 'after', upsert: true },
      );
    if (!result) throw new Error('Counter pembatasan laju gagal diperbarui.');
    return result.count;
  }

  async listSaves(ownerId: string, limit = 20): Promise<GameSaveRecord[]> {
    const rows = await this.db
      .collection<GameSaveRecord>('saves')
      .find({ ownerId })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .toArray();
    return rows.map(stripMongoId);
  }

  async getSaveById(id: string, ownerId: string): Promise<GameSaveRecord | null> {
    const row = await this.db.collection<GameSaveRecord>('saves').findOne({ id, ownerId });
    return row ? stripMongoId(row) : null;
  }

  async createSave(
    input: Omit<GameSaveRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<GameSaveRecord> {
    const now = new Date().toISOString();
    const record: GameSaveRecord = {
      ...input,
      id: input.id?.trim() || crypto.randomUUID(),
      createdAt: now,
      updatedAt: now
    };
    await this.db.collection<GameSaveRecord>('saves').insertOne({ ...record });
    return record;
  }

  async updateSave(
    id: string,
    ownerId: string,
    input: Partial<Omit<GameSaveRecord, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<GameSaveRecord | null> {
    const updated = await this.db
      .collection<GameSaveRecord>('saves')
      .findOneAndUpdate(
        { id, ownerId },
        {
          $set: {
            ...input,
            updatedAt: new Date().toISOString()
          }
        },
        { returnDocument: 'after' }
      );
    return updated ? stripMongoId(updated) : null;
  }

  async deleteSave(id: string, ownerId: string): Promise<boolean> {
    const result = await this.db.collection<GameSaveRecord>('saves').deleteOne({ id, ownerId });
    return (result.deletedCount ?? 0) > 0;
  }

  async claimLegacySave(id: string, targetOwnerId: string): Promise<GameSaveRecord | null> {
    const targetUser = await this.getUserById(targetOwnerId);
    if (!targetUser) return null;
    const claimed = await this.db.collection<GameSaveRecord>('saves').findOneAndUpdate(
      {
        id,
        $or: [{ ownerId: { $exists: false } }, { ownerId: '' }],
      },
      {
        $set: {
          ownerId: targetOwnerId,
          updatedAt: new Date().toISOString(),
        },
      },
      { returnDocument: 'after' }
    );
    return claimed ? stripMongoId(claimed) : null;
  }

  async listLeaderboard(options: { limit?: number; gameMode?: 'SURVIVAL' | 'FAST' } = {}): Promise<LeaderboardRecord[]> {
    const filter: Record<string, unknown> = options.gameMode ? { gameMode: options.gameMode } : {};
    const rows = await this.db
      .collection<LeaderboardRecord>('leaderboard')
      .find(filter)
      .sort({ netWorth: -1 })
      .limit(options.limit ?? 10)
      .toArray();
    return rows.map(stripMongoId);
  }

  async addLeaderboardEntry(input: Omit<LeaderboardRecord, 'id' | 'createdAt'>): Promise<LeaderboardRecord> {
    const record: LeaderboardRecord = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString()
    };
    await this.db.collection<LeaderboardRecord>('leaderboard').insertOne({ ...record });
    return record;
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}

function stripMongoId<T extends object>(doc: T): T {
  const clone = { ...(doc as Record<string, unknown>) };
  delete clone._id;
  return clone as T;
}

/**
 * Menghubungkan ke MongoDB jika `MONGODB_URI` tersedia dan driver `mongodb` terpasang;
 * jika tidak, fallback ke `MemoryDatabaseStore` agar API tetap siap dicoba secara lokal.
 */
export async function connectDatabase(): Promise<DatabaseStore> {
  const uri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB_NAME?.trim() || 'monopoli_wni';

  if (!uri) {
    console.warn('[DB] MONGODB_URI belum diset — memakai penyimpanan in-memory sementara.');
    return new MemoryDatabaseStore(dbName);
  }

  try {
    const driverPackage = 'mongodb';
    const mongoModule = (await import(driverPackage)) as {
      MongoClient: new (connectionUri: string) => MongoClientLike;
    };
    const client = new mongoModule.MongoClient(uri);
    await client.connect();
    await client.db(dbName).command({ ping: 1 });

    const store = new MongoDatabaseStore(client, dbName);
    await store.initIndexes();
    console.log(`[DB] Terhubung ke MongoDB (database: ${dbName})`);
    return store;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[DB] Gagal terhubung ke MongoDB (${msg}) — fallback ke penyimpanan in-memory.`);
    return new MemoryDatabaseStore(dbName);
  }
}

const globalForDb = globalThis as typeof globalThis & {
  __monopoliWniDbPromise?: Promise<DatabaseStore>;
};

/**
 * Mengembalikan instance DatabaseStore yang di-cache antar pemanggilan serverless (Vercel).
 */
export function getCachedDatabase(): Promise<DatabaseStore> {
  if (!globalForDb.__monopoliWniDbPromise) {
    globalForDb.__monopoliWniDbPromise = connectDatabase().catch(err => {
      globalForDb.__monopoliWniDbPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__monopoliWniDbPromise;
}
