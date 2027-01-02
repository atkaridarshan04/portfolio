import { getPublishedPosts } from "@/lib/posts";
import { png, renderCard } from "@/lib/og";

export async function GET() {
  const posts = await getPublishedPosts();
  return png(
    await renderCard({
      title: "Field notes",
      deck: "Things that broke or needed deciding on Kubernetes, cloud, GitOps and MLOps systems.",
      meta: `${posts.length} notes`,
    }),
  );
}
