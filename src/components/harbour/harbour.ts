/* Opens and closes the island panels, and hands the camera moves to the 3D
   scene once it has loaded. No WebGL: the buttons and panels still work. */
import type { Harbour } from "./scene";

document.addEventListener("astro:page-load", () => {
  const root = document.querySelector<HTMLElement>("[data-harbour]");
  if (!root) return;
  const page = new AbortController();
  const tags = [...root.querySelectorAll<HTMLButtonElement>("[data-isle]")];
  let scene: Harbour | undefined;
  let open: string | null = null;

  const show = (id: string | null) => {
    const last = open;
    open = id;
    for (const tag of tags) {
      const on = tag.dataset.isle === id;
      tag.setAttribute("aria-expanded", String(on));
      const panel = document.getElementById(`isle-${tag.dataset.isle}`);
      if (panel) panel.hidden = !on;
    }
    root.classList.toggle("in", Boolean(id));
    scene?.visit(id);
    if (id) document.querySelector<HTMLElement>(`#isle-${id} h2`)?.focus({ preventScroll: true });
    else if (last) tags.find((t) => t.dataset.isle === last)?.focus({ preventScroll: true });
  };

  for (const tag of tags) tag.addEventListener("click", () => show(open === tag.dataset.isle ? null : (tag.dataset.isle ?? null)));
  for (const shut of root.querySelectorAll("[data-shut]")) shut.addEventListener("click", () => show(null));
  document.addEventListener("keydown", (e) => e.key === "Escape" && open && show(null), { signal: page.signal });
  document.addEventListener("astro:before-swap", () => (page.abort(), scene?.stop()), { once: true });

  import("./scene")
    .then(({ start, isTall }) => {
      if (page.signal.aborted) return;
      let tall: boolean;
      const build = () => {
        scene?.stop();
        tall = isTall(root);
        scene = start(root, tags, show);
        if (open) scene.visit(open);
      };
      build();
      root.classList.add("live");
      /* a phone that is turned needs the other set of places */
      addEventListener("resize", () => isTall(root) !== tall && build(), { signal: page.signal });
    })
    .catch((error) => console.warn("The 3D harbour could not start", error));
});
