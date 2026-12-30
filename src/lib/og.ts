/* Open Graph cards, drawn at build time. Satori lays out a small React-like
   element tree with flexbox and the site's own fonts; resvg rasterises the
   SVG to PNG. One card per note and one for the archive, so a shared link
   shows the title instead of the generic site image. */
import fs from "node:fs/promises";
import path from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";

const WIDTH = 1200;
const HEIGHT = 630;

const FONT_DIR = (pkg: string) => path.resolve(process.cwd(), "node_modules/@fontsource", pkg, "files");
const fontFiles = [
  { name: "Gabarito", weight: 400, file: path.join(FONT_DIR("gabarito"), "gabarito-latin-500-normal.woff") },
  { name: "Gabarito", weight: 800, file: path.join(FONT_DIR("gabarito"), "gabarito-latin-800-normal.woff") },
] as const;

let fontsPromise: Promise<{ name: string; weight: 400 | 800; data: Buffer; style: "normal" }[]> | undefined;
function fonts() {
  fontsPromise ??= Promise.all(
    fontFiles.map(async (f) => ({ name: f.name, weight: f.weight, style: "normal" as const, data: await fs.readFile(f.file) })),
  );
  return fontsPromise;
}

const palette = { background: "#8fd6dc", foreground: "#12343b", muted: "#1d4f59", sea: "#19b3c8", cargo: ["#d63d26", "#f3b43f", "#1f5f8b", "#23705f"] };

type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style, ...extra, ...(children === undefined ? {} : { children }) },
});

export type Card = {
  title: string;
  deck?: string;
  /* the small line on the water, e.g. "30 September 2026, 6 min read" */
  meta?: string;
};

/* a loaded ship on the waterline, the site's mark */
const container = (i: number) => el("div", { width: 92, height: 44, borderRadius: 4, backgroundColor: palette.cargo[i % 4] });
const ship = el("div", { position: "absolute", right: 72, top: -128, display: "flex", flexDirection: "column", alignItems: "center" }, [
  el("div", { display: "flex", gap: 6 }, [0, 1].map(container)),
  el("div", { display: "flex", gap: 6, marginTop: 6 }, [2, 3, 0].map(container)),
  el("div", { width: 370, height: 52, marginTop: 6, backgroundColor: palette.foreground, borderBottomLeftRadius: 50, borderBottomRightRadius: 50, flexShrink: 0 }),
]);

export async function renderCard(card: Card): Promise<Buffer> {
  const titleSize = card.title.length <= 28 ? 104 : card.title.length <= 48 ? 84 : 68;
  const tree = el(
    "div",
    { width: WIDTH, height: HEIGHT, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px 56px", boxSizing: "border-box", backgroundColor: palette.background, color: palette.foreground, fontFamily: "Gabarito" },
    [
      el("div", { display: "flex", flexDirection: "column", gap: 22 }, [
        el("div", { fontWeight: 800, fontSize: titleSize, lineHeight: 1.02, letterSpacing: "-0.03em", lineClamp: 3 }, card.title),
        ...(card.deck ? [el("div", { fontSize: 34, lineHeight: 1.3, color: palette.muted, lineClamp: 2 }, card.deck)] : []),
      ]),
      el("div", { display: "flex", position: "relative", margin: "0 -72px -56px", padding: "34px 72px", justifyContent: "space-between", fontSize: 30, backgroundColor: palette.sea }, [
        ship,
        el("div", { fontWeight: 800 }, "Darshan Atkari"),
        el("div", {}, card.meta ?? "atkaridarshan.online"),
      ]),
    ],
  );

  const svg = await satori(tree as never, { width: WIDTH, height: HEIGHT, fonts: await fonts() });
  return new Resvg(svg, { fitTo: { mode: "width", value: WIDTH } }).render().asPng();
}

export const png = (data: Buffer) =>
  new Response(new Uint8Array(data), { headers: { "Content-Type": "image/png" } });
