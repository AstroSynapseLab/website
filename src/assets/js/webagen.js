// webAgen research page: the hero graph pulse and the request trace in section 02,
// plus the platform journey stepper. Loaded only on /research/webagen/ (front matter `scripts`).
// Everything here degrades: without JS both figures show a finished request; with
// reduced motion they stay on that finished frame.

const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const SVG_NS = "http://www.w3.org/2000/svg";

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
   Page blocks drawn into the hero's page frame (SVG, frame-local
   coordinates, 250 wide). Shared with the static markup in
   webagen.html, which is the first scenario fully built.
   --------------------------------------------------------- */
export const BLOCKS = {
  heading: (y) => `<rect class="wr-page__ph" x="16" y="${y}" width="150" height="12" rx="3"/><rect class="wr-page__ph2" x="16" y="${y + 20}" width="200" height="6" rx="3"/><rect class="wr-page__ph2" x="16" y="${y + 32}" width="170" height="6" rx="3"/><text class="wr-page__lbl" x="200" y="${y + 9}">heading</text>`,
  filters: (y) => `<rect class="wr-page__acc" x="16" y="${y}" width="52" height="16" rx="8"/><rect class="wr-page__ph" x="74" y="${y}" width="44" height="16" rx="8"/><rect class="wr-page__ph" x="124" y="${y}" width="58" height="16" rx="8"/><text class="wr-page__lbl" x="190" y="${y + 11}">filters</text>`,
  grid: (y) =>
    [0, 1, 2, 3]
      .map((i) => {
        const x = 16 + (i % 2) * 112;
        const yy = y + Math.floor(i / 2) * 82;
        return `<rect class="wr-page__card" x="${x}" y="${yy}" width="104" height="74" rx="6"/><rect class="wr-page__ph2" x="${x + 8}" y="${yy + 8}" width="88" height="38" rx="4"/><rect class="wr-page__ph" x="${x + 8}" y="${yy + 52}" width="56" height="6" rx="3"/><rect class="wr-page__acc wr-page__acc--soft" x="${x + 8}" y="${yy + 62}" width="26" height="5" rx="2"/>`;
      })
      .join("") + `<text class="wr-page__lbl" x="16" y="${y + 176}">product-grid</text>`,
  cta: (y) => `<rect class="wr-page__card" x="16" y="${y}" width="218" height="44" rx="8"/><rect class="wr-page__ph" x="28" y="${y + 12}" width="100" height="7" rx="3"/><rect class="wr-page__ph2" x="28" y="${y + 25}" width="70" height="5" rx="2"/><rect class="wr-page__acc" x="160" y="${y + 13}" width="62" height="18" rx="9"/>`,
  text: (y) =>
    [210, 200, 214, 140].map((w, i) => `<rect class="wr-page__ph2" x="16" y="${y + i * 12}" width="${w}" height="6" rx="3"/>`).join("") +
    `<text class="wr-page__lbl" x="16" y="${y + 58}">text-block</text>`,
  stats: (y) =>
    [0, 1, 2]
      .map((i) => `<rect class="wr-page__card" x="${16 + i * 74}" y="${y}" width="68" height="56" rx="6"/><rect class="wr-page__acc wr-page__acc--soft" x="${26 + i * 74}" y="${y + 12}" width="30" height="12" rx="3"/><rect class="wr-page__ph2" x="${26 + i * 74}" y="${y + 34}" width="44" height="5" rx="2"/>`)
      .join("") + `<text class="wr-page__lbl" x="16" y="${y + 72}">stats</text>`,
  detail: (y) => `<rect class="wr-page__card" x="16" y="${y}" width="218" height="150" rx="8"/><rect class="wr-page__img" x="26" y="${y + 10}" width="96" height="96" rx="6"/><rect class="wr-page__ph" x="132" y="${y + 14}" width="90" height="10" rx="3"/><rect class="wr-page__ph2" x="132" y="${y + 32}" width="80" height="6" rx="3"/><rect class="wr-page__ph2" x="132" y="${y + 44}" width="64" height="6" rx="3"/><rect class="wr-page__acc" x="132" y="${y + 62}" width="34" height="9" rx="3"/><rect class="wr-page__ph" x="26" y="${y + 118}" width="24" height="20" rx="4"/><rect class="wr-page__acc wr-page__acc--soft" x="54" y="${y + 118}" width="24" height="20" rx="4"/><rect class="wr-page__ph" x="82" y="${y + 118}" width="24" height="20" rx="4"/><text class="wr-page__lbl" x="150" y="${y + 132}">product-detail</text>`,
};
export const HEIGHTS = { heading: 46, filters: 28, grid: 186, cta: 56, text: 66, stats: 82, detail: 162 };
const PICK_LABEL = { heading: "heading", filters: "filters", grid: "product-grid", cta: "cta", text: "text-block", stats: "stats", detail: "product-detail" };

/** Build a page's blocks as SVG markup, top to bottom. */
export function pageMarkup(comps) {
  let y = 40;
  return comps
    .map((comp) => {
      const markup = `<g class="wr-page__blk is-on">${BLOCKS[comp](y)}</g>`;
      y += HEIGHTS[comp] + 12;
      return markup;
    })
    .join("");
}

export const SCENARIOS = [
  { prompt: "Show me running shoes", route: "browse", slots: "activity: running", comps: ["heading", "filters", "grid", "cta"] },
  { prompt: "Tell me about the company", route: "free", slots: null, comps: ["heading", "text", "stats", "cta"] },
  { prompt: "Size 42, the yellow pair", route: "buy", slots: "size: 42 · colour: yellow", comps: ["detail", "cta"] },
];

/* ---------------------------------------------------------
   Hero: graph pulse. A prompt types into the page frame, a pulse
   walks the GenUI graph (validate → router → [extractSlots] →
   select → create → stream → newComponent → … → end) and every pass
   through "stream" drops one component into the page.
   --------------------------------------------------------- */
function initGraph() {
  const root = document.querySelector("[data-wr-graph]");
  if (!root || prefersReducedMotion) return;
  const page = root.querySelector("[data-wr-page]");
  const prompt = root.querySelector("[data-wr-prompt]");
  const pulse = root.querySelector("[data-wr-pulse]");
  const send = root.querySelector("[data-wr-send]");
  if (!page || !prompt || !pulse) return;

  const nodes = Object.fromEntries([...root.querySelectorAll("[data-node]")].map((el) => [el.dataset.node, el]));
  const edges = {};
  root.querySelectorAll("[data-edge]").forEach((el) => {
    const nums = el.getAttribute("d").match(/-?\d+(\.\d+)?/g).map(Number);
    const pts = [];
    for (let i = 0; i < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
    edges[el.dataset.edge] = { el, pts };
  });
  const tags = Object.fromEntries([...root.querySelectorAll("[data-tag]")].map((el) => [el.dataset.tag, el]));
  const { sleep } = makeClock(root);

  const on = (key, state = true) => nodes[key]?.classList.toggle("is-on", state);
  const resetGraph = () => {
    Object.keys(nodes).forEach((key) => on(key, false));
    Object.values(tags).forEach((tag) => tag.classList.remove("is-on"));
    pulse.classList.remove("is-on");
  };
  const showTag = (key, text) => {
    tags[key].textContent = text;
    tags[key].classList.add("is-on");
  };

  async function travel(id, ms) {
    const edge = edges[id];
    if (!edge) return;
    const { el, pts } = edge;
    el.classList.add("is-hot");
    pulse.classList.add("is-on");
    const seg = [];
    let length = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(d);
      length += d;
    }
    await sleep(0);
    await new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        let dist = k * length;
        let i = 0;
        while (i < seg.length - 1 && dist > seg[i]) dist -= seg[i++];
        const [ax, ay] = pts[i];
        const [bx, by] = pts[i + 1];
        const r = seg[i] ? dist / seg[i] : 1;
        pulse.setAttribute("cx", ax + (bx - ax) * r);
        pulse.setAttribute("cy", ay + (by - ay) * r);
        if (k < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    setTimeout(() => el.classList.remove("is-hot"), 450);
  }

  async function typePrompt(text) {
    prompt.textContent = "";
    for (const ch of text) {
      prompt.textContent += ch;
      await sleep(38);
    }
  }

  async function run(scenario) {
    page.replaceChildren();
    resetGraph();
    await typePrompt(scenario.prompt);
    await sleep(380);
    send?.classList.add("is-sent");
    setTimeout(() => send?.classList.remove("is-sent"), 700);

    on("validate");
    await sleep(260);
    await travel("validate-router", 520);
    on("router");
    showTag("route", `route: ${scenario.route}`);
    await sleep(380);
    if (scenario.slots) {
      await travel("router-slots", 520);
      on("slots");
      showTag("slots", scenario.slots);
      await sleep(420);
      await travel("slots-select", 520);
    } else {
      await travel("router-select", 520);
    }

    let y = 40;
    for (let i = 0; i < scenario.comps.length; i++) {
      const comp = scenario.comps[i];
      on("select");
      showTag("comp", `pick: ${PICK_LABEL[comp]}`);
      await sleep(160);
      await travel("select-create", 380);
      on("create");
      await sleep(160);
      await travel("create-stream", 260);
      on("stream");
      await travel("stream-page", 220);
      const block = document.createElementNS(SVG_NS, "g");
      block.setAttribute("class", "wr-page__blk");
      block.innerHTML = BLOCKS[comp](y);
      page.appendChild(block);
      requestAnimationFrame(() => requestAnimationFrame(() => block.classList.add("is-on")));
      y += HEIGHTS[comp] + 12;
      await travel("stream-newc", 420);
      on("newc");
      ["select", "create", "stream"].forEach((key) => on(key, false));
      if (i < scenario.comps.length - 1) {
        await travel("newc-select", 480);
        on("newc", false);
      }
    }
    tags.comp.classList.remove("is-on");
    await travel("newc-end", 380);
    on("end");
    pulse.classList.remove("is-on");
    await sleep(2800);
  }

  (async () => {
    // the static markup already shows scenario 1 built; hold it briefly, then loop
    await sleep(1200);
    for (let i = 0; ; i++) await run(SCENARIOS[i % SCENARIOS.length]);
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

initGraph();
initTrace();
initJourney();
