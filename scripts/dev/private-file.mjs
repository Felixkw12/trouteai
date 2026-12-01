import os from "node:os";

/**
 * The one rule for a secret file the gateway reads back (the command token; any later one calls
 * this too): why it cannot be trusted, or null when it can.
 *
 * On Linux and macOS the file must be a plain file that only its owner can read or change (no
 * group or other bits in its mode) and that belongs to the user who runs the gateway.
 *
 * Windows: the mode bits are not a permission system there. Node reports every file as mode 666
 * (or 444 when read-only), and who may read the file is decided by the folder's access list. The
 * default data folder is in the user's own profile, which only that user and administrators can
 * read, so the file is as private as that folder. A DATA_DIR in a shared place must be protected
 * by its own access list. The mode and owner tests are skipped on Windows for that reason.
 *
 * The platform is a parameter (os.platform() when left out) and the comparison is made with the
 * parameter: the production build answers a direct comparison of `process.platform` or
 * `os.platform()` with the system of the computer that built it, so a release built on Linux ran
 * the mode test on Windows too and refused every token. Tests pass `platform` and `uid` in.
 */
export function privateFileProblem(
  stat,
  {
    platform = os.platform(),
    uid = typeof process.getuid === "function" ? process.getuid() : null,
  } = {}
) {
  if (!stat.isFile()) return "is not a plain file";
  if (platform === "win32") return null;
  if ((stat.mode & 0o077) !== 0) return "can be read or changed by other users";
  if (uid !== null && stat.uid !== uid) return "belongs to another user";
  return null;
}
