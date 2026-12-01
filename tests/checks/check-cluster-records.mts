// Every request is recorded once, also when several processes write one database at once (two
// gateways on one data folder during an update, the command line tool beside the server, a
// hosting panel with two workers):
//   - a read-then-write (the usage row, the token-limit counter) takes the write lock when it
//     begins, so it waits for another process instead of failing at once with SQLITE_BUSY;
//   - the usage de-duplication tells two requests apart by their request id, while the same
//     request recorded twice stays one row; a row without a request id keeps the old de-dup.
// The processes are child processes of this check. No server.
//
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-cluster-records.mts
import { spawn } from "node:child_process";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

import { createNodeSqliteAdapterFromDatabase } from "../../src/lib/db/adapters/nodeSqliteShared.ts";
import { getDbInstance } from "../../src/lib/db/core.ts";
import { upsertTokenLimit, getWindowUsage } from "../../src/lib/db/tokenLimits.ts";
import { recordTokenUsage } from "../../open-sse/services/tokenLimitCounter.ts";
import { saveRequestUsage } from "../../src/lib/usage/usageHistory.ts";
import { resetManagementPassword } from "../../bin/cli/sqlite.mjs";

const PROCESSES = 4;
const ROWS = 60;
const TOKENS_PER_REQUEST = 7;
const KEY = "zz-cluster-key";
// Its own key: a cold counter is seeded from the usage rows of its key.
const COUNTER_KEY = "zz-counter-key";

type Db = {
  prepare: (sql: string) => {
    run: (...a: unknown[]) => unknown;
    get: (...a: unknown[]) => unknown;
  };
};

async function child(index: number) {
  const db = getDbInstance() as unknown as Db;
  db.prepare("SELECT 1").get();
  console.log("ready");
  await new Promise<void>((resolve) => {
    readline.createInterface({ input: process.stdin }).once("line", () => resolve());
  });
  for (let i = 0; i < ROWS; i++) {
    // Distinct token counts: no row can be taken for a duplicate, a missing row is a lost write.
    await saveRequestUsage({
      provider: "zz-provider",
      model: "zz-model",
      tokens: { input: index * 1000 + i + 1, output: 1 },
      status: "200",
      success: true,
      latencyMs: 1,
      apiKeyId: KEY,
      requestId: `p${index}-r${i}`,
    });
    recordTokenUsage(COUNTER_KEY, "zz-counter-provider", "zz-counter-model", TOKENS_PER_REQUEST);
    await new Promise((resolve) => setImmediate(resolve));
  }
  await new Promise((resolve) => setTimeout(resolve, 50));
  process.exit(0);
}

if (process.env.CLUSTER_CHILD) {
  await child(Number(process.env.CLUSTER_CHILD));
} else {
  let failed = 0;
  const check = (name: string, ok: boolean, detail = "") => {
    if (!ok) failed++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  };
  const db = getDbInstance() as unknown as Db;
  const count = (where: string, ...params: unknown[]) =>
    (
      db.prepare(`SELECT COUNT(*) AS n FROM usage_history WHERE ${where}`).get(...params) as {
        n: number;
      }
    ).n;
  // A query on the request id column answers nothing (not an error) where the column is missing.
  const tryGet = <T,>(sql: string, ...params: unknown[]): T | undefined => {
    try {
      return db.prepare(sql).get(...params) as T | undefined;
    } catch {
      return undefined;
    }
  };

  // 1. Two requests with the same model and counts in the same millisecond are two rows; one
  //    request recorded twice is one row; rows without a request id keep the old de-dup and are
  //    never taken for a request that has one.
  {
    const base = {
      provider: "zz-provider",
      model: "zz-same",
      tokens: { input: 10, output: 3 },
      status: "200",
      success: true,
      latencyMs: 5,
      timestamp: "2026-01-01T00:00:00.000Z",
      apiKeyId: "zz-key",
    };
    const same = "model = 'zz-same'";
    await saveRequestUsage({ ...base, requestId: "req-a" });
    await saveRequestUsage({ ...base, requestId: "req-b" });
    check("two requests in one millisecond with the same counts are two rows", count(same) === 2);
    await saveRequestUsage({ ...base, requestId: "req-a" });
    check("the same request recorded twice stays one row", count(same) === 2, `${count(same)}`);
    const old = { ...base, timestamp: "2026-01-01T00:00:01.000Z" };
    await saveRequestUsage(old);
    await saveRequestUsage(old);
    check("a record without a request id keeps the old de-dup", count(same) === 3);
    await saveRequestUsage({ ...old, requestId: "req-c" });
    check("an old row without an id is not taken for a new request", count(same) === 4);
    await saveRequestUsage({ ...base, endpoint: "/v1/messages", requestId: "req-b" });
    const filled = tryGet<{ endpoint?: string }>(
      "SELECT endpoint FROM usage_history WHERE model = 'zz-same' AND request_id = ?",
      "req-b"
    );
    check(
      "a repeat still fills in a missing endpoint",
      count(same) === 4 && filled?.endpoint === "/v1/messages"
    );
  }

  // 2. The node:sqlite driver's IMMEDIATE transaction holds the write lock from its start: a
  //    write of another connection waits (here: busy at once, its timeout is 0) instead of going
  //    in between and making this transaction's own write fail.
  {
    const file = path.join(process.env.DATA_DIR as string, "zz-node.sqlite");
    const setup = new DatabaseSync(file);
    setup.exec("PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS t (v TEXT)");
    setup.close();
    const own = createNodeSqliteAdapterFromDatabase(new DatabaseSync(file), file);
    const other = new DatabaseSync(file);
    other.exec("PRAGMA busy_timeout = 0");
    let otherError = "";
    let ownError = "";
    try {
      own.immediate(() => {
        own.prepare("SELECT COUNT(*) FROM t").get();
        try {
          other.prepare("INSERT INTO t (v) VALUES ('other')").run();
        } catch (error) {
          otherError = String((error as Error).message || error);
        }
        own.prepare("INSERT INTO t (v) VALUES ('own')").run();
      });
    } catch (error) {
      ownError = String((error as Error).message || error);
    }
    check("node:sqlite IMMEDIATE keeps its own write", ownError === "", ownError);
    check(
      "node:sqlite IMMEDIATE makes another connection's write wait",
      /locked|busy/i.test(otherError),
      otherError || "the other write went in between"
    );
    own.immediate(() => {
      own.immediate(() => {
        own.prepare("INSERT INTO t (v) VALUES ('nested')").run();
      });
    });
    const nested = other.prepare("SELECT COUNT(*) AS n FROM t WHERE v = 'nested'").get() as {
      n: number;
    };
    check("a nested IMMEDIATE runs inside the outer one", nested.n === 1);
    own.close();
    other.close();
  }

  // 3. Several processes write one database at once: every usage row is there once and the
  //    token-limit counter has every request's tokens.
  {
    const limit = upsertTokenLimit({
      apiKeyId: COUNTER_KEY,
      scopeType: "global",
      tokenLimit: 1_000_000_000,
      resetInterval: "daily",
    } as Parameters<typeof upsertTokenLimit>[0]);
    const file = fileURLToPath(import.meta.url);
    let busyLines = 0;
    const children = Array.from({ length: PROCESSES }, (_, index) => {
      const proc = spawn(process.execPath, [...process.execArgv, file], {
        env: { ...process.env, CLUSTER_CHILD: String(index) },
        stdio: ["pipe", "pipe", "pipe"],
      });
      const ready = new Promise<void>((resolve) => {
        readline.createInterface({ input: proc.stdout! }).on("line", (line) => {
          if (line === "ready") resolve();
        });
      });
      readline.createInterface({ input: proc.stderr! }).on("line", (line) => {
        if (line.includes("SQLITE_BUSY") || line.includes("database is locked")) busyLines++;
      });
      const done = new Promise<number>((resolve) => proc.on("exit", (code) => resolve(code ?? 1)));
      return { proc, ready, done };
    });
    await Promise.all(children.map((c) => c.ready));
    for (const c of children) c.proc.stdin!.write("go\n");
    const codes = await Promise.all(children.map((c) => c.done));
    check(
      "every writer process ended cleanly",
      codes.every((code) => code === 0),
      codes.join(",")
    );
    const rows = count("api_key_id = ?", KEY);
    const distinct =
      tryGet<{ n: number }>(
        "SELECT COUNT(DISTINCT request_id) AS n FROM usage_history WHERE api_key_id = ?",
        KEY
      )?.n ?? -1;
    check(
      `${PROCESSES} processes at once: every usage row is there once`,
      rows === PROCESSES * ROWS && distinct === rows,
      `${rows} rows, ${distinct} distinct, ${PROCESSES * ROWS} written, ${busyLines} busy errors`
    );
    const counted = getWindowUsage(limit);
    check(
      `${PROCESSES} processes at once: the token-limit counter has every request's tokens`,
      counted === PROCESSES * ROWS * TOKENS_PER_REQUEST,
      `${counted} of ${PROCESSES * ROWS * TOKENS_PER_REQUEST}`
    );
  }

  // 4. The password reset of the command line tool waits for a server that holds the write lock
  //    for 3.5 s (better-sqlite3 waited 5 s before 1.1.1; it must not wait less now).
  {
    const file = path.join(process.env.DATA_DIR as string, "zz-reset.sqlite");
    const holder = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { DatabaseSync } from "node:sqlite";
         const db = new DatabaseSync(process.argv[1]);
         db.exec("PRAGMA journal_mode = WAL; BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS zz (v TEXT)");
         console.log("locked");
         setTimeout(() => { db.exec("COMMIT"); db.close(); process.exit(0); }, 3500);`,
        file,
      ],
      { stdio: ["ignore", "pipe", "inherit"] }
    );
    const ended = new Promise((resolve) => holder.on("exit", resolve));
    await new Promise<void>((resolve) => {
      readline.createInterface({ input: holder.stdout! }).on("line", (line) => {
        if (line === "locked") resolve();
      });
    });
    let resetError = "";
    try {
      await resetManagementPassword("zz-reset-password-1", file);
    } catch (error) {
      resetError = String((error as Error).message || error);
    }
    await ended;
    check("the password reset waits 3.5 s for a writing server", resetError === "", resetError);
  }

  process.exit(failed > 0 ? 1 : 0);
}
