# Darshan Atkari Portfolio

My portfolio, built as a small 3D harbour: each island opens a part of my work in cloud, DevOps and platform engineering.

[![The home page: a 3D harbour where each island opens a part of the site](docs/images/harbour.jpg)](https://atkaridarshan.online)

**[Visit the site](https://atkaridarshan.online)** · [GitHub](https://github.com/atkaridarshan04) · [LinkedIn](https://linkedin.com/in/darshan-atkari)

## What is inside

- **[Harbour](https://atkaridarshan.online)**: the home page. It continues as a normal page below the 3D scene, so everything can be read without it.
- **[Desktop](https://atkaridarshan.online/desktop/)**: the same content as windows and a terminal.
- **[Projects](https://atkaridarshan.online/#projects)**: five projects, each with its architecture, and most with a flow to step through.
- **[Field notes](https://atkaridarshan.online/writing/)**: what I learned building and fixing these systems.

## How it is built

[Astro](https://astro.build) renders everything to static HTML, and [three.js](https://threejs.org) draws the harbour after the page has loaded.

| Path | What it holds |
|---|---|
| `src/components/harbour/` | The 3D harbour |
| `src/components/desktop/` | The desktop and its terminal |
| `src/components/site/` | The shared parts, such as project cards and flows |
| `src/lib/projects.ts` | The projects, as data |
| `src/lib/me.ts` | Links and certificates |
| `src/content/posts/` | The field notes, in Markdown |
| `src/styles.css` | The look, in light and dark |

## Run it

Needs Node.js 24, the version CI uses.

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static output in dist/
npm run lint
npm run typecheck
npm test
```

The build stops without a file called `internal-names.local` (see [Writing in Obsidian](#writing-in-obsidian)). To try the site without one, run `CI=1 npm run build`.

## Deploy

Every pull request is linted, type checked, tested and built. Every push to `main` is also deployed to a Cloudflare Worker that serves `dist/`. Its settings are in `wrangler.jsonc`, and the domain is managed in the Cloudflare dashboard. The job needs two repository secrets: `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN` with the Workers Editor permission.

## Field notes

Posts live in `src/content/posts/*.md`. The file name is the URL slug, and the frontmatter is checked against the schema in `src/content.config.ts`:

```yaml
---
title: "Kubernetes Said OOMKilled. It Wasn't."
deck: "Debugging a Disk-Pressure Eviction on EKS"   # optional subtitle
description: "One-paragraph summary used for previews and the feed."
date: 2026-09-30
updated: 2026-10-02                                   # optional
tags: ["Kubernetes", "EKS", "SRE"]
shelf: production                                     # one of SHELVES in src/lib/shelves.ts
series: migrations                                    # optional, one of SERIES in the same file
part: 1                                               # its place in the series
symbol: disk                                          # optional, drawn on its 3D object; one of SYMBOLS in src/lib/symbols.ts
repo: https://github.com/atkaridarshan04/...          # optional
draft: true                                           # shown in dev only
---
```

Images referenced from a post go under `src/content/posts/<slug>/` and are linked as `./<slug>/name.png`; the build converts them to WebP and sets their size. Optional `files:` lists the repository paths a post cites, shown as a source panel under the body. The syntax the post page renders (titled code fences, callouts, figures, footnotes) is in [docs/writing-guide.md](docs/writing-guide.md). Every post gets an Open Graph card drawn at build time from its title, deck, date and tags, served at `/writing/<slug>/og.png`.

### Writing in Obsidian

Notes are drafted in the vault and pulled in with:

```bash
npm run sync:posts            # VAULT_DIR or --vault override the vault path
npm run sync:posts -- --dry-run
```

Every note under `Tech/LinkedIn Posts` tagged `LinkedIn` is a post; any other note becomes one with `Publish: true` in its frontmatter, and `Publish: false` opts out. Optional frontmatter: `Slug`, `Title`, `Description`, `Repo`, `Updated`, `Draft`, `Shelf`. Without `Shelf`, the folder decides. A note called `Part 2 - Title` in a folder `<Name> Series` becomes part 2 of that series; add a new series to `src/lib/shelves.ts` first. The note name is the title, with anything after ` - ` used as the deck; image embeds are copied across, wikilinks become plain text or a link to another published note, and the trailing hashtag line becomes tags. A note that mentions an internal name is skipped and reported, since this repository is public. The names are listed one per line in `internal-names.local`, which git ignores; without that file the sync, the build and the pre-push hook stop. The build and the hook look at every file git would publish, not only the notes. CI has no list and skips the check. A post whose `source:` line has been removed is treated as hand-maintained and left alone, so a note can be expanded here past its vault version.
