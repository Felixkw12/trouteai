// The closed list of state words every page uses for an account, a combo, a key and a request.
// The words are in en.json, namespace "state"; a page never writes its own.

export type PillKind = "ok" | "warn" | "err" | "off" | "acc";

export type StateWord = { kind: PillKind; key: string };

export const STATE_WORDS = {
  account: {
    works: { kind: "ok", key: "accountWorks" },
    resting: { kind: "warn", key: "accountResting" },
    notWorking: { kind: "err", key: "accountNotWorking" },
    off: { kind: "off", key: "accountOff" },
    notTested: { kind: "acc", key: "accountNotTested" },
  },
  combo: {
    works: { kind: "ok", key: "comboWorks" },
    partly: { kind: "warn", key: "comboPartly" },
    notWorking: { kind: "err", key: "comboNotWorking" },
    off: { kind: "off", key: "comboOff" },
  },
  key: {
    active: { kind: "ok", key: "keyActive" },
    off: { kind: "off", key: "keyOff" },
    over: { kind: "warn", key: "keyOver" },
  },
  request: {
    answered: { kind: "ok", key: "requestAnswered" },
    failed: { kind: "err", key: "requestFailed" },
  },
} as const satisfies Record<string, Record<string, StateWord>>;

export type StateThing = keyof typeof STATE_WORDS;
