import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { SERIES, SHELVES } from "./lib/shelves";
import { SYMBOLS } from "./lib/symbols";

/* One collection: the field notes. Files land in src/content/posts, either
   written by hand or pulled out of the Obsidian vault by scripts/sync-posts.mjs,
   and the file name is the URL slug. */
const posts = defineCollection({
  loader: glob({ base: "./src/content/posts", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string(),
    /* the subtitle after the dash in the note's name, when there is one */
    deck: z.string().optional(),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    /* the shelf it stands on in the library, and its place in a series */
    shelf: z.enum(SHELVES.map((s) => s.id)),
    series: z.enum(SERIES.map((s) => s.id)).optional(),
    part: z.number().int().positive().optional(),
    /* drawn on its 3D object */
    symbol: z.enum(Object.keys(SYMBOLS) as [keyof typeof SYMBOLS]).optional(),
    /* the repository or doc the note came out of, and the files it cites */
    repo: z.string().url().optional(),
    files: z.array(z.string()).default([]),
    /* where the discussion happened, if it was posted */
    linkedin: z.string().url().optional(),
    /* drafts build in dev and are left out of the production site */
    draft: z.boolean().default(false),
    /* vault-relative path of the note this was synced from */
    source: z.string().optional(),
  }),
});

export const collections = { posts };
