// webAgen research page: the hero page morph, the request trace in section 02 and
// the platform journey stepper. Loaded only on /research/webagen/ (front matter `scripts`).
// Everything here degrades: without JS both figures show a finished state; with
// reduced motion they stay on that finished frame.

const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Resolve after `ms`, but only count time while the figure is on screen and the tab is visible. */
function makeClock(root) {
  let visible = false;
  let waiters = [];
  const flush = () => {
    if (!visible || document.hidden) return;
    const ready = waiters;
    waiters = [];
    ready.forEach((fn) => fn());
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    flush();
  }).observe(root);
  document.addEventListener("visibilitychange", flush);
  const whenVisible = () => new Promise((resolve) => {
    waiters.push(resolve);
    flush();
  });
  const sleep = async (ms) => {
    await whenVisible();
    await new Promise((resolve) => setTimeout(resolve, ms));
  };
  return { sleep, whenVisible };
}

/* ---------------------------------------------------------
   Hero: one page, reshaped. The frame always holds a page. Each new
   prompt reshapes it in place: blocks that stay are moved and resized
   (FLIP), their content crossfades to the new variant, new blocks grow
   in and blocks that are no longer needed fade out. The static markup
   in webagen.html is the first scene, so no-JS and reduced motion show
   a finished page.
   --------------------------------------------------------- */
const CARD = (inner) => `<span class="wr-morph__card">${inner}</span>`;
const MORPH_CONTENT = {
  hero: `<span class="wr-morph__bar wr-morph__bar--h" style="--w:62%"></span><span class="wr-morph__bar" style="--w:44%"></span>`,
  about: `<span class="wr-morph__bar wr-morph__bar--h" style="--w:48%"></span><span class="wr-morph__bar" style="--w:70%"></span>`,
  banner: `<span class="wr-morph__bar wr-morph__bar--h" style="--w:36%"></span>`,
  chips: `<span class="wr-morph__chip wr-morph__chip--on"></span><span class="wr-morph__chip"></span><span class="wr-morph__chip"></span><span class="wr-morph__chip"></span>`,
  grid: ["cyan", "violet", "gold", "cream"]
    .map((c) => CARD(`<span class="wr-morph__img wr-morph__img--${c}"></span><span class="wr-morph__bar" style="--w:70%"></span><span class="wr-morph__bar wr-morph__bar--acc wr-morph__bar--s" style="--w:30%"></span>`))
    .join(""),
  stats: CARD(`<span class="wr-morph__num"></span><span class="wr-morph__bar wr-morph__bar--s" style="--w:70%"></span>`).repeat(3),
  team: CARD(`<span class="wr-morph__avatar"></span><span class="wr-morph__bar wr-morph__bar--s" style="--w:70%"></span>`).repeat(3),
  search: `<span class="wr-morph__field"></span><span class="wr-morph__field"></span><span class="wr-morph__field"></span><span class="wr-morph__field"></span><span class="wr-morph__go"></span>`,
  rows: CARD(`<span class="wr-morph__dot"></span><span class="wr-morph__bar" style="--w:80%"></span><span class="wr-morph__price"></span>`).repeat(3),
  cta: `<span class="wr-morph__bar" style="--w:46%"></span><span class="wr-morph__pill"></span>`,
};
const MORPH_LABEL = { hero: "hero", about: "hero", banner: "hero", chips: "filters", grid: "product-grid", stats: "stats", team: "team", search: "search", rows: "results", cta: "cta" };

/** Scenes: [key, variant, height in frame px (frame is 460 wide)]. A key shared between scenes is the same block, reshaped. */
export const MORPH_SCENES = [
  { prompt: "Show me running shoes", blocks: [["hero", "hero", 120], ["chips", "chips", 24], ["cards", "grid", 190], ["cta", "cta", 52]] },
  { prompt: "Tell me about the company", blocks: [["hero", "about", 76], ["cards", "stats", 78], ["team", "team", 96], ["cta", "cta", 52]] },
  { prompt: "Flights to Lisbon in May", blocks: [["search", "search", 100], ["hero", "banner", 54], ["cards", "rows", 150], ["cta", "cta", 52]] },
];

/** One block as markup; also used to write the static first scene into webagen.html. */
export function morphBlock(key, variant, height) {
  return `<div class="wr-morph__blk wr-morph__blk--${variant}" data-key="${key}" data-variant="${variant}" style="--h:${height}"><span class="wr-morph__tag">${MORPH_LABEL[variant]}</span><div class="wr-morph__ct">${MORPH_CONTENT[variant]}</div></div>`;
}

function initMorph() {
  const root = document.querySelector("[data-wr-morph]");
  if (!root || prefersReducedMotion) return;
  const page = root.querySelector("[data-morph-page]");
  const promptBox = root.querySelector("[data-morph-prompt]");
  const promptText = root.querySelector("[data-morph-text]");
  if (!page || !promptBox || !promptText) return;
  const EASE = "cubic-bezier(.22,1,.36,1)";
  const live = new Map([...page.querySelectorAll("[data-key]")].map((el) => [el.dataset.key, el]));
  const { sleep } = makeClock(root);

  const create = (key, variant, height) => {
    const tmp = document.createElement("div");
    tmp.innerHTML = morphBlock(key, variant, height);
    return tmp.firstElementChild;
  };

  const swapContent = (el, variant) => {
    const old = el.querySelector(".wr-morph__ct");
    const next = document.createElement("div");
    next.className = "wr-morph__ct is-hidden";
    next.innerHTML = MORPH_CONTENT[variant];
    el.appendChild(next);
    el.classList.replace(`wr-morph__blk--${el.dataset.variant}`, `wr-morph__blk--${variant}`);
    el.dataset.variant = variant;
    el.querySelector(".wr-morph__tag").textContent = MORPH_LABEL[variant];
    requestAnimationFrame(() => {
      old.classList.add("is-hidden");
      next.classList.remove("is-hidden");
    });
    setTimeout(() => old.remove(), 500);
  };

  function reshape(scene) {
    const pageBox = page.getBoundingClientRect();
    const before = new Map([...live].map(([key, el]) => [key, el.getBoundingClientRect()]));
    const keys = new Set(scene.blocks.map(([key]) => key));

    // blocks this scene does not use: pin them where they are and fade out
    live.forEach((el, key) => {
      if (keys.has(key)) return;
      const box = before.get(key);
      el.classList.add("is-leaving");
      el.style.setProperty("--lx", `${box.left - pageBox.left}px`);
      el.style.setProperty("--ly", `${box.top - pageBox.top}px`);
      el.style.setProperty("--lw", `${box.width}px`);
      el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.94)" }], { duration: 380, easing: EASE, fill: "forwards" }).finished.then(() => el.remove());
      live.delete(key);
    });

    // put the scene's blocks in order, creating or restyling as needed
    const placed = scene.blocks.map(([key, variant, height]) => {
      let el = live.get(key);
      const isNew = !el;
      if (isNew) {
        el = create(key, variant, height);
        live.set(key, el);
      } else {
        if (el.dataset.variant !== variant) swapContent(el, variant);
        el.style.setProperty("--h", height);
      }
      page.appendChild(el);
      return { el, isNew };
    });

    // FLIP: animate each kept block from its old box to its new one; new blocks grow in
    placed.forEach(({ el, isNew }, i) => {
      el.classList.add("is-touched");
      setTimeout(() => el.classList.remove("is-touched"), 1100 + i * 120);
      if (isNew) {
        el.animate([{ opacity: 0, transform: "translateY(14px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 620, delay: 180 + i * 90, easing: EASE, fill: "backwards" });
        return;
      }
      const from = before.get(el.dataset.key);
      const to = el.getBoundingClientRect();
      el.animate(
        [
          { transform: `translateY(${from.top - to.top}px)`, height: `${from.height}px` },
          { transform: "none", height: `${to.height}px` },
        ],
        { duration: 760, delay: i * 60, easing: EASE },
      );
    });
  }

  async function typePrompt(text) {
    promptText.textContent = "";
    for (const ch of text) {
      promptText.textContent += ch;
      await sleep(45);
    }
  }

  (async () => {
    await sleep(1800);
    for (let i = 1; ; i++) {
      const scene = MORPH_SCENES[i % MORPH_SCENES.length];
      await typePrompt(scene.prompt);
      await sleep(350);
      promptBox.classList.add("is-sent");
      setTimeout(() => promptBox.classList.remove("is-sent"), 900);
      await sleep(250);
      reshape(scene);
      await sleep(3200);
    }
  })();
}

/* ---------------------------------------------------------
   02 · Request trace: log lines appear one by one; every "stream"
   line fills its block in the page preview. Starts when the
   reveal observer (main.js) marks the figure .is-in, then loops
   while visible.
   --------------------------------------------------------- */
function initTrace() {
  const root = document.querySelector("[data-wr-trace]");
  if (!root || prefersReducedMotion) return;
  const lines = [...root.querySelectorAll("[data-trace-line]")];
  const blocks = [...root.querySelectorAll("[data-trace-blk]")];
  const { sleep } = makeClock(root);

  const reset = () => {
    lines.forEach((line) => line.classList.remove("is-on"));
    blocks.forEach((blk) => blk.classList.remove("is-filled"));
  };

  async function play() {
    for (;;) {
      reset();
      await sleep(600);
      for (const line of lines) {
        line.classList.add("is-on");
        const fill = line.dataset.fill;
        if (fill !== undefined) blocks[Number(fill)]?.classList.add("is-filled");
        await sleep(fill !== undefined ? 700 : 450);
      }
      await sleep(3600);
    }
  }

  root.classList.add("is-playing");
  reset();
  const start = () => play();
  if (root.classList.contains("is-in")) start();
  else {
    const observer = new MutationObserver(() => {
      if (!root.classList.contains("is-in")) return;
      observer.disconnect();
      start();
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
  }
}

/* ---------------------------------------------------------
   05 · Platform journey: the line draws node to node once in view
   (same behaviour as the ASAI page).
   --------------------------------------------------------- */
function initJourney() {
  const journey = document.querySelector("[data-journey]");
  if (!journey) return;
  const steps = journey.querySelectorAll(".journey__step");
  const light = () => steps.forEach((step, i) => setTimeout(() => step.classList.add("is-lit"), prefersReducedMotion ? 0 : 250 + i * 320));
  if (journey.classList.contains("is-in")) return light();
  const observer = new MutationObserver(() => {
    if (!journey.classList.contains("is-in")) return;
    observer.disconnect();
    light();
  });
  observer.observe(journey, { attributes: true, attributeFilter: ["class"] });
}

initMorph();
initTrace();
initJourney();
