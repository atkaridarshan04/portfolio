import { png, renderCard } from "@/lib/og";

export async function GET() {
  return png(await renderCard({ title: "Darshan Atkari", deck: "Cloud and DevOps engineer. I get software safely out to sea." }));
}
