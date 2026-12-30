/* Pick a box, or walk the diagram in order with "Next step". The ship, or what
   travels in that world, follows the lane to the box and is loaded at every stop. */
const DOCK = { wide: 62, tall: 50 }; /* how far below the middle of a box the ship lies, as in styles.css */

function initArch() {
  for (const root of document.querySelectorAll<HTMLElement>("[data-arch]")) {
    const boxes = [...root.querySelectorAll<HTMLButtonElement>("[data-box]")];
    const lanes = [...root.querySelectorAll<SVGPathElement>("[data-lane]")];
    const cargo = [...root.querySelectorAll<SVGElement>("[data-cargo]")];
    const name = root.querySelector("[data-arch-name]");
    const text = root.querySelector("[data-arch-text]");
    const next = root.querySelector("[data-arch-next]");
    const ship = root.querySelector<HTMLElement>(".ship");
    const tall = root.querySelector<SVGSVGElement>(".lanes.tall");
    if (!name || !text || !next || !ship || !tall) continue;
    let at = 0;
    let trip: Animation | undefined;

    const sail = (from: string, to: string) => {
      trip?.cancel();
      ship.classList.remove("sailing");
      if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const turned = getComputedStyle(tall).display !== "none";
      const { width, height } = (turned ? tall : root.querySelector<SVGSVGElement>(".lanes.wide")!).viewBox.baseVal;
      const middle = (id: string) => {
        const cell = boxes.find((b) => b.dataset.box === id)!.style;
        const c = (Number(cell.getPropertyValue("--c")) - 0.5) * 100, r = Number(cell.getPropertyValue("--r")) - 0.5;
        return turned ? { x: r * 100, y: c * 1.2 } : { x: c, y: r * 120 };
      };
      const lane = lanes.find((l) => l.closest(turned ? ".tall" : ".wide") && [`${from} ${to}`, `${to} ${from}`].includes(l.dataset.lane ?? ""));
      const way = lane ? Array.from({ length: 21 }, (_, i) => lane.getPointAtLength((lane.getTotalLength() * i) / 20)) : [];
      if (lane?.dataset.lane === `${to} ${from}`) way.reverse();
      const points = [middle(from), ...way, middle(to)];
      const ends = [points[0], points[points.length - 1]];
      ship.classList.toggle("back", ends[1].x < ends[0].x);
      ship.classList.add("sailing");
      /* it leaves the quay, rides the lane, and comes in below the next box */
      const mine = ship.animate(points.map((p, i) => ({
        left: `${(p.x / width) * 100}%`,
        top: `calc(${(p.y / height) * 100}% + ${DOCK[turned ? "tall" : "wide"] * (1 - Math.sin((Math.PI * i) / (points.length - 1)))}px)`,
      })), { duration: 1100, easing: "cubic-bezier(0.45, 0, 0.25, 1)" });
      trip = mine;
      /* a trip that was cut short must not end the one that replaced it */
      mine.onfinish = () => { if (trip === mine) ship.classList.remove("sailing"); };
    };

    const show = (i: number) => {
      const from = boxes[at], box = boxes[i];
      at = i;
      boxes.forEach((b, n) => {
        b.setAttribute("aria-pressed", String(b === box));
        b.classList.toggle("done", n < i);
      });
      cargo.forEach((c, n) => c.classList.toggle("aboard", n <= i));
      const order = boxes.map((b) => b.dataset.box ?? "");
      for (const l of lanes) {
        const ends = (l.dataset.lane ?? "").split(" ").map((id) => order.indexOf(id));
        l.classList.toggle("on", ends.includes(i));
        l.classList.toggle("done", ends.every((n) => n <= i));
      }
      for (const v of ["--c", "--r"]) ship.style.setProperty(v, box.style.getPropertyValue(v));
      name.textContent = box.dataset.name ?? "";
      text.textContent = box.dataset.text ?? "";
      next.textContent = i === boxes.length - 1 ? "Start again" : "Next step";
      sail(from.dataset.box ?? "", box.dataset.box ?? "");
    };
    const pick = (i: number) => {
      show(i);
      /* where the diagram is taller than the screen, follow the ship */
      boxes[i].scrollIntoView({ block: "nearest" });
    };
    boxes.forEach((box, i) => box.addEventListener("click", () => pick(i)));
    next.addEventListener("click", () => pick((at + 1) % boxes.length));
    show(0);
  }
}
document.addEventListener("astro:page-load", initArch);
