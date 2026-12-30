/* Pick a box, or walk the diagram in order with "Next step". */
function initArch() {
  for (const root of document.querySelectorAll<HTMLElement>("[data-arch]")) {
    const boxes = [...root.querySelectorAll<HTMLButtonElement>("[data-box]")];
    const lanes = [...root.querySelectorAll<SVGPathElement>("[data-lane]")];
    const name = root.querySelector("[data-arch-name]");
    const text = root.querySelector("[data-arch-text]");
    const next = root.querySelector("[data-arch-next]");
    if (!name || !text || !next) continue;
    let at = 0;
    const pick = (i: number) => {
      at = i;
      const box = boxes[i];
      boxes.forEach((b) => b.setAttribute("aria-pressed", String(b === box)));
      lanes.forEach((l) => l.classList.toggle("on", (l.dataset.lane ?? "").split(" ").includes(box.dataset.box ?? "")));
      name.textContent = box.dataset.name ?? "";
      text.textContent = box.dataset.text ?? "";
      next.textContent = i === boxes.length - 1 ? "Start again" : "Next step";
    };
    boxes.forEach((box, i) => box.addEventListener("click", () => pick(i)));
    next.addEventListener("click", () => pick((at + 1) % boxes.length));
    pick(0);
  }
}
document.addEventListener("astro:page-load", initArch);
