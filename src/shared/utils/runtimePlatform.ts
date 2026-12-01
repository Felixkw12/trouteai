/**
 * The system this process runs on ("win32", "darwin", "linux", …), read when called.
 *
 * Compare this, never `process.platform` or `os.platform()` directly, in code that goes into the
 * production build: the build answers a direct comparison with the system of the computer that
 * built it and drops the other branch, so a release built on Linux ran its Linux branch on Windows
 * and macOS too (1.1.1: the command token, the data folder, the restart, the machine id). It does
 * not look into a function of another module, so the answer here is made where the server runs.
 * tests/checks/check-built-platform.mts fails when a built comparison has been answered at build time.
 */
export function runtimePlatform(): NodeJS.Platform {
  return process.platform;
}
