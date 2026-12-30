#!/usr/bin/env node
/* Fails if any file git would publish, or its name, mentions something that
   must not leave the building. Runs before a push and in the build. The name
   itself is not printed: CI logs are public. Pictures and PDFs are not read,
   only their names. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INTERNAL } from "./internal-names.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/* tracked files and new ones that git does not ignore */
const files = execFileSync("git", ["ls-files", "-coz", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter(Boolean);

const hits = [];
files.forEach((file, n) => {
  const named = INTERNAL.test(file);
  if (named) hits.push(`file name of entry ${n + 1}`);
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) return;
  const text = fs.readFileSync(full, "utf8");
  if (text.includes("\0")) return;
  text.split("\n").forEach((line, i) => {
    if (INTERNAL.test(line)) hits.push(`${named ? `entry ${n + 1}` : file}:${i + 1}`);
  });
});
if (hits.length) {
  console.error(`internal names found, remove before publishing:\n${hits.join("\n")}`);
  process.exit(1);
}
console.log(`${files.length} files: no internal names`);
