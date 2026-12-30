/* The desktop: windows that open, move and stack, and a terminal,
   with a second screen of tabs below. On a phone one window shows at a time. */
document.addEventListener("astro:page-load", () => {
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  if (!desk) return;
  const page = new AbortController();
  const timers: number[] = [];
  document.addEventListener("astro:before-swap", () => (page.abort(), timers.forEach(clearInterval)), { once: true });

  const $ = <E extends Element = HTMLElement>(q: string) => desk.querySelector<E>(q)!;
  const windows = [...desk.querySelectorAll<HTMLElement>(".win")];
  const small = () => innerWidth <= 760;
  let top = 10;
  const front = (win: HTMLElement) => (win.style.zIndex = String(++top));
  const input = $<HTMLInputElement>("#cmd");
  const open = (id: string) => {
    /* an app is a window up here, or a tab on the screen below */
    const tab = desk.querySelector<HTMLElement>(`#${id}-tab`);
    if (tab) {
      tab.click();
      $("#more").scrollIntoView();
      return;
    }
    scrollTo({ top: 0 });
    const win = $(`#${id}`);
    if (small()) windows.forEach((w) => (w.hidden = w !== win));
    win.hidden = false;
    front(win);
    if (id === "terminal") input.focus({ preventScroll: true });
  };
  if (small()) windows.forEach((w) => (w.hidden = w.id !== "about"));

  for (const win of windows) {
    win.addEventListener("pointerdown", () => front(win));
    win.querySelector("[data-close]")?.addEventListener("click", () => (win.hidden = true));
    const bar = win.querySelector<HTMLElement>(".win-top")!;
    let grip: [number, number] | null = null;
    bar.addEventListener("pointerdown", (e) => {
      if (small() || (e.target as Element).closest("button")) return;
      const at = win.getBoundingClientRect();
      grip = [e.clientX - at.left, e.clientY - at.top];
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", (e) => {
      if (!grip) return;
      win.style.left = `${Math.max(-200, Math.min(innerWidth - 120, e.clientX - grip[0]))}px`;
      win.style.top = `${Math.max(36, Math.min(innerHeight - 60, e.clientY - grip[1] + scrollY))}px`;
    });
    for (const end of ["pointerup", "pointercancel"]) bar.addEventListener(end, () => (grip = null));
  }

  /* ── projects ── */
  const files = [...desk.querySelectorAll<HTMLElement>("[data-file]")];
  const buttons = [...desk.querySelectorAll<HTMLButtonElement>("[data-project]")];
  const project = (slug: string) => {
    files.forEach((f) => (f.hidden = f.dataset.file !== slug));
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.project === slug)));
    $(".folder").scrollTop = 0;
  };
  desk.addEventListener("click", (e) => {
    const target = e.target as Element;
    const app = target.closest<HTMLElement>("[data-open]")?.dataset.open;
    const slug = target.closest<HTMLElement>("[data-project]")?.dataset.project;
    if (app) open(app);
    if (slug) project(slug);
  });

  /* ── the row of notes, moved by its arrows ── */
  const row = $("#notes .notes");
  const arrows = [...desk.querySelectorAll<HTMLButtonElement>("[data-roll]")];
  const ends = () => arrows.forEach((b) => (b.disabled = b.dataset.roll === "1" ? row.scrollLeft + row.clientWidth >= row.scrollWidth - 2 : row.scrollLeft <= 2));
  arrows.forEach((b) => b.addEventListener("click", () => row.scrollBy({ left: Number(b.dataset.roll) * row.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })));
  row.addEventListener("scroll", ends, { passive: true });
  new ResizeObserver(ends).observe(row);

  /* ── terminal ── */
  const out = $("#terminal pre");
  const say = (text: string, kind = "") => {
    const row = document.createElement("span");
    row.className = kind;
    row.textContent = `${text}\n`;
    out.append(row);
    const box = $("#terminal .win-in");
    box.scrollTop = box.scrollHeight;
  };
  const slugs = JSON.parse(desk.dataset.projects ?? "[]") as string[];
  const apps = [...desk.querySelectorAll<HTMLElement>(".dock [data-open]")].map((b) => b.dataset.open ?? "");
  const commands: Record<string, () => void> = {
    help: () => say(`apps:     ${apps.join("  ")}\nprojects: ls, then open <name>\nfun:      deploy\nother:    resume  harbour  clear`),
    ls: () => say(slugs.join("\n")),
    clear: () => out.replaceChildren(),
    resume: () => (say("opening the résumé"), window.open(desk.dataset.resume, "_blank", "noopener")),
    harbour: () => location.assign("/"),
    deploy: () => ["building the image", "scanning it", "signing it", "one pod first", "live in production"].forEach((step, i) => timers.push(window.setTimeout(() => say(i < 4 ? `  ${step}` : `✓ ${step}`, i < 4 ? "" : "ok"), i * 550))),
  };
  say("Welcome. Try deploy or ls.");
  $("#terminal form").addEventListener("submit", (e) => {
    e.preventDefault();
    const typed = input.value.trim().toLowerCase();
    input.value = "";
    if (!typed) return;
    say(`you $ ${typed}`, "typed");
    const slug = typed.startsWith("open ") ? slugs.find((s) => s.startsWith(typed.slice(5).trim())) : undefined;
    if (slug) return project(slug), open("projects");
    const app = typed.replace(/^open /, "");
    if (Object.hasOwn(commands, typed)) commands[typed]();
    else if (apps.includes(app)) open(app);
    else say(`Not found: ${typed}. Type help.`);
  });

  const clock = $("time");
  const time = () => (clock.textContent = new Date().toLocaleString("en", { weekday: "short", hour: "2-digit", minute: "2-digit" }));
  time();
  timers.push(window.setInterval(time, 10_000));
});
