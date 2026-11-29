import type { SqliteAdapter, PreparedStatement, RunResult } from "./types";

// Compiling an SQL text costs more than running it, and the request path runs the same few dozen
// texts for every request (settings, feature flags, model limits, pricing, usage). The compiled
// statements are kept per database, the least recently used one leaves first, like the node:sqlite
// adapter does. A statement that sqlite finds stale after a schema change is compiled again by sqlite.
const MAX_STMT_CACHE_SIZE = 200;

export function createBetterSqliteAdapter(db: import("better-sqlite3").Database): SqliteAdapter {
  const stmtCache = new Map<string, import("better-sqlite3").Statement>();

  function getCached(sql: string): import("better-sqlite3").Statement {
    let stmt = stmtCache.get(sql);
    if (stmt) {
      stmtCache.delete(sql);
      stmtCache.set(sql, stmt);
      return stmt;
    }
    stmt = db.prepare(sql);
    if (stmtCache.size >= MAX_STMT_CACHE_SIZE) {
      const oldest = stmtCache.keys().next().value;
      if (oldest !== undefined) stmtCache.delete(oldest);
    }
    stmtCache.set(sql, stmt);
    return stmt;
  }

  return {
    driver: "better-sqlite3",

    get open() {
      return db.open;
    },

    get name() {
      return db.name;
    },

    prepare(sql: string): PreparedStatement {
      const stmt = getCached(sql);
      return {
        run: (...params: unknown[]): RunResult => stmt.run(...params) as unknown as RunResult,
        get: (...params: unknown[]): unknown => stmt.get(...params),
        all: (...params: unknown[]): unknown[] => stmt.all(...params),
      };
    },

    exec(sql: string): void {
      db.exec(sql);
    },

    pragma(pragmaStr: string, options?: { simple?: boolean }): unknown {
      return db.pragma(pragmaStr, options);
    },

    transaction<T>(fn: (...args: unknown[]) => T): (...args: unknown[]) => T {
      return db.transaction(fn) as (...args: unknown[]) => T;
    },

    immediate(fn: () => void): void {
      (db.transaction(fn) as unknown as { immediate: () => void }).immediate();
    },

    async backup(destination: string): Promise<void> {
      await db.backup(destination);
    },

    checkpoint(mode = "TRUNCATE"): void {
      try {
        db.pragma(`wal_checkpoint(${mode})`);
      } catch {}
    },

    close(): void {
      stmtCache.clear();
      db.close();
    },

    get raw() {
      return db;
    },
  };
}
