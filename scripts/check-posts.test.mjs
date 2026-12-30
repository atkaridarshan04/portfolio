import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

/* the script reads the repository it lies in, so it runs from a copy */
test("an internal name stops the build wherever it is, and is not printed", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "check-posts-"));
  t.after(() => fs.rmSync(tmp, { recursive: true }));
  fs.mkdirSync(path.join(tmp, "scripts"));
  for (const f of ["check-posts.mjs", "internal-names.mjs"]) fs.copyFileSync(path.join(import.meta.dirname, f), path.join(tmp, "scripts", f));
  /* inside a git hook these point at the real repository */
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  execFileSync("git", ["init", "-q"], { cwd: tmp, env });
  const check = () => spawnSync(process.execPath, [path.join(tmp, "scripts/check-posts.mjs")], { env: { ...env, INTERNAL_NAMES: "acme" }, encoding: "utf8" });

  fs.writeFileSync(path.join(tmp, ".gitignore"), "*.local\n");
  fs.writeFileSync(path.join(tmp, "names.local"), "acme");
  assert.equal(check().status, 0);

  fs.mkdirSync(path.join(tmp, "src/lib"), { recursive: true });
  fs.writeFileSync(path.join(tmp, "src/lib/projects.ts"), "ok\nbuilt at AcmeCorp\n");
  const found = check();
  assert.equal(found.status, 1);
  assert.match(found.stderr, /src\/lib\/projects\.ts:2/);
  assert.doesNotMatch(found.stderr, /acme/i);

  fs.renameSync(path.join(tmp, "src/lib/projects.ts"), path.join(tmp, "src/lib/acme.ts"));
  assert.doesNotMatch(check().stderr, /acme/i);
});
