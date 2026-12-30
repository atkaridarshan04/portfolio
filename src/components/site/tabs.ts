/* Tabs with the usual keys: the arrows move between them. */
document.addEventListener("astro:page-load", () => {
  for (const root of document.querySelectorAll<HTMLElement>("[data-tabs]")) {
    const tabs = [...root.querySelectorAll<HTMLButtonElement>("[role=tab]")];
    const pick = (tab: HTMLButtonElement) => {
      for (const t of tabs) {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute("aria-controls") ?? "");
        if (panel) panel.hidden = !on;
      }
    };
    /* a link can open a tab directly, such as /projects/x/#x-flow */
    const linked = tabs.find((t) => t.getAttribute("aria-controls") === location.hash.slice(1));
    if (linked) {
      pick(linked);
      root.scrollIntoView({ behavior: "instant" });
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => pick(tab));
      tab.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        const next = tabs[(i + step + tabs.length) % tabs.length];
        pick(next);
        next.focus();
      });
    });
  }
});
