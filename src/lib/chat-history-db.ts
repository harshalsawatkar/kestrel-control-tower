import fs from "node:fs";
import path from "node:path";
import { CONFIG } from "./config";

export interface ChatSessionSummary {
  id: string;
  personaId: string;
  title: string;
  period: string;
  region: string;
  unit: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSessionRecord extends ChatSessionSummary {
  messages: unknown[];
}

interface SqliteSyncHandle {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    run: (...params: unknown[]) => unknown;
    get: (...params: unknown[]) => Record<string, unknown> | undefined;
    all: (...params: unknown[]) => Array<Record<string, unknown>>;
  };
}

const globalForHistoryDb = globalThis as unknown as {
  __kestrelHistorySqlite?: SqliteSyncHandle | null;
  __kestrelHistoryInitTried?: boolean;
};

export function getChatHistoryDbPath(): string {
  return path.resolve(CONFIG.cacheDir, "copilot_history.db");
}

function getFallbackJsonPath(): string {
  return path.resolve(CONFIG.cacheDir, "copilot_history_fallback.json");
}

async function getSqliteHandle(): Promise<SqliteSyncHandle | null> {
  if (globalForHistoryDb.__kestrelHistoryInitTried) {
    return globalForHistoryDb.__kestrelHistorySqlite ?? null;
  }
  globalForHistoryDb.__kestrelHistoryInitTried = true;

  try {
    fs.mkdirSync(CONFIG.cacheDir, { recursive: true });
    const nodeSqlite = await import("node:sqlite");
    const db = new nodeSqlite.DatabaseSync(getChatHistoryDbPath()) as unknown as SqliteSyncHandle;
    db.exec(`
      CREATE TABLE IF NOT EXISTS chat_sessions (
        id TEXT PRIMARY KEY,
        persona_id TEXT NOT NULL,
        title TEXT NOT NULL,
        period TEXT NOT NULL,
        region TEXT NOT NULL,
        unit TEXT NOT NULL,
        messages_json TEXT NOT NULL,
        message_count INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_chat_sessions_updated
        ON chat_sessions(persona_id, updated_at DESC);
    `);
    globalForHistoryDb.__kestrelHistorySqlite = db;
    return db;
  } catch {
    globalForHistoryDb.__kestrelHistorySqlite = null;
    return null;
  }
}

function readFallbackStore(): ChatSessionRecord[] {
  const p = getFallbackJsonPath();
  if (!fs.existsSync(p)) return [];
  try {
    return JSON.parse(fs.readFileSync(p, "utf-8")) as ChatSessionRecord[];
  } catch {
    return [];
  }
}

function writeFallbackStore(rows: ChatSessionRecord[]): void {
  fs.mkdirSync(CONFIG.cacheDir, { recursive: true });
  fs.writeFileSync(getFallbackJsonPath(), JSON.stringify(rows, null, 2));
}

export async function listChatSessions(personaId?: string): Promise<ChatSessionSummary[]> {
  const db = await getSqliteHandle();
  if (db) {
    const rows = personaId
      ? db
          .prepare(
            `SELECT id, persona_id, title, period, region, unit, message_count, created_at, updated_at
             FROM chat_sessions
             WHERE persona_id = ?
             ORDER BY updated_at DESC
             LIMIT 50`
          )
          .all(personaId)
      : db
          .prepare(
            `SELECT id, persona_id, title, period, region, unit, message_count, created_at, updated_at
             FROM chat_sessions
             ORDER BY updated_at DESC
             LIMIT 50`
          )
          .all();

    return rows.map((r) => ({
      id: String(r.id),
      personaId: String(r.persona_id),
      title: String(r.title),
      period: String(r.period),
      region: String(r.region),
      unit: String(r.unit),
      messageCount: Number(r.message_count),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  const all = readFallbackStore();
  return all
    .filter((s) => (!personaId ? true : s.personaId === personaId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 50)
    .map(({ messages: _m, ...summary }) => summary);
}

export async function getChatSessionById(id: string): Promise<ChatSessionRecord | null> {
  const db = await getSqliteHandle();
  if (db) {
    const row = db
      .prepare(
        `SELECT id, persona_id, title, period, region, unit, messages_json, message_count, created_at, updated_at
         FROM chat_sessions
         WHERE id = ?`
      )
      .get(id);
    if (!row) return null;
    let messages: unknown[] = [];
    try {
      messages = JSON.parse(String(row.messages_json || "[]"));
    } catch {
      messages = [];
    }
    return {
      id: String(row.id),
      personaId: String(row.persona_id),
      title: String(row.title),
      period: String(row.period),
      region: String(row.region),
      unit: String(row.unit),
      messageCount: Number(row.message_count),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      messages,
    };
  }

  return readFallbackStore().find((s) => s.id === id) || null;
}

export async function upsertChatSession(input: {
  id: string;
  personaId: string;
  title: string;
  period: string;
  region: string;
  unit: string;
  messages: unknown[];
}): Promise<ChatSessionSummary> {
  const now = new Date().toISOString();
  const cleanTitle = input.title.trim().slice(0, 120) || "Untitled Supply Chain Query";
  const msgCount = Array.isArray(input.messages) ? input.messages.length : 0;
  const messagesJson = JSON.stringify(input.messages || []);

  const db = await getSqliteHandle();
  if (db) {
    const existing = db
      .prepare(`SELECT created_at FROM chat_sessions WHERE id = ?`)
      .get(input.id);
    const createdAt = existing?.created_at ? String(existing.created_at) : now;

    db.prepare(
      `INSERT INTO chat_sessions (
         id, persona_id, title, period, region, unit, messages_json, message_count, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         period = excluded.period,
         region = excluded.region,
         unit = excluded.unit,
         messages_json = excluded.messages_json,
         message_count = excluded.message_count,
         updated_at = excluded.updated_at`
    ).run(
      input.id,
      input.personaId,
      cleanTitle,
      input.period,
      input.region,
      input.unit,
      messagesJson,
      msgCount,
      createdAt,
      now
    );

    return {
      id: input.id,
      personaId: input.personaId,
      title: cleanTitle,
      period: input.period,
      region: input.region,
      unit: input.unit,
      messageCount: msgCount,
      createdAt,
      updatedAt: now,
    };
  }

  const all = readFallbackStore();
  const idx = all.findIndex((s) => s.id === input.id);
  const createdAt = idx >= 0 ? all[idx].createdAt : now;
  const record: ChatSessionRecord = {
    id: input.id,
    personaId: input.personaId,
    title: cleanTitle,
    period: input.period,
    region: input.region,
    unit: input.unit,
    messageCount: msgCount,
    createdAt,
    updatedAt: now,
    messages: input.messages || [],
  };
  if (idx >= 0) all[idx] = record;
  else all.unshift(record);
  writeFallbackStore(all);

  const { messages: _m, ...summary } = record;
  return summary;
}

export async function deleteChatSession(id: string): Promise<void> {
  const db = await getSqliteHandle();
  if (db) {
    db.prepare(`DELETE FROM chat_sessions WHERE id = ?`).run(id);
    return;
  }
  writeFallbackStore(readFallbackStore().filter((s) => s.id !== id));
}

export async function clearChatSessionsForPersona(personaId?: string): Promise<void> {
  const db = await getSqliteHandle();
  if (db) {
    if (personaId) {
      db.prepare(`DELETE FROM chat_sessions WHERE persona_id = ?`).run(personaId);
    } else {
      db.prepare(`DELETE FROM chat_sessions`).run();
    }
    return;
  }
  if (!personaId) {
    writeFallbackStore([]);
  } else {
    writeFallbackStore(readFallbackStore().filter((s) => s.personaId !== personaId));
  }
}
