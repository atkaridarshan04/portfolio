import { getCollection, type CollectionEntry } from "astro:content";

export type Post = CollectionEntry<"posts">;

/* Newest first. Drafts show up in `astro dev` so they can be proofread in
   place, and are dropped from the production build. */
export async function getPublishedPosts(): Promise<Post[]> {
  const all = await getCollection("posts", ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export function readingTime(body: string | undefined): number {
  const words = (body ?? "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/* 30 September 2026. Notes carry a date without a time, which is midnight UTC. */
export function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function tagSlug(tag: string): string {
  return tag.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export type TagCount = { tag: string; slug: string; count: number };

export function countTags(posts: Post[]): TagCount[] {
  const counts = new Map<string, TagCount>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      const slug = tagSlug(tag);
      const entry = counts.get(slug) ?? { tag, slug, count: 0 };
      entry.count += 1;
      counts.set(slug, entry);
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/* A series counts as one: only its first part stays, at the place of its newest part. */
export function withSeriesOnce(posts: Post[]): Post[] {
  const seen = new Set<string>();
  return posts.flatMap((p) => {
    if (!p.data.series) return [p];
    if (seen.has(p.data.series)) return [];
    seen.add(p.data.series);
    return seriesParts(posts, p.data.series).slice(0, 1);
  });
}

/* The parts of a series, in reading order. */
export function seriesParts(posts: Post[], series: Post["data"]["series"]): Post[] {
  return posts.filter((p) => series && p.data.series === series).sort((a, b) => (a.data.part ?? 0) - (b.data.part ?? 0));
}
