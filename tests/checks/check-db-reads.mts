// What a chat request asked the database for again and again is read once, and a write that
// would change nothing is not made: the feature-flag overrides, the synced capability of a
// model, the state of a circuit breaker. A change is still seen at once. In-process, no server.
//
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-db-reads.mts
import { getDbInstance } from "../../src/lib/db/core.ts";
import {
  clearAllFeatureFlagOverrides,
  getFeatureFlagOverride,
  getFeatureFlagOverrides,
  removeFeatureFlagOverride,
  setFeatureFlagOverride,
} from "../../src/lib/db/featureFlags.ts";
import {
  deleteCircuitBreakerState,
  loadCircuitBreakerState,
  saveCircuitBreakerState,
} from "../../src/lib/db/domainState.ts";
import { FEATURE_FLAG_DEFINITIONS } from "../../src/shared/constants/featureFlagDefinitions.ts";
import { getSyncedCapability } from "../../src/lib/modelsDevSync.ts";

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const db = getDbInstance() as unknown as { prepare: (sql: string) => unknown };
let texts: string[] = [];
const origPrepare = db.prepare.bind(db);
db.prepare = (sql: string) => {
  texts.push(sql.replace(/\s+/g, " "));
  return origPrepare(sql);
};
const seen = (part: string) => texts.filter((t) => t.includes(part)).length;

// 1. feature-flag overrides
const flag = FEATURE_FLAG_DEFINITIONS.find((d) => d.type !== "enum")!.key;
clearAllFeatureFlagOverrides();
check("no override reads as unset", getFeatureFlagOverride(flag) === undefined);
texts = [];
for (let i = 0; i < 20; i++) getFeatureFlagOverride(flag);
check("twenty flag reads reach no database", texts.length === 0, `${texts.length} statements`);
setFeatureFlagOverride(flag, "true");
check("a new override is seen at once", getFeatureFlagOverride(flag) === "true");
texts = [];
for (let i = 0; i < 20; i++) getFeatureFlagOverride(flag);
check("and then kept", texts.length === 0);
check("the list holds it", getFeatureFlagOverrides()[flag] === "true");
const list = getFeatureFlagOverrides();
list[flag] = "mutated";
check("a changed copy of the list changes nothing", getFeatureFlagOverride(flag) === "true");
removeFeatureFlagOverride(flag);
check("a removed override is gone at once", getFeatureFlagOverride(flag) === undefined);
setFeatureFlagOverride(flag, "true");
clearAllFeatureFlagOverrides();
check("a cleared list is gone at once", getFeatureFlagOverride(flag) === undefined);

// 2. the synced capability of a model
getSyncedCapability("zz-prov", "zz-model");
texts = [];
for (let i = 0; i < 20; i++) getSyncedCapability("zz-prov", "zz-model");
check(
  "twenty capability lookups reach no database",
  texts.length === 0,
  `${texts.length} statements`
);
check("an unknown model has no capability", getSyncedCapability("zz-prov", "zz-model") === null);

// 3. circuit breaker state is written when it changes, not when it stays
const state = (failureCount: number) => ({
  state: "CLOSED",
  failureCount,
  lastFailureTime: null,
  options: { failureThreshold: 5 },
});
const writes = () => seen("INSERT OR REPLACE INTO domain_circuit_breakers");
texts = [];
saveCircuitBreakerState("zz-cb", state(0));
check("the first state is written", writes() === 1, `${writes()} writes`);
for (let i = 0; i < 10; i++) saveCircuitBreakerState("zz-cb", state(0));
check("ten times the same state write nothing more", writes() === 1, `${writes()} writes`);
saveCircuitBreakerState("zz-cb", state(1));
check("a changed state is written", writes() === 2);
check("and it is what is stored", loadCircuitBreakerState("zz-cb")?.failureCount === 1);
deleteCircuitBreakerState("zz-cb");
saveCircuitBreakerState("zz-cb", state(1));
check("a deleted state is written again", writes() === 3);
check("and stored", loadCircuitBreakerState("zz-cb")?.failureCount === 1);
saveCircuitBreakerState("zz-cb-2", state(1));
check("another breaker has its own row", writes() === 4);

process.exit(failed ? 1 : 0);
