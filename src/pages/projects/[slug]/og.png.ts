import type { APIContext } from "astro";
import { png, renderCard } from "@/lib/og";
import { PROJECTS } from "@/lib/projects";

export const getStaticPaths = () => PROJECTS.map((p) => ({ params: { slug: p.slug }, props: { title: p.name, deck: p.summary } }));
export const GET = async ({ props }: APIContext<{ title: string; deck: string }>) => png(await renderCard(props));
