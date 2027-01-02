import { png, renderCard } from "@/lib/og";

export async function GET() {
  return png(await renderCard({ title: "Darshan Atkari", deck: "DevOps and platform engineer. I get software safely out to sea." }));
}
