// Runs every curated-list check (see .claude/skills/curated-entry/lists.md) and exits non-zero if
// any fails. Run: node scripts/check-curated.mjs
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const CHECKS = ["idioms", "uplifting", "divine-names", "prayers-songs", "word-shifts", "jerusalem-names", "doublets", "middot"];
let failed = 0;
for (const name of CHECKS) {
  const res = spawnSync(process.execPath, ["--no-warnings", path.join(dir, `check-${name}.mjs`)], { encoding: "utf8" });
  const last = res.stdout.trim().split("\n").at(-1);
  console.log(`${res.status === 0 ? "ok  " : "FAIL"} ${name}: ${last}`);
  if (res.status !== 0) {
    failed++;
    console.log(res.stdout.trim().split("\n").slice(0, -1).filter((l) => !/^\S+: \d+$|^\S+: -$/.test(l)).map((l) => "     " + l).join("\n"));
  }
}
process.exit(failed ? 1 : 0);
