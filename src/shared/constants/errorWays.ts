// The closed list of failure classes: the words a person reads and the ONE way out (a button).
// Words are in en.json, namespace "easyShell"; a page maps what went wrong to one class.

export type ErrorClass =
  | "invalid_key"
  | "expired_signin"
  | "limit"
  | "network"
  | "bad_address"
  | "model_missing"
  | "restart_not_ours"
  | "session_ended"
  | "other";

/** What the button does; the page that shows the box wires it. */
export type ErrorWayAction =
  | "focus_key"
  | "sign_in_again"
  | "add_account"
  | "retry"
  | "focus_address"
  | "pick_model"
  | "copy_command"
  | "sign_in";

export const ERROR_WAYS: Record<
  ErrorClass,
  { wordsKey: string; wayKey: string; action: ErrorWayAction }
> = {
  invalid_key: { wordsKey: "errInvalidKey", wayKey: "wayInvalidKey", action: "focus_key" },
  expired_signin: {
    wordsKey: "errExpiredSignin",
    wayKey: "wayExpiredSignin",
    action: "sign_in_again",
  },
  limit: { wordsKey: "errLimit", wayKey: "wayLimit", action: "add_account" },
  network: { wordsKey: "errNetwork", wayKey: "wayRetry", action: "retry" },
  bad_address: { wordsKey: "errBadAddress", wayKey: "wayBadAddress", action: "focus_address" },
  model_missing: { wordsKey: "errModelMissing", wayKey: "wayModelMissing", action: "pick_model" },
  restart_not_ours: {
    wordsKey: "errRestartNotOurs",
    wayKey: "wayRestartNotOurs",
    action: "copy_command",
  },
  session_ended: { wordsKey: "errSessionEnded", wayKey: "waySessionEnded", action: "sign_in" },
  other: { wordsKey: "", wayKey: "wayRetry", action: "retry" },
};
