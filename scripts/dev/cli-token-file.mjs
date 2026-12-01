import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { privateFileProblem } from "./private-file.mjs";

/**
 * The command token: a random secret in the data folder that proves a call to the management
 * API comes from the `trouteai` command of the person who runs this TRouteAI (`trouteai key create`).
 * Only the owner of the data folder can read it, so another user or another program's account
 * on the same computer cannot use it. The server creates it at start when it is missing; the
 * command reads it from the same data folder.
 *
 * Whether the file can be trusted is decided by the one rule in private-file.mjs (on Windows its
 * mode bits are no permission system, and the folder's access list protects it).
 */
export const CLI_TOKEN_FILE = "cli-token";

const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

export function cliTokenPath(dataDir) {
  return path.join(dataDir, CLI_TOKEN_FILE);
}


// Only the values a test passed in, so privateFileProblem uses its own defaults for the rest.
function withSystem(platform, uid) {
  const given = {};
  if (platform !== undefined) given.platform = platform;
  if (uid !== undefined) given.uid = uid;
  return given;
}

function writeNewToken(filePath) {
  const token = randomBytes(32).toString("hex");
  const tmp = `${filePath}.${process.pid}.tmp`;
  try {
    fs.unlinkSync(tmp);
  } catch {}
  // Created with mode 0600 from the start (a umask can only remove bits), then moved into place
  // in one step, so the file is never readable by others, not even for a moment.
  fs.writeFileSync(tmp, `${token}\n`, { mode: 0o600, flag: "wx" });
  fs.renameSync(tmp, filePath);
  return token;
}

/**
 * Make sure the token file exists and only its owner can read it. A missing file is created; a
 * file that others can read, that belongs to another user, or that holds no valid token is
 * replaced by a new one (and one warning line says so). Returns the token.
 */
export function ensureCliTokenFile(
  dataDir,
  { warn = (message) => console.warn(message), platform, uid } = {}
) {
  const filePath = cliTokenPath(dataDir);
  let stat = null;
  try {
    stat = fs.lstatSync(filePath);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  if (!stat) {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    return writeNewToken(filePath);
  }
  let reason = privateFileProblem(stat, withSystem(platform, uid));
  if (!reason) {
    try {
      const content = fs.readFileSync(filePath, "utf8").trim();
      if (TOKEN_PATTERN.test(content)) return content;
      reason = "holds no valid token";
    } catch {
      reason = "cannot be read";
    }
  }
  const token = writeNewToken(filePath);
  warn(`[WARN] The command token ${filePath} ${reason}; it was replaced by a new one (mode 0600).`);
  return token;
}

/**
 * The token, or null when the file is missing, unreadable, readable by others or damaged.
 * `platform` and `uid` are for tests; left out, the running system's are used.
 */
export function readCliToken(dataDir, { platform, uid } = {}) {
  const filePath = cliTokenPath(dataDir);
  try {
    if (privateFileProblem(fs.lstatSync(filePath), withSystem(platform, uid))) return null;
    const content = fs.readFileSync(filePath, "utf8").trim();
    return TOKEN_PATTERN.test(content) ? content : null;
  } catch {
    return null;
  }
}

/** True when the file exists at all, usable or not (so a message can tell the two apart). */
export function cliTokenFileExists(dataDir) {
  try {
    fs.lstatSync(cliTokenPath(dataDir));
    return true;
  } catch {
    return false;
  }
}
