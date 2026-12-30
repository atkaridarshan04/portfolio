# Darshan Atkari Portfolio

- [Portfolio](https://atkaridarshan.online)
- [GitHub](https://github.com/atkaridarshan04)
- [LinkedIn](https://linkedin.com/in/darshan-atkari)

## Stack

Astro renders the site to static HTML. The home page opens on a small 3D harbour (`src/components/harbour/`, three.js, loaded after the page) and continues as a normal page, so everything can be read without it. `/desktop/` shows the same content as a desktop with windows and a terminal (`src/components/desktop/`). Projects are data in `src/lib/projects.ts`: each has the architecture picture from its repository (`src/assets/projects/arch/`) and a clickable flow drawn by `src/components/site/Arch.astro`, shown as two tabs on `/projects/<slug>/`. Light and dark follow the visitor's system until they use the toggle; links and certificates are in `src/lib/me.ts`. The field notes under `/writing` are Markdown pages built from a content collection. The look is defined in `src/styles.css`. Every push to `main` builds and deploys to Cloudflare Pages.

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static output in dist/
npm run lint
npm run typecheck
npm test
```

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
linkedin: https://www.linkedin.com/feed/update/...    # optional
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

Every note under `Tech/LinkedIn Posts` tagged `LinkedIn` is a post; any other note becomes one with `Publish: true` in its frontmatter, and `Publish: false` opts out. Optional frontmatter: `Slug`, `Title`, `Description`, `Repo`, `Updated`, `Draft`, `Shelf`. Without `Shelf`, the folder decides. A note called `Part 2 - Title` in a folder `<Name> Series` becomes part 2 of that series; add a new series to `src/lib/shelves.ts` first. The note name is the title, with anything after ` - ` used as the deck; image embeds are copied across, wikilinks become plain text or a link to another published note, and the trailing hashtag line becomes tags. A note that mentions an internal name is skipped and reported, since this repository is public. The names are listed one per line in `internal-names.local`, which git ignores; without that file the sync, the build and the pre-push hook stop. CI has no list and skips the check. A post whose `source:` line has been removed is treated as hand-maintained and left alone, so a note can be expanded here past its vault version.
