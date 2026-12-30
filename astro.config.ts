import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://atkaridarshan.online",
  integrations: [sitemap()],
  /* notes that were removed but are still linked from elsewhere */
  redirects: {
    "/writing/restricted-isnt-a-fixed-wall/": "/writing/",
    "/writing/your-config-rules-are-firing-nobody-is-fixing-them/": "/writing/",
  },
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
