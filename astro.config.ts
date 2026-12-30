import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://atkaridarshan.online",
  integrations: [sitemap()],
  markdown: {
    shikiConfig: {
      theme: "github-dark",
      transformers: [
        {
          /* keep the fence's title="path" so the page can label the block */
          name: "code-title",
          pre(node) {
            const raw = this.options.meta?.__raw ?? "";
            const title = raw.match(/title="([^"]+)"/)?.[1];
            if (title) node.properties["data-title"] = title;
          },
        },
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
