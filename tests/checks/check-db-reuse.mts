// What a chat request asks the database for again and again is compiled, read and merged once:
// the compiled statements (better-sqlite3 adapter), the merged pricing, the capabilities table.
// And the pricing a person changes is seen at once. In-process, no server.
//
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-db-reuse.mts
import { createBetterSqliteAdapter } from "../../src/lib/db/adapters/betterSqliteAdapter.ts";
import { getDbInstance } from "../../src/lib/db/core.ts";
import {
  getPricingForModel,
  resetAllPricing,
  updatePricing,
} from "../../src/lib/db/settings/pricing.ts";
import { ensureCapabilitiesTable } from "../../src/lib/modelsDevSync.ts";

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

// 1. the adapter compiles one SQL text once
{
  let compiled = 0;
  const fake = {
    open: true,
    name: "fake",
    prepare(sql: string) {
      compiled++;
      return { run: () => ({ changes: 0 }), get: () => sql, all: () => [sql] };
    },
    close() {},
  };
  const adapter = createBetterSqliteAdapter(fake as never);
  for (let i = 0; i < 5; i++) adapter.prepare("SELECT 1").get();
  adapter.prepare("SELECT 2").get();
  check("one SQL text is compiled once", compiled === 2, `compiled ${compiled}`);
  for (let i = 0; i < 300; i++) adapter.prepare(`SELECT ${i + 10}`).get();
  check("the kept statements stay bounded", compiled === 302);
  const again = adapter.prepare("SELECT 2").get();
  check(
    "a statement that left is compiled again and answers the same",
    again === "SELECT 2" && compiled === 303
  );
}

// 2. the merged pricing is read once, and a change is seen at once
const db = getDbInstance() as unknown as {
  prepare: (sql: string) => unknown;
  exec: (sql: string) => void;
};
let calls = 0;
const origPrepare = db.prepare.bind(db);
db.prepare = (sql: string) => {
  calls++;
  return origPrepare(sql);
};
const origExec = db.exec.bind(db);
let execs = 0;
db.exec = (sql: string) => {
  execs++;
  return origExec(sql);
};

await updatePricing({ "zz-prov": { "Zz-Model.1": { input: 1, output: 2 } } });
calls = 0;
const first = (await getPricingForModel("ZZ-Prov", "zz-model.1")) as { input?: number } | null;
const firstCalls = calls;
check("the pricing is found without regard to case", first?.input === 1);
calls = 0;
for (let i = 0; i < 10; i++) await getPricingForModel("ZZ-Prov", "zz-model.1");
check(
  "ten more lookups read nothing from the database",
  calls === 0,
  `${calls} reads (the first took ${firstCalls})`
);

await updatePricing({ "zz-prov": { "Zz-Model.1": { input: 5 } } });
const changed = (await getPricingForModel("zz-prov", "ZZ-MODEL.1")) as { input?: number } | null;
check("a changed price is seen at once", changed?.input === 5, `input ${changed?.input}`);

await resetAllPricing();
const gone = await getPricingForModel("zz-prov", "zz-model.1");
check("a reset of the prices is seen at once", gone === null, JSON.stringify(gone));
check(
  "an unknown provider has no price",
  (await getPricingForModel("no-such-provider", "x")) === null
);

// 3. the capabilities table is made once
ensureCapabilitiesTable();
execs = 0;
for (let i = 0; i < 10; i++) ensureCapabilitiesTable();
check(
  "the capabilities table is not made again for every call",
  execs === 0,
  `${execs} statements`
);

process.exit(failed ? 1 : 0);
