// A fold (a details element) never holds a link to another page, and the Usage, Requests, Costs,
// Activity, Audit, Cache and speed pages have no More fold of links. Reads the source only.
//
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-no-link-folds.mts
import fs from "node:fs";
import path from "node:path";

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const D = "src/app/(dashboard)/dashboard";
const files = [
  `${D}/analytics/page.tsx`,
  `${D}/analytics/combo-health/page.tsx`,
  `${D}/analytics/utilization/page.tsx`,
  `${D}/logs/page.tsx`,
  `${D}/costs/CostOverviewTab.tsx`,
  `${D}/activity/ActivityFeedClient.tsx`,
  `${D}/audit/ComplianceTab.tsx`,
  `${D}/cache/page.tsx`,
  `${D}/provider-stats/page.tsx`,
  "src/shared/components/UsageAnalytics.tsx",
  "src/shared/components/RequestLoggerV2.tsx",
];

for (const file of files) {
  const src = fs.readFileSync(path.resolve(file), "utf8");
  const folds = src.match(/<details[\s\S]*?<\/details>/g) || [];
  const bad = folds.filter((f) => /<Link\b|href=|router\.push|window\.location/.test(f));
  check(`${file}: no fold holds a page link`, bad.length === 0, `${folds.length} folds`);
  check(`${file}: no More fold of links`, !/UsageMore/.test(src));
}

console.log(failed === 0 ? "ALL PASS" : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
