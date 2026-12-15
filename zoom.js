// Turns scrolling through the first section into a zoom through nested boards,
// the way Coconut's camera does it.
//
// The frames are screenshots of the app, each taken after zooming the one
// before by `r` about a fixed point (px, py, as fractions of the frame). So
// frame i scaled by r^f about that point, with frame i+1 scaled by r^(f-1)
// over it, is the camera part of the way between them. First, the page itself
// zooms until its 2027 tile fills the screen as frame 0.
(() => {
  "use strict";

  const R1 = 3.5714285714285716 ** (1 / 3); // 2027's Travel tile, in three steps
  const R2 = 2.5 ** (1 / 3); // Travel's Japan tile, and Japan's Kyoto tile
  const STEPS = [
    { r: R1, px: 0.5, py: 0.42333 },
    { r: R1, px: 0.5, py: 0.42333 },
    { r: R1, px: 0.5, py: 0.42333, enters: "Travel" },
    { r: R2, px: 0.11667, py: 0.408 },
    { r: R2, px: 0.11667, py: 0.408 },
    { r: R2, px: 0.11667, py: 0.408, enters: "Japan, November" },
    { r: R2, px: 0.11667, py: 0.408 },
    { r: R2, px: 0.11667, py: 0.408 },
    { r: R2, px: 0.11667, py: 0.408, enters: "Kyoto" },
  ];
  // Each frame's background at its edges: what shows beyond it.
  const EDGES = {
    light: ["#f6ebdd", "#f6ebdd", "#f6ebdd", "#fbe9e5", "#fbe9e5", "#fbe9e5", "#f6ebdd", "#f6ebdd", "#f6ebdd", "#fbe9e5"],
    dark: ["#211d17", "#211d17", "#211d17", "#231817", "#231817", "#231817", "#211d17", "#211d17", "#211d17", "#231817"],
  };
  const FRAMES = STEPS.length + 1;
  const ASPECT = 16 / 10;
  const OCTAVE = 0.55; // screens of scrolling per doubling of zoom
  const HOLD = 0.45; // screens to stay on the last board
  const TILE_RADIUS = 14;

  const section = document.getElementById("zoom");
  const viewport = document.getElementById("viewport");
  const world = document.getElementById("world");
  const tile = document.getElementById("tile");
  const hint = document.getElementById("hint");
  const frames = document.getElementById("frames");
  const crumbs = document.getElementById("crumbs");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const dark = matchMedia("(prefers-color-scheme: dark)");

  const imgs = [];
  for (let i = 0; i < FRAMES; i++) {
    const img = document.createElement("img");
    img.alt = "";
    img.decoding = "async";
    frames.append(img);
    imgs.push(img);
  }

  let theme = "";
  let loadedAll = false;
  function setSources() {
    theme = dark.matches ? "dark" : "light";
    imgs.forEach((img, i) => {
      if (i > 1 && !loadedAll) return;
      const n = `img/zoom/z${String(i).padStart(2, "0")}-${theme}`;
      img.srcset = `${n}-1440.webp 1440w, ${n}-2880.webp 2880w`;
      img.src = `${n}-1440.webp`;
    });
  }

  // Layout, in px of the sticky viewport.
  let vh = 0;
  let S = { x: 0, y: 0, w: 0, h: 0 }; // where a frame sits when it's the view
  let k0 = 1; // the page's zoom that makes the tile the view
  let p0 = { x: 0, y: 0 };
  let levels = []; // [{name, at}]: where in octaves each board is entered
  let total = 0;
  let enabled = false;

  function layout() {
    enabled = !reduce.matches;
    world.style.transform = "";
    world.style.visibility = "";
    frames.style.visibility = "hidden";
    tile.style.removeProperty("--tile-radius");
    viewport.style.background = "";
    if (!enabled) {
      section.style.height = "";
      levels = [{ name: "Coconut", at: 0 }];
      drawCrumbs(0);
      return;
    }
    const vw = viewport.clientWidth;
    vh = viewport.clientHeight;
    // Wide screens are covered by the frames; tall ones show the whole frame.
    const cover = vw / vh >= 1.2;
    const w = cover ? Math.max(vw, vh * ASPECT) : Math.min(vw, vh * ASPECT);
    S = { w, h: w / ASPECT, x: (vw - w) / 2, y: (vh - w / ASPECT) / 2 };
    Object.assign(frames.style, { left: `${S.x}px`, top: `${S.y}px`, width: `${S.w}px`, height: `${S.h}px` });
    frames.classList.toggle("contain", !cover);
    for (const img of imgs) img.sizes = `${Math.round(S.w)}px`;

    const t = tile.getBoundingClientRect();
    const v = viewport.getBoundingClientRect();
    const T = { x: t.left - v.left, y: t.top - v.top, w: t.width };
    k0 = S.w / T.w;
    // The point the page zooms about, so the tile lands exactly on S.
    p0 = { x: (T.x * k0 - S.x) / (k0 - 1), y: (T.y * k0 - S.y) / (k0 - 1) };

    let at = Math.log2(k0);
    levels = [{ name: "Coconut", at: 0 }, { name: "2027", at }];
    for (const s of STEPS) {
      at += Math.log2(s.r);
      if (s.enters) levels.push({ name: s.enters, at });
    }
    total = at;
    section.style.height = `${vh * (1 + total * OCTAVE + HOLD)}px`;
  }

  function mix(a, b, f) {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const ch = (p, s) => (p >> s) & 255;
    const c = (s) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * f);
    return `rgb(${c(16)} ${c(8)} ${c(0)})`;
  }

  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  let shownCrumbs = -1;
  function drawCrumbs(depth) {
    if (depth === shownCrumbs) return;
    shownCrumbs = depth;
    crumbs.replaceChildren();
    levels.slice(0, depth + 1).forEach((level, i) => {
      if (i > 0) {
        const sep = document.createElement("span");
        sep.textContent = "›";
        sep.setAttribute("aria-hidden", "true");
        crumbs.append(" ", sep, " ");
      }
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = level.name;
      if (i === depth) b.setAttribute("aria-current", "location");
      b.addEventListener("click", () => {
        if (!enabled) return;
        const top = section.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + level.at * OCTAVE * vh, behavior: "smooth" });
      });
      crumbs.append(b);
    });
  }

  function render() {
    if (!enabled) return;
    const scrolled = -section.getBoundingClientRect().top;
    const u = Math.min(total, Math.max(0, scrolled / (OCTAVE * vh)));
    const L0 = Math.log2(k0);
    const edges = EDGES[theme];

    if (u < L0) {
      // The page zooms into its tile.
      const f = u / L0;
      world.style.visibility = "";
      frames.style.visibility = "hidden";
      world.style.transformOrigin = `${p0.x}px ${p0.y}px`;
      world.style.transform = f > 0 ? `scale(${k0 ** f})` : "";
      tile.style.setProperty("--tile-radius", `${TILE_RADIUS * (1 - f) ** 2}px`);
      hint.style.opacity = String(1 - smooth(0, 0.25, f));
      viewport.style.background = f > 0.6 ? mix(cssCanvas(), edges[0], smooth(0.6, 1, f)) : "";
    } else {
      world.style.visibility = "hidden";
      frames.style.visibility = "visible";
      let v = u - L0;
      let i = 0;
      while (i < STEPS.length && v >= Math.log2(STEPS[i].r)) {
        v -= Math.log2(STEPS[i].r);
        i++;
      }
      const step = STEPS[i];
      const f = step ? v / Math.log2(step.r) : 0;
      imgs.forEach((img, j) => {
        img.style.visibility = j === i || (step && j === i + 1) ? "visible" : "hidden";
      });
      const base = imgs[i];
      if (step) {
        const origin = `${step.px * 100}% ${step.py * 100}%`;
        const next = imgs[i + 1];
        base.style.transformOrigin = origin;
        base.style.transform = `scale(${step.r ** f})`;
        next.style.transformOrigin = origin;
        next.style.transform = `scale(${step.r ** (f - 1)})`;
        // The sharper frame takes over early; it's the same picture.
        next.style.opacity = String(Math.min(1, f * 1.6));
        viewport.style.background = mix(edges[i], edges[i + 1], f);
      } else {
        base.style.transform = "";
        viewport.style.background = edges[i];
      }
      base.style.opacity = "1";
    }
    let depth = 0;
    levels.forEach((l, d) => {
      if (u >= l.at - 1e-6) depth = d;
    });
    drawCrumbs(depth);
  }

  // The canvas colour as #rrggbb, for mixing with a frame's edge.
  function cssCanvas() {
    return dark.matches ? "#131211" : "#f9f7f2";
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  }

  function reset() {
    shownCrumbs = -1;
    layout();
    render();
  }

  setSources();
  window.addEventListener("load", () => {
    loadedAll = true;
    setSources();
  });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", reset);
  reduce.addEventListener("change", reset);
  dark.addEventListener("change", () => {
    setSources();
    reset();
  });
  if (tile.complete) reset();
  else tile.addEventListener("load", reset, { once: true });
  reset();
})();
