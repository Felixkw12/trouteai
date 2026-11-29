// The ready answer: can the gateway answer a model request now, without sending one. It says yes
// only with the server up, the database answering and an account that can be used; it says why
// not otherwise; it is open (no sign-in) and shows only counts. In-process, no network. Run from
// the repository root:
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-ready-route.mts
import { GET as readyGet } from "../../src/app/api/health/ready/route.ts";
import { computeReadiness } from "../../src/lib/health/readiness.ts";
import { isPublicApiRoute } from "../../src/shared/constants/publicApiRoutes.ts";
import { createProviderConnection } from "../../src/lib/db/providers.ts";
import { createCombo } from "../../src/lib/db/combos.ts";
import { markServerReady, markServerStarting } from "../../src/lib/serverLifecycle.ts";

const write = (line: string) => process.stdout.write(line + "\n");
for (const k of ["log", "info", "warn", "debug", "error"] as const) console[k] = () => {};
let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  write(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
const ask = async (query = "") => {
  const res = await readyGet(new Request(`http://localhost/api/health/ready${query}`));
  return { status: res.status, body: (await res.json()) as any };
};

check("the route is open for reading", isPublicApiRoute("/api/health/ready", "GET"));

// pure rules
const future = new Date(Date.now() + 60_000).toISOString();
const past = new Date(Date.now() - 60_000).toISOString();
const base = { phase: "ready" as const, databaseAlive: true };
check("starting is not ready", computeReadiness({ ...base, phase: "starting", connections: [{}] }).reason === "starting");
check("stopping is not ready", computeReadiness({ ...base, phase: "stopping", connections: [{}] }).reason === "stopping");
check("a dead database is not ready", computeReadiness({ ...base, databaseAlive: false, connections: [{}] }).reason === "database");
check("no accounts is not ready", computeReadiness({ ...base, connections: [] }).reason === "no-accounts");
check(
  "only switched-off, expired and limited accounts is not ready",
  computeReadiness({
    ...base,
    connections: [{ isActive: false }, { testStatus: "expired" }, { testStatus: "banned" }, { rateLimitedUntil: future }],
  }).reason === "all-accounts-unavailable"
);
const mixed = computeReadiness({ ...base, connections: [{ isActive: false }, { rateLimitedUntil: past, provider: "a" }, { provider: "b" }] });
check("a limit that has ended counts as usable", mixed.ready && mixed.usableAccounts === 2, JSON.stringify(mixed));
check(
  "a model whose provider has no usable account is not ready",
  computeReadiness({ ...base, connections: [{ provider: "a" }], wantedProviders: ["b"] }).reason === "model-unavailable"
);

// the route
markServerStarting();
let r = await ask();
check("while starting: 503 starting", r.status === 503 && r.body.ready === false && r.body.reason === "starting", JSON.stringify(r.body));
markServerReady();
r = await ask();
check("ready but no account: 503 no-accounts", r.status === 503 && r.body.reason === "no-accounts", JSON.stringify(r.body));
await createProviderConnection({ provider: "anthropic", authType: "apikey", name: "alpha", apiKey: "sk-ant-api03-fake-ready-0000", isActive: true });
r = await ask();
check("with a usable account: 200 ok", r.status === 200 && r.body.ready === true && r.body.reason === "ok" && r.body.usableAccounts === 1, JSON.stringify(r.body));
check("nothing of the account is shown", !JSON.stringify(r.body).includes("alpha") && !JSON.stringify(r.body).includes("sk-ant"));
r = await ask("?model=anthropic/claude-opus-5-5");
check("a model of a provider that has an account: 200", r.status === 200, JSON.stringify(r.body));
r = await ask("?model=nobody/some-model");
check("a model of a provider without an account: 503 model-unavailable", r.status === 503 && r.body.reason === "model-unavailable", JSON.stringify(r.body));
await createCombo({ name: "mix", models: [{ kind: "model", provider: "anthropic", model: "anthropic/claude-opus-5-5" }] } as never);
r = await ask("?model=mix");
check("a combo with a step on an account that exists: 200", r.status === 200, JSON.stringify(r.body));

write(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
