/* The desktop: windows that open, move and stack, a terminal, and a monitor
   that breaks on request. On a phone one window shows at a time. */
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
    if (small()) windows.forEach((w) => (w.hidden = w.id !== id));
    const win = $(`#${id}`);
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
      win.style.top = `${Math.max(36, Math.min(innerHeight - 60, e.clientY - grip[1]))}px`;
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

  /* ── monitor ── */
  const monitor = $("#monitor");
  const state = $("#monitor strong");
  const line = $<SVGPathElement>("#monitor path");
  const values = Array.from({ length: 48 }, () => 24 + Math.random() * 12);
  let bad = 0;
  const tick = () => {
    values.push((bad ? 74 : 24) + Math.random() * 12);
    values.shift();
    line.setAttribute("d", `M${values.map((v, i) => `${(i * 340) / 47} ${92 - v}`).join("L")}`);
    if (bad && !--bad) {
      monitor.classList.remove("bad");
      state.textContent = "Recovered by itself";
      say("monitor: rolled back, all good", "ok");
    }
  };
  const crash = () => {
    bad = 14;
    monitor.classList.add("bad");
    state.textContent = "Errors are climbing";
  };
  $("[data-break]").addEventListener("click", crash);
  tick();
  timers.push(window.setInterval(tick, 350));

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
  const apps = windows.map((w) => w.id);
  const commands: Record<string, () => void> = {
    help: () => say(`apps:     ${apps.join("  ")}\nprojects: ls, then open <name>\nfun:      deploy  break\nother:    resume  harbour  clear`),
    ls: () => say(slugs.join("\n")),
    clear: () => out.replaceChildren(),
    resume: () => (say("opening the résumé"), window.open(desk.dataset.resume, "_blank", "noopener")),
    harbour: () => location.assign("/"),
    break: () => (say("breaking the demo..."), open("monitor"), crash()),
    deploy: () => ["building the image", "scanning it", "signing it", "one pod first", "live in production"].forEach((step, i) => timers.push(window.setTimeout(() => say(i < 4 ? `  ${step}` : `✓ ${step}`, i < 4 ? "" : "ok"), i * 550))),
  };
  say("Welcome. Try deploy, break or ls.");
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
