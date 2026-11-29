/**
 * Can the gateway answer a model request right now, without sending one?
 *
 * It can when the server is up, the database answers and at least one account is usable:
 * switched on, not in a terminal state (expired, banned, out of credits) and not waiting out a
 * limit. A caller that wants to know about one model or combo passes its name; a combo counts as
 * ready when one of its steps names a provider that has a usable account. Only counts and plain
 * reasons come out, never a name of an account or a key.
 */

export type ReadinessReason =
  | "ok"
  | "starting"
  | "stopping"
  | "database"
  | "no-accounts"
  | "all-accounts-unavailable"
  | "model-unavailable";

export interface ReadinessConnection {
  provider?: string | null;
  isActive?: boolean | null;
  testStatus?: string | null;
  rateLimitedUntil?: string | null;
}

export interface ReadinessInput {
  phase: "starting" | "ready" | "stopping";
  databaseAlive: boolean;
  connections: ReadinessConnection[];
  /** Providers one combo or model needs; undefined when the caller did not ask about one. */
  wantedProviders?: string[] | null;
  now?: number;
}

export interface Readiness {
  ready: boolean;
  reason: ReadinessReason;
  usableAccounts: number;
}

const TERMINAL = new Set(["credits_exhausted", "banned", "expired"]);

export function isUsableConnection(c: ReadinessConnection, now = Date.now()): boolean {
  if (c.isActive === false) return false;
  if (TERMINAL.has(String(c.testStatus || "").trim().toLowerCase())) return false;
  if (c.rateLimitedUntil) {
    const until = Date.parse(String(c.rateLimitedUntil));
    if (Number.isFinite(until) && until > now) return false;
  }
  return true;
}

export function computeReadiness(input: ReadinessInput): Readiness {
  const fail = (reason: ReadinessReason, usableAccounts = 0): Readiness => ({
    ready: false,
    reason,
    usableAccounts,
  });
  if (input.phase !== "ready") return fail(input.phase);
  if (!input.databaseAlive) return fail("database");
  if (input.connections.length === 0) return fail("no-accounts");
  const usable = input.connections.filter((c) => isUsableConnection(c, input.now));
  if (usable.length === 0) return fail("all-accounts-unavailable");
  if (input.wantedProviders) {
    const wanted = new Set(input.wantedProviders.map((p) => p.toLowerCase()));
    const match = usable.some((c) => wanted.has(String(c.provider || "").toLowerCase()));
    if (!match) return fail("model-unavailable", usable.length);
  }
  return { ready: true, reason: "ok", usableAccounts: usable.length };
}
