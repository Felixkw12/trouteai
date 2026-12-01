// A request's tokens that the per-key token counter could not write (the database stayed locked
// longer than its busy timeout) are not lost in silence: one error line says so, in the style of
// the usage writer's, without the key. In-process, no server.
//
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-counter-log.mts
import { getDbInstance } from "../../src/lib/db/core.ts";
import { getWindowUsage, upsertTokenLimit } from "../../src/lib/db/tokenLimits.ts";
import { recordTokenUsage } from "../../open-sse/services/tokenLimitCounter.ts";

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
};

const KEY = "zz-counter-log-key";
const limit = upsertTokenLimit({
  apiKeyId: KEY,
  scopeType: "global",
  tokenLimit: 1_000_000_000,
  resetInterval: "daily",
} as Parameters<typeof upsertTokenLimit>[0]);

const lines: string[] = [];
const realError = console.error;
console.error = (...args: unknown[]) => {
  lines.push(args.map(String).join(" "));
};

// A write that works says nothing.
recordTokenUsage(KEY, "zz-provider", "zz-model", 5);
await settle();
check(
  "a counted request writes no error line",
  lines.length === 0 && getWindowUsage(limit) === 5,
  `${lines.length} line(s), ${getWindowUsage(limit)} counted`
);

// The write throws as it does when the lock outlasts the busy timeout.
const db = getDbInstance() as unknown as { immediate: (fn: () => unknown) => unknown };
const realImmediate = db.immediate;
db.immediate = () => {
  throw new Error("database is locked");
};
recordTokenUsage(KEY, "zz-provider", "zz-model", 7);
await settle();
db.immediate = realImmediate;
console.error = realError;

const said = lines.filter((line) => line.startsWith("Failed to save token-limit usage:"));
check(
  "a failed write writes one error line with the reason",
  said.length === 1 && said[0].includes("database is locked"),
  lines.join(" | ")
);
check("the line does not name the key", said.every((line) => !line.includes(KEY)));
check("the failed request was not counted", getWindowUsage(limit) === 5, `${getWindowUsage(limit)}`);

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
