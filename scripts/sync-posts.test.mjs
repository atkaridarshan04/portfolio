import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

/* the script writes next to itself, so it runs from a copy in a temp directory */
test("sync keeps private notes out and code intact", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sync-posts-"));
  t.after(() => fs.rmSync(tmp, { recursive: true }));
  const notes = path.join(tmp, "vault/Tech/LinkedIn Posts");
  fs.mkdirSync(notes, { recursive: true });
  fs.mkdirSync(path.join(tmp, "scripts"));
  for (const f of ["sync-posts.mjs", "internal-names.mjs"]) fs.copyFileSync(path.join(import.meta.dirname, f), path.join(tmp, "scripts", f));

  const code = '```bash\nif [[ -z "$TOKEN" ]]; then\n#TODO\n\n\n  exit 1\nfi\n```';
  const note = (name, body, extra = "") => fs.writeFileSync(path.join(notes, `${name}.md`), `---\nTags: [LinkedIn]\nCreated: 2026-01-01\n${extra}---\n${body}\n`);
  note("Main", `Intro, see [[Other]], [[Hidden]] and [[Secret]]. Run \`[[ -f x ]]\`.\n\n![[pic.png]]\n\n${code}\n\n#DevOps`);
  note("Other", "Published.");
  note("Hidden", "Not ready.", "Draft: True\n");
  note("Opted Out", "Private.", "Publish: False\n");
  note("Secret", "Fine body.", "Description: about AcmeCorp\n");
  fs.mkdirSync(path.join(notes, "Platform Engineering Series"));
  note("Platform Engineering Series/Part 2 - Keep Docs Close", "Docs.");
  fs.writeFileSync(path.join(notes, "pic.png"), "png");

  execFileSync(process.execPath, [path.join(tmp, "scripts/sync-posts.mjs"), "--vault", path.join(tmp, "vault")], {
    env: { ...process.env, INTERNAL_NAMES: "acme" },
    stdio: "pipe",
  });

  const out = path.join(tmp, "src/content/posts");
  assert.deepEqual(fs.readdirSync(out).sort(), ["hidden.md", "keep-docs-close.md", "main", "main.md", "other.md"]);
  assert.match(fs.readFileSync(path.join(out, "hidden.md"), "utf8"), /^draft: true$/m);
  const main = fs.readFileSync(path.join(out, "main.md"), "utf8");
  assert.ok(main.includes(code), main);
  assert.ok(main.includes("see [Other](/writing/other/), Hidden and Secret. Run `[[ -f x ]]`."), main);
  assert.ok(main.includes("![pic](./main/pic.png)"), main);
  assert.match(main, /^tags: \["DevOps"\]\nshelf: "production"$/m);
  assert.match(fs.readFileSync(path.join(out, "keep-docs-close.md"), "utf8"), /^title: "Keep Docs Close"\n[\s\S]*^shelf: "platform"\nseries: "platform-engineering"\npart: 2$/m);
  assert.ok(fs.existsSync(path.join(out, "main/pic.png")));
});
