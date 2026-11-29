// The routes the managing program (Hoprig) uses must stay: each one (method and path, as data)
// matches a route file under src/app with that exported method. Static, no server.
//
//   npx tsx --tsconfig tsconfig.json tests/checks/check-manage-routes.mts
import fs from "node:fs";
import path from "node:path";

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const USED: Array<[string, string]> = [
  ["GET", "/api/providers"],
  ["POST", "/api/providers"],
  ["PATCH", "/api/providers"],
  ["DELETE", "/api/providers/{id}"],
  ["POST", "/api/providers/{id}/test"],
  ["GET", "/api/providers/catalog"],
  ["GET", "/api/usage/provider-limits"],
  ["GET", "/api/usage/{id}"],
  ["GET", "/api/combos"],
  ["POST", "/api/combos"],
  ["DELETE", "/api/combos/{id}"],
  ["GET", "/api/combos/builder/options"],
  ["GET", "/api/keys"],
  ["POST", "/api/keys"],
  ["DELETE", "/api/keys/{id}"],
  ["GET", "/api/settings/require-login"],
  ["POST", "/api/auth/link"],
  ["GET", "/api/oauth/{provider}/device-code"],
  ["POST", "/api/oauth/{provider}/poll"],
  ["GET", "/api/oauth/{provider}/authorize"],
  ["POST", "/api/oauth/{provider}/exchange"],
  ["GET", "/healthz"],
  ["GET", "/v1/models"],
];

// A route file for the path: a folder per segment (a [param] folder when no folder is named so).
function findRoute(root: string, segments: string[]): string | null {
  if (segments.length === 0) {
    const file = path.join(root, "route.ts");
    return fs.existsSync(file) ? file : null;
  }
  const [head, ...rest] = segments;
  if (!fs.existsSync(root)) return null;
  const dirs = fs.readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  const exact = dirs.find((entry) => entry.name === head);
  if (exact) {
    const found = findRoute(path.join(root, exact.name), rest);
    if (found) return found;
  }
  {
    for (const dir of dirs.filter((entry) => /^\[[^\]]+\]$/.test(entry.name))) {
      const found = findRoute(path.join(root, dir.name), rest);
      if (found) return found;
    }
  }
  return null;
}

const apiRoot = path.resolve("src/app");
for (const [method, route] of USED) {
  const segments = route.split("/").filter(Boolean);
  // /v1/* is rewritten to /api/v1/* in next.config.mjs
  const mapped = segments[0] === "v1" ? ["api", ...segments] : segments;
  const file = findRoute(apiRoot, mapped);
  let ok = false;
  if (file) {
    const source = fs.readFileSync(file, "utf8");
    ok = new RegExp(`export\\s+(?:async\\s+function|const|\\{[^}]*\\b)\\s*${method}\\b`).test(source) ||
      new RegExp(`export\\s*\\{[^}]*\\b${method}\\b`).test(source) ||
      new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`).test(source);
  }
  check(`${method} ${route}`, ok, file ? "" : "no route file");
}

process.exit(failed ? 1 : 0);
