/* The names that must never reach the public site. The repository is public
   too, so the list itself lives outside it: one name per line in
   internal-names.local (ignored by git), or in INTERNAL_NAMES. A missing list
   stops everything except CI, where the text is public already. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../internal-names.local");
const raw = process.env.INTERNAL_NAMES || (fs.existsSync(FILE) ? fs.readFileSync(FILE, "utf8") : "");
const names = raw.split(/[\n,]/).map((n) => n.trim()).filter(Boolean);
if (!names.length) {
  if (process.env.CI) {
    console.log("no internal names listed: check skipped in CI");
    process.exit(0);
  }
  console.error("no internal names to check against: list them in internal-names.local or set INTERNAL_NAMES");
  process.exit(1);
}

/* a name also matches as the start of a longer word */
export const INTERNAL = new RegExp(`\\b(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\w*`, "i");
