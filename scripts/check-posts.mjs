#!/usr/bin/env node
/* Fails if any post, or the name of any file beside it, mentions something
   that must not leave the building. Runs before a push and in the build. The
   name itself is not printed: CI logs are public. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INTERNAL } from "./internal-names.mjs";

const POSTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/content/posts");

const hits = [];
fs.readdirSync(POSTS, { recursive: true }).forEach((file, n) => {
  if (INTERNAL.test(file)) hits.push(`file name of entry ${n + 1}`);
  if (!file.endsWith(".md")) return;
  fs.readFileSync(path.join(POSTS, file), "utf8").split("\n").forEach((line, i) => {
    if (INTERNAL.test(line)) hits.push(`${INTERNAL.test(file) ? `entry ${n + 1}` : file}:${i + 1}`);
  });
});
if (hits.length) {
  console.error(`internal names found, remove before publishing:\n${hits.join("\n")}`);
  process.exit(1);
}
console.log("posts: no internal names");
