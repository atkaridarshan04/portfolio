/* In-place filtering by tag. One set of chips drives every list marked
   data-filter-list; rows are hidden rather than re-rendered, and the choice is
   kept in the hash so a filtered view can be shared or come back. */
function initFilter() {
  const box = document.querySelector<HTMLElement>("[data-filter]");
  const status = document.querySelector<HTMLElement>("[data-filter-status]");
  const lists = [...document.querySelectorAll<HTMLElement>("[data-filter-list]")];
  if (!box || !status || !lists.length) return;
  const chips = [...box.querySelectorAll<HTMLButtonElement>("button[data-tag]")];
  const more = box.querySelector<HTMLButtonElement>("button[data-more]");
  const panel = document.getElementById("filter-more");

  /* the cards glide to their new places where the browser can do that */
  const apply = (tag: string, push = true) => {
    if (!push || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return update(tag, push);
    const rows = lists.flatMap((list) => [...list.querySelectorAll<HTMLElement>("li[data-tags] > a")]);
    rows.forEach((row, i) => (row.style.viewTransitionName = `row-${i}`));
    document.startViewTransition(() => update(tag, push)).finished.finally(() => rows.forEach((row) => (row.style.viewTransitionName = "")));
  };

  const update = (tag: string, push: boolean) => {
    const counts = lists.map((list) => {
      const rows = [...list.querySelectorAll<HTMLElement>("li[data-tags]")];
      for (const row of rows) row.hidden = Boolean(tag) && !(row.dataset.tags ?? "").split(" ").includes(tag);
      const n = rows.filter((row) => !row.hidden).length;
      return `${n} ${list.dataset.filterList}${n === 1 ? "" : "s"}`;
    });
    status.textContent = counts.join(", ");
    for (const chip of chips) chip.setAttribute("aria-pressed", String((chip.dataset.tag ?? "") === tag));
    if (tag && panel?.querySelector(`[data-tag="${tag}"]`)) {
      panel.hidden = false;
      more?.setAttribute("aria-expanded", "true");
    }
    /* keep the state: the router ignores Back to an entry without it */
    if (push) history.replaceState(history.state, "", tag ? `#${tag}` : location.pathname);
  };

  for (const chip of chips) {
    chip.addEventListener("click", () => apply(chip.getAttribute("aria-pressed") === "true" ? "" : (chip.dataset.tag ?? "")));
  }
  more?.addEventListener("click", () => {
    if (!panel) return;
    panel.hidden = !panel.hidden;
    more.setAttribute("aria-expanded", String(!panel.hidden));
  });

  const initial = location.hash.slice(1);
  if (chips.some((c) => c.dataset.tag && c.dataset.tag === initial)) {
    apply(initial, false);
    box.scrollIntoView({ block: "center" });
  }
}
document.addEventListener("astro:page-load", initFilter);
