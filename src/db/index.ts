import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";

const dbPath = path.resolve(process.cwd(), process.env.DATABASE_PATH || "./data/pyq.db");

function ensureSchema(sqlite: DatabaseSync) {
  sqlite.exec("PRAGMA journal_mode = WAL;");
  sqlite.exec("PRAGMA foreign_keys = ON;");

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT,
      weight_frequency REAL NOT NULL DEFAULT 0.5,
      weight_recency REAL NOT NULL DEFAULT 0.25,
      weight_marks REAL NOT NULL DEFAULT 0.25,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS units (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      unit_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '',
      UNIQUE(subject_id, unit_number)
    );

    CREATE TABLE IF NOT EXISTS papers (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      file_hash TEXT NOT NULL,
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      page_count INTEGER,
      year INTEGER,
      session TEXT,
      metadata_confirmed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'uploaded',
      error_message TEXT,
      raw_ai_cache TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(subject_id, file_hash)
    );
    CREATE INDEX IF NOT EXISTS ix_papers_subject_year ON papers(subject_id, year);

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
      number TEXT,
      part TEXT,
      sub_part TEXT,
      text_original TEXT NOT NULL,
      text_normalized TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      marks INTEGER,
      page INTEGER NOT NULL DEFAULT 1,
      is_either_or INTEGER NOT NULL DEFAULT 0,
      confidence REAL NOT NULL DEFAULT 1,
      needs_review INTEGER NOT NULL DEFAULT 0,
      unit_id TEXT REFERENCES units(id) ON DELETE SET NULL,
      embedding_json TEXT,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ix_questions_paper_page ON questions(paper_id, page);

    CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      representative_question_id TEXT REFERENCES questions(id) ON DELETE SET NULL,
      label_override TEXT,
      is_not_important INTEGER NOT NULL DEFAULT 0,
      times_asked INTEGER NOT NULL DEFAULT 0,
      score REAL NOT NULL DEFAULT 0,
      priority_label TEXT NOT NULL DEFAULT 'If time permits',
      rank_reason TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ix_groups_subject_score ON groups(subject_id, score);

    CREATE TABLE IF NOT EXISTS group_members (
      group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS ix_group_members_group ON group_members(group_id);

    CREATE TABLE IF NOT EXISTS pair_judgements (
      question_a_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      question_b_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      verdict TEXT NOT NULL,
      reason TEXT NOT NULL,
      model TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(question_a_id, question_b_id)
    );

    CREATE TABLE IF NOT EXISTS user_overrides (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      undone INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ix_user_overrides_subject ON user_overrides(subject_id);
  `);
}

declare global {
  // eslint-disable-next-line no-var
  var __pyqNodeSqlite: DatabaseSync | undefined;
}

function getSqlite(): DatabaseSync {
  if (!globalThis.__pyqNodeSqlite) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const sqlite = new DatabaseSync(dbPath);
    ensureSchema(sqlite);
    globalThis.__pyqNodeSqlite = sqlite;
  }
  return globalThis.__pyqNodeSqlite;
}

function toSqlParams(params: unknown[]): SQLInputValue[] {
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === "boolean") return p ? 1 : 0;
    if (typeof p === "string" || typeof p === "number" || typeof p === "bigint") return p;
    if (p instanceof Uint8Array) return p;
    return String(p);
  });
}

export const db = drizzle(
  async (sql, params, method) => {
    const sqlite = getSqlite();
    const stmt = sqlite.prepare(sql);
    const bound = toSqlParams(params);

    if (method === "run") {
      stmt.run(...bound);
      return { rows: [] };
    }

    // Use setReturnArrays(true) when available in Node's DatabaseSync, else Object.values
    if (method === "get") {
      const row = stmt.get(...bound) as Record<string, unknown> | undefined;
      return { rows: row ? (Object.values(row) as unknown[]) : (undefined as unknown as unknown[]) };
    }

    const rows = stmt.all(...bound) as Array<Record<string, unknown>>;
    return {
      rows: rows.map((r) => Object.values(r)),
    };
  },
  { schema }
);

export { schema, getSqlite };
