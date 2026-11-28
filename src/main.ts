import { initExplainers } from "./explainers";
import { renderMath, renderFormula } from "./math";
import "./style.css";
import models from "./data/models.json";
import chips from "./data/chips.json";
import modelsCSV from "./data/models.csv?raw";
import chipsCSV from "./data/chips.csv?raw";
import provenance from "./data/README.txt?raw";

const downloads: Record<string, [string, string]> = {
  "models.csv": [modelsCSV, "text/csv"],
  "chips.csv": [chipsCSV, "text/csv"],
  "README.txt": [provenance, "text/plain"],
};
for (const link of document.querySelectorAll<HTMLAnchorElement>(
  "[data-download]",
)) {
  const name = link.dataset.download!;
  const [content, type] = downloads[name];
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
}

interface Controls {
  "#previous": HTMLButtonElement;
  "#next": HTMLButtonElement;
  "#menu": HTMLDialogElement;
  "#speaker-dialog": HTMLDialogElement;
  "#data-dialog": HTMLDialogElement;
  "#epsilon": HTMLInputElement;
  "#sigmoid-count": HTMLInputElement;
  "#sigmoid-sharpness": HTMLInputElement;
  "#sigmoid-a": HTMLInputElement;
  "#sigmoid-b": HTMLInputElement;
  "#temperature": HTMLInputElement;
  "#language-only": HTMLInputElement;
  "#data-search": HTMLInputElement;
}
function $<S extends string>(
  selector: S,
): S extends keyof Controls ? Controls[S] : HTMLElement {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Missing presentation element: ${selector}`);
  return element as S extends keyof Controls ? Controls[S] : HTMLElement;
}
const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
];
const escapeHTML = (s: string) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const safeURL = (s: string) =>
  /^https?:\/\//.test(s) ? escapeHTML(s) : "https://epoch.ai/data/ai-models";
const svg = (body: string, view = "0 0 1100 370", label = "Diagram") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" role="img" aria-label="${label}">${body}</svg>`;
const sections = $$("main>section"),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
let active = 0,
  scrollFrame = 0;
let pendingTarget: number | null = null;
let navigationTimer = 0;
function finishNavigation() {
  pendingTarget = null;
  window.clearTimeout(navigationTimer);
  updatePosition();
}
function currentSection() {
  let idx = 0;
  for (let i = 0; i < sections.length; i++) {
    if (sections[i].getBoundingClientRect().top < innerHeight * 0.4) idx = i;
  }
  return idx;
}
function updatePosition() {
  scrollFrame = 0;
  active = currentSection();
  $("#position").textContent =
    String(active).padStart(2, "0") + " / " + sections[active].dataset.name;
  $("#previous").disabled = active === 0;
  $("#next").disabled = active === sections.length - 1;
  $("#progress").style.transform =
    `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`;
}
function go(i: number, block: ScrollLogicalPosition = "start") {
  pendingTarget = Math.max(0, Math.min(sections.length - 1, i));
  history.replaceState(null, "", "#" + sections[pendingTarget].id);
  window.clearTimeout(navigationTimer);
  navigationTimer = window.setTimeout(finishNavigation, 1400);
  sections[pendingTarget].scrollIntoView({
    behavior: reduced.matches ? "instant" : "smooth",
    block,
  });
}
$("#previous").onclick = () => go((pendingTarget ?? active) - 1);
$("#next").onclick = () => go((pendingTarget ?? active) + 1);
addEventListener("scrollend", finishNavigation);
// One wheel gesture advances one slide. Long slides retain native scrolling
// until their edge, and touch uses native CSS snap rather than event capture.
let wheelLocked = false;
let wheelIdle = 0;
let wheelDistance = 0;
addEventListener(
  "wheel",
  (event: WheelEvent) => {
    if (
      event.ctrlKey ||
      event.metaKey ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      document.querySelector("dialog[open]") ||
      (event.target instanceof Element &&
        event.target.closest("input, textarea, select, [contenteditable]"))
    )
      return;
    const delta =
      event.deltaY *
      (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (!delta) return;
    window.clearTimeout(wheelIdle);
    wheelIdle = window.setTimeout(() => {
      wheelLocked = false;
      wheelDistance = 0;
    }, 220);
    if (wheelLocked || pendingTarget !== null) {
      event.preventDefault();
      return;
    }
    const index = currentSection(),
      rect = sections[index].getBoundingClientRect();
    const direction = Math.sign(delta);
    // Do not jump away while there is still slide content below/above the viewport.
    if (
      (direction > 0 && rect.bottom > innerHeight + 2) ||
      (direction < 0 && rect.top < $("header").offsetHeight - 2)
    )
      return;
    event.preventDefault();
    if (Math.sign(wheelDistance) !== direction) wheelDistance = 0;
    wheelDistance += delta;
    if (Math.abs(wheelDistance) < 24) return;
    wheelLocked = true;
    go(index + direction, direction < 0 ? "end" : "start");
  },
  { passive: false },
);
addEventListener("touchstart", finishNavigation, { passive: true });
addEventListener(
  "scroll",
  () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updatePosition);
  },
  { passive: true },
);
$("#menu-list").innerHTML = sections
  .map(
    (s, i) =>
      `<a href="#${s.id}"><span>${String(i).padStart(2, "0")}</span>${s.dataset.name}</a>`,
  )
  .join("");
$("#contents").onclick = () => $("#menu").showModal();
$("#notes").onclick = () => {
  const s = sections[pendingTarget ?? active];
  $("#speaker-title").textContent = s.dataset.name!;
  $("#speaker-content").innerHTML =
    s.querySelector<HTMLTemplateElement>("template.speaker")!.innerHTML +
    (s.querySelector(".sources")?.outerHTML || "");
  renderMath($("#speaker-content"));
  $("#speaker-dialog").showModal();
};
$$("[data-close]").forEach(
  (b) => (b.onclick = () => b.closest("dialog")!.close()),
);
$$<HTMLDialogElement>("dialog").forEach((d) =>
  d.addEventListener("click", (e) => {
    if (e.target === d) {
      const r = d.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        d.close();
    }
  }),
);
$$('a[href^="#"]').forEach(
  (a) =>
    (a.onclick = (e) => {
      const index = sections.findIndex(
        (s) => "#" + s.id === a.getAttribute("href"),
      );
      if (index < 0) return;
      e.preventDefault();
      a.closest("dialog")?.close();
      go(index);
    }),
);
addEventListener("keydown", (e) => {
  if (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    (e.target instanceof Element &&
      e.target.closest('input,select,textarea,button,a,[role="button"]')) ||
    document.querySelector("dialog[open]")
  )
    return;
  if (["ArrowRight", "PageDown", "ArrowLeft", "PageUp"].includes(e.key)) {
    e.preventDefault();
    go(
      (pendingTarget ?? active) +
        (["ArrowRight", "PageDown"].includes(e.key) ? 1 : -1),
    );
  }
  if (e.key.toLowerCase() === "n") $("#notes").click();
});
renderMath(document);
initExplainers();
updatePosition();

const events = [
  {
    year: 1956,
    y: 70,
    name: "Dartmouth",
    lane: "Research",
    text: "The 1955 proposal names artificial intelligence. The summer research project takes place in 1956.",
    url: "https://www-formal.stanford.edu/jmc/history/dartmouth/dartmouth.html",
  },
  {
    year: 1958,
    y: 112,
    name: "Perceptron",
    lane: "Research",
    text: "Rosenblatt describes learning a pattern classifier from examples. A real achievement; the practical scalability of the approach remains an open question.",
    url: "https://doi.org/10.1037/h0042519",
  },
  {
    year: 1966,
    y: 295,
    name: "ELIZA",
    lane: "Systems",
    text: "Weizenbaum’s keyword and transformation rules produce conversational replies. The apparent sophistication of a demonstration can exceed the machinery behind it.",
    url: "https://doi.org/10.1145/365153.365168",
  },
  {
    year: 1973,
    y: 70,
    name: "Lighthill report",
    lane: "Research",
    text: "The British review criticizes AI’s practical reach and combinatorial explosion. Funding setbacks differed by country and field; this is one important episode.",
    url: "https://www-formal.stanford.edu/jmc/reviews/lighthill/lighthill.html",
  },
  {
    year: 1982,
    y: 112,
    name: "R1 / expert systems",
    lane: "Research",
    text: "McDermott reports on R1, a rule-based system for configuring computers. Expert systems were deployed successfully, but acquiring and maintaining expert knowledge was costly.",
    url: "https://doi.org/10.1016/0004-3702(82)90021-2",
  },
  {
    year: 1986,
    y: 182,
    name: "Backpropagation",
    label: "Backprop",
    lane: "Theory",
    text: "Rumelhart, Hinton and Williams’s influential paper shows how backpropagation learns internal representations. The method has earlier antecedents.",
    url: "https://www.cs.toronto.edu/~hinton/backprop.html",
  },
  {
    year: 1989,
    y: 224,
    name: "Universal approximation",
    label: "Cybenko",
    lane: "Theory",
    text: "A single hidden layer with continuous sigmoidal activation can approximate continuous functions on a compact domain. This establishes representational capacity, not efficient training.",
    url: "https://doi.org/10.1007/BF02551274",
  },
  {
    year: 1995,
    y: 182,
    name: "Recurrent computation",
    label: "Siegelmann–Sontag",
    lane: "Theory",
    text: "The journal treatment establishes Turing-machine simulation by finite recurrent networks under idealized precision assumptions. Earlier versions appeared in 1991–1992.",
    url: "https://binds.cs.umass.edu/papers/1995_Siegelmann_JComSysSci.pdf",
  },
  {
    year: 1995,
    y: 224,
    name: "Statistical learning theory",
    label: "Vapnik",
    lane: "Theory",
    text: "Vapnik’s The Nature of Statistical Learning Theory consolidates results on learning and generalization, alongside the rise of support-vector methods.",
    url: "https://doi.org/10.1007/978-1-4757-2440-0",
  },
  {
    year: 1997,
    y: 295,
    name: "Deep Blue",
    lane: "Systems",
    text: "IBM’s system wins its rematch with Kasparov. Search, evaluation, chess expertise and specialized hardware deliver a major domain-specific result.",
    url: "https://research.ibm.com/publications/deep-blue",
  },
  {
    year: 2012,
    y: 295,
    name: "AlexNet",
    lane: "Systems",
    text: "A deep convolutional network wins the ImageNet competition. The paper reports about 60 million parameters, trained using two GPUs.",
    url: "https://proceedings.neurips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html",
  },
  {
    year: 2017,
    y: 70,
    name: "Transformer",
    lane: "Research",
    text: "Attention Is All You Need introduces the transformer, removing recurrence from this sequence-transduction architecture and enabling more parallel training.",
    url: "https://arxiv.org/abs/1706.03762",
  },
  {
    year: 2020,
    y: 335,
    name: "GPT-3",
    lane: "Systems",
    text: "A 175-billion-parameter language model demonstrates strong few-shot performance. Its size is about 117 times the largest GPT-2 and about ten times the previous non-sparse language-model record.",
    url: "https://arxiv.org/abs/2005.14165",
  },
];
function drawTimeline(selected = 1) {
  const x = (y: number) => 125 + ((y - 1950) / 70) * 920;
  let body = "";
  for (let y = 1950; y <= 2020; y += 10)
    body += `<line x1="${x(y)}" y1="35" x2="${x(y)}" y2="348" stroke="#ccd5cb"/><text class="axis" x="${x(y)}" y="20" text-anchor="middle">${y}</text>`;
  [
    ["RESEARCH", 90],
    ["THEORY", 205],
    ["SYSTEMS", 315],
  ].forEach(
    ([s, y]) => (body += `<text class="lane" x="0" y="${y}">${s}</text>`),
  );
  events.forEach((e, i) => {
    const anchor = e.year > 2010 ? "end" : "start",
      offset = e.year > 2010 ? -10 : 10;
    body += `<g class="event" tabindex="0" role="button" data-event="${i}" aria-label="${e.year}: ${e.name}" aria-pressed="${i === selected}"><title>${e.year} · ${e.name}</title><circle cx="${x(e.year)}" cy="${e.y}" r="${i === selected ? 6 : 4}" fill="${i === selected ? "#ae6333" : "#08776b"}"/><text x="${x(e.year) + offset}" y="${e.y + 4}" text-anchor="${anchor}" style="${i === selected ? "font-weight:650" : ""}">${e.label || e.name}</text></g>`;
  });
  $("#timeline").innerHTML = svg(
    body,
    "0 0 1100 360",
    "AI milestones on a proportional timeline, 1950 to 2020",
  )
    .replace("<svg ", '<svg class="timeline-svg" ')
    .replace('role="img"', 'role="group"');
  const e = events[selected];
  $("#eliza-demo").hidden = e.name !== "ELIZA";
  $("#event-detail").innerHTML =
    `<div><span class="date">${e.year} / ${e.lane}</span><h3>${e.name}</h3></div><p>${e.text}</p><a href="${e.url}" target="_blank" rel="noopener">Read source ↗</a>`;
  $$("[data-event]").forEach((el) => {
    const choose = () => {
      const i = Number(el.dataset.event);
      drawTimeline(i);
      $(`[data-event="${i}"]`).focus({ preventScroll: true });
    };
    el.onclick = choose;
    el.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        choose();
      }
    };
  });
}
drawTimeline();

let chartRange = "all";
const short = (v: number) =>
  v >= 1e12
    ? (v / 1e12).toLocaleString("en", { maximumFractionDigits: 2 }) + "T"
    : v >= 1e9
      ? (v / 1e9).toLocaleString("en", { maximumFractionDigits: 2 }) + "B"
      : v >= 1e6
        ? (v / 1e6).toLocaleString("en", { maximumFractionDigits: 2 }) + "M"
        : v >= 1e3
          ? (v / 1e3).toLocaleString("en", { maximumFractionDigits: 2 }) + "K"
          : v.toLocaleString("en", { maximumFractionDigits: 0 });
function pointInfo(type: "model" | "chip", index: number) {
  const p =
    type === "model"
      ? { ...models[index], transistors: 0 }
      : { ...chips[index], date: "", parameters: 0, confidence: "" };
  $("#point-detail").innerHTML =
    `<strong>${escapeHTML(p.name)}</strong><span>${p.date || p.year}</span><span>${(p.parameters || p.transistors).toLocaleString("en")} ${type === "model" ? "parameters" : "transistors"}</span>${type === "model" ? `<span>Epoch: ${escapeHTML(p.confidence)}</span>` : ""}<a href="${safeURL(p.url)}" target="_blank" rel="noopener">Source ↗</a>`;
}
function drawScale() {
  const zoom = chartRange === "jump",
    minX = zoom ? 2016 : 1950,
    maxX = zoom ? 2021.4 : 2027,
    minLog = zoom ? 6 : 1,
    maxLog = 13;
  const x = (v: number) => 65 + ((v - minX) / (maxX - minX)) * 990,
    y = (v: number) =>
      315 - ((Math.log10(v) - minLog) / (maxLog - minLog)) * 280;
  let b =
    '<defs><clipPath id="plot-clip"><rect x="65" y="30" width="990" height="286"/></clipPath></defs>';
  for (let e = minLog; e <= maxLog; e += zoom ? 1 : 2) {
    const yy = y(10 ** e);
    b += `<line x1="65" x2="1055" y1="${yy}" y2="${yy}" stroke="#d4dbd0"/><text x="52" y="${yy + 4}" text-anchor="end">${short(10 ** e)}</text>`;
  }
  for (let yr = minX; yr <= maxX; yr += zoom ? 1 : 10) {
    b += `<line x1="${x(yr)}" x2="${x(yr)}" y1="30" y2="315" stroke="#e1e5db"/><text x="${x(yr)}" y="343" text-anchor="middle">${yr}</text>`;
  }
  b +=
    '<text x="65" y="15">Count · logarithmic scale</text><g clip-path="url(#plot-clip)">';
  const start = Math.max(1971, minX),
    end = Math.min(2026.9, maxX);
  b += `<path d="M${x(start)} ${y(2300 * 2 ** ((start - 1971) / 2))} L${x(end)} ${y(2300 * 2 ** ((end - 1971) / 2))}" fill="none" stroke="#7a8576" stroke-width="1.6" stroke-dasharray="6 5"/>`;
  let count = 0;
  models.forEach((p, i) => {
    if (
      p.year < minX ||
      p.year > maxX ||
      ($("#language-only").checked && !p.domain.includes("Language")) ||
      Math.log10(p.parameters) < minLog
    )
      return;
    count++;
    const color = p.domain.includes("Language") ? "#ae6333" : "#08776b";
    const hollow = ["Speculative", "Not graded", "Unknown"].includes(
      p.confidence,
    );
    b += `<circle class="point" data-model="${i}" cx="${x(p.year).toFixed(2)}" cy="${y(p.parameters).toFixed(2)}" r="${zoom ? 3.7 : 3}" fill="${hollow ? "#f3f3ec" : color}" fill-opacity="${hollow ? 1 : 0.65}" stroke="${color}" stroke-width=".6"><title>${escapeHTML(p.name)} · ${p.date} · ${short(p.parameters)} parameters · ${escapeHTML(p.confidence)}</title></circle>`;
  });
  chips.forEach((p, i) => {
    if (p.year < minX || p.year > maxX) return;
    b += `<rect class="point" data-chip="${i}" x="${x(p.year) - 3.5}" y="${y(p.transistors) - 3.5}" width="7" height="7" fill="#657c99"><title>${escapeHTML(p.name)} · ${p.year} · ${short(p.transistors)} transistors</title></rect>`;
  });
  const g2 = models.find((p) => p.name === "GPT-2 (1.5B)"),
    g3 = models.find((p) => p.name === "GPT-3 175B (davinci)");
  if (g2 && g3)
    b += `<path d="M${x(g2.year)} ${y(g2.parameters)} L${x(g3.year)} ${y(g3.parameters)}" stroke="#ae6333" stroke-width="2.5" fill="none"/><circle class="point" data-model="${models.indexOf(g2)}" cx="${x(g2.year)}" cy="${y(g2.parameters)}" r="5" fill="#ae6333"/><circle class="point" data-model="${models.indexOf(g3)}" cx="${x(g3.year)}" cy="${y(g3.parameters)}" r="5" fill="#ae6333"/>`;
  b += "</g>";
  if (g2 && g3) {
    b += `<text class="annotation" x="${x(g2.year) - 10}" y="${y(g2.parameters) + 20}" text-anchor="end">GPT-2 · 1.5B</text><text class="annotation" x="${x(g3.year) - 10}" y="${y(g3.parameters) - 12}" text-anchor="end">GPT-3 · ≈175B</text>`;
    if (zoom)
      b += `<text class="annotation" x="${x(g3.year) + 20}" y="${(y(g2.parameters) + y(g3.parameters)) / 2}">≈117×</text>`;
  }
  if (!zoom) {
    for (const name of ["SNARC", "Perceptron Mark I"]) {
      const p = models.find((m) => m.name === name);
      if (p && !$("#language-only").checked)
        b += `<text class="annotation" x="${x(p.year) + 8}" y="${y(p.parameters) - (name === "AlexNet" ? 10 : 9)}">${name === "Perceptron Mark I" ? "Perceptron" : name}</text>`;
    }
    b += `<text class="annotation" x="${x(1971) + 8}" y="${y(2300) + 18}">4004</text>`;
  }
  $("#scale-chart").innerHTML = svg(
    b,
    "0 0 1100 355",
    "Model parameters and chip transistors over time, logarithmic count axis",
  ).replace("<svg ", '<svg class="scale-svg" ');
  $("#chart-caption").textContent =
    `${count} model observations shown. Reported and estimated total parameters; hollow points have speculative or ungraded record confidence. Chip observations begin in 1971. Dashed line: two-year doubling anchored to the 4004, not a fitted trend. Only GPT-2 → GPT-3 is connected. Counts measure different things; neither is training compute.`;
  $$("[data-model]").forEach(
    (e) => (e.onclick = () => pointInfo("model", Number(e.dataset.model))),
  );
  $$("[data-chip]").forEach(
    (e) => (e.onclick = () => pointInfo("chip", Number(e.dataset.chip))),
  );
}
$$("[data-range]").forEach(
  (b) =>
    (b.onclick = () => {
      chartRange = b.dataset.range!;
      $$("[data-range]").forEach((x) => {
        x.classList.toggle("active", x === b);
        x.setAttribute("aria-pressed", String(x === b));
      });
      drawScale();
    }),
);
$("#language-only").onchange = drawScale;
function dataTable() {
  const term = $("#data-search").value.toLowerCase();
  const rows = [
    ...models.map((m, i) => ({
      ...m,
      type: "Model",
      count: m.parameters,
      index: i,
    })),
    ...chips.map((m, i) => ({
      ...m,
      type: "Chip",
      count: m.transistors,
      date: String(m.year),
      confidence: "Manufacturer",
      index: i,
    })),
  ]
    .filter((x) => x.name.toLowerCase().includes(term))
    .sort((a, b) => a.date.localeCompare(b.date));
  $("#data-table").innerHTML =
    `<p class="data-count">${rows.length} matching observations</p><table><thead><tr><th scope="col">Name / source</th><th scope="col">Date</th><th scope="col">Count</th><th scope="col">Quantity</th><th scope="col">Confidence</th></tr></thead><tbody>${rows.map((p) => `<tr><td><a href="${safeURL(p.url)}" target="_blank" rel="noopener">${escapeHTML(p.name)}</a></td><td>${p.date}</td><td>${p.count.toLocaleString("en")}</td><td>${p.type === "Model" ? "Parameters" : "Transistors"}</td><td>${escapeHTML(p.confidence)}</td></tr>`).join("")}</tbody></table>`;
}
$("#open-data").onclick = () => {
  dataTable();
  $("#data-dialog").showModal();
};
$("#data-search").oninput = dataTable;
drawScale();

// A constructive sigmoid approximation. The bound is uniform, not inferred from samples.
const approxTarget = (x: number) =>
  0.51 +
  0.28 * Math.sin(2 * Math.PI * x - 0.3) +
  0.12 * Math.cos(5 * Math.PI * x + 0.5);
const logistic = (z: number) => 1 / (1 + Math.exp(-z));
function approximation(n: number, sharpness: number) {
  const L = 1.16 * Math.PI,
    k = n * sharpness;
  const units = Array.from({ length: n }, (_, i) => ({
    t: (i + 0.5) / n,
    c: approxTarget((i + 1) / n) - approxTarget(i / n),
  }));
  const fit = (x: number) =>
    approxTarget(0) +
    units.reduce((sum, u) => sum + u.c * logistic(k * (x - u.t)), 0);
  return {
    n,
    k,
    units,
    fit,
    bound: L / (2 * n) + (2 * L * Math.log(2)) / k,
  };
}
let approxStep = "band";
function drawLogistic() {
  const a = Number($("#sigmoid-a").value),
    b = Number($("#sigmoid-b").value);
  const X = (x: number) => 48 + (484 * (x + 4)) / 8;
  const Y = (y: number) => 190 - 150 * y;
  const curve = (f: (x: number) => number) =>
    Array.from({ length: 601 }, (_, i) => {
      const x = -4 + (8 * i) / 600;
      return `${i ? "L" : "M"}${X(x)} ${Y(f(x))}`;
    }).join(" ");
  let body = "";
  for (const x of [-4, -2, 0, 2, 4])
    body += `<path d="M${X(x)} 25V190" stroke="#dce2e8"/><text x="${X(x)}" y="215" text-anchor="middle">${x}</text>`;
  for (const y of [0, 0.5, 1])
    body += `<path d="M48 ${Y(y)}H532" stroke="#dce2e8"/><text x="37" y="${Y(y) + 4}" text-anchor="end">${y}</text>`;
  body += `<path d="${curve(logistic)}" fill="none" stroke="#8795a2" stroke-width="2" stroke-dasharray="5 4"/><path id="logistic-curve" d="${curve((x) => logistic(a * x + b))}" fill="none" stroke="#08776b" stroke-width="3"/>`;
  if (a !== 0 && Math.abs(-b / a) <= 4)
    body += `<circle cx="${X(-b / a)}" cy="${Y(0.5)}" r="4" fill="#ae6333"/>`;
  $("#logistic-chart").innerHTML = svg(
    body,
    "0 0 570 230",
    "Logistic sigmoid with adjustable scale and bias on x from minus four to four",
  );
  $("#sigmoid-a-value").textContent = a.toFixed(1);
  $("#sigmoid-b-value").textContent = b.toFixed(1);
  $("#logistic-caption").textContent =
    a === 0
      ? `With a = 0, the curve is constant: σ(b) = ${logistic(b).toFixed(3)}.`
      : `Dashed: σ(x). Green: σ(ax + b). Midpoint x = −b/a = ${(-b / a).toFixed(2)}${Math.abs(-b / a) > 4 ? " (outside the plot)" : ""}.`;
}
function drawApprox() {
  const epsilon = Number($("#epsilon").value),
    sharpness = Number($("#sigmoid-sharpness").value),
    a = approximation(Number($("#sigmoid-count").value), sharpness),
    showSteps = approxStep === "fit",
    showFit = approxStep === "fit",
    X = (v: number) => 48 + 484 * v,
    Y = (v: number) => 279 - 212 * v;
  const path = (f: (x: number) => number, start = 0, end = 1, n = 1200) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const x = start + ((end - start) * i) / n;
      return `${i ? "L" : "M"}${X(x).toFixed(2)} ${Y(f(x)).toFixed(2)}`;
    }).join(" ");
  let b =
    '<defs><clipPath id="approx-clip"><rect x="48" y="15" width="484" height="300"/></clipPath></defs>';
  for (let i = 0; i <= 4; i++) {
    const v = i / 4;
    b += `<line x1="48" x2="532" y1="${Y(v)}" y2="${Y(v)}" stroke="#dce2e8"/><text x="37" y="${Y(v) + 4}" text-anchor="end">${v.toFixed(2)}</text><line x1="${X(v)}" x2="${X(v)}" y1="35" y2="279" stroke="#e8edf1"/><text x="${X(v)}" y="325" text-anchor="middle">${v}</text>`;
  }
  const top = Array.from(
    { length: 601 },
    (_, i) => `${X(i / 600)},${Y(approxTarget(i / 600) + epsilon)}`,
  ).join(" ");
  const bottom = Array.from(
    { length: 601 },
    (_, i) => `${X(1 - i / 600)},${Y(approxTarget(1 - i / 600) - epsilon)}`,
  ).join(" ");
  b += `<g clip-path="url(#approx-clip)"><polygon id="approx-band" points="${top} ${bottom}" fill="#08776b" fill-opacity=".12"/><path d="${path((x) => approxTarget(x) + epsilon)}" fill="none" stroke="#08776b" stroke-opacity=".3"/><path d="${path((x) => approxTarget(x) - epsilon)}" fill="none" stroke="#08776b" stroke-opacity=".3"/><path d="${path(approxTarget)}" fill="none" stroke="#556574" stroke-width="2"/>`;
  if (showSteps) {
    let stairs = `M${X(0)} ${Y(approxTarget(0))}`;
    a.units.forEach((u, i) => {
      stairs += `H${X(u.t)}V${Y(approxTarget((i + 1) / a.n))}`;
      // Each local sigmoid is vertically offset to its corresponding stair height.
      b += `<path class="sigmoid-piece" d="${path((x) => approxTarget(i / a.n) + u.c * logistic(a.k * (x - u.t)), i / a.n, (i + 1) / a.n, 100)}" fill="none" stroke="#ae6333" stroke-width="4" stroke-opacity=".7"/>`;
    });
    stairs += `H${X(1)}`;
    b += `<path id="approx-staircase" d="${stairs}" fill="none" stroke="#ae6333" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  }
  if (showFit)
    b += `<path id="sigmoid-sum" d="${path(a.fit)}" fill="none" stroke="#08776b" stroke-width="2.5"/>`;
  b += '</g><text x="547" y="325">x</text>';
  $("#approx-chart").innerHTML = svg(
    b,
    "0 0 570 345",
    showSteps
      ? "Target with a uniform epsilon band, a staircase, local sigmoid steps and their sum"
      : showFit
        ? "Target with a uniform epsilon band and a sum of sigmoid units"
        : "Continuous target with a uniform epsilon band",
  );
  $("#sigmoid-controls").hidden = !showFit;
  $("#logistic-demo").hidden = approxStep !== "sigmoid";
  $("#approx-chart").hidden = approxStep === "sigmoid";
  $("#epsilon-control").hidden = approxStep === "sigmoid";
  $("#approx-error").hidden = approxStep === "sigmoid";
  $("#sigmoid-count-control").hidden = !showFit;
  $("#sigmoid-count-value").textContent = String(a.n);
  $("#sigmoid-sharpness-value").textContent = String(sharpness);
  $("#construction-details").hidden = approxStep !== "fit";
  $("#epsilon-value").textContent = epsilon.toFixed(2);
  const err = Math.max(
    ...Array.from({ length: 2001 }, (_, i) =>
      Math.abs(approxTarget(i / 2000) - a.fit(i / 2000)),
    ),
  );
  $("#approx-error").textContent = showFit
    ? `${a.n} weighted sigmoid${a.n === 1 ? "" : "s"} plus a constant offset. Green: sum. Gray: target. ${showSteps ? "Orange: local sigmoid steps and dashed staircase. " : ""}Sampled maximum error: ${err.toFixed(4)} ${err < epsilon ? "<" : "≥"} ε = ${epsilon.toFixed(2)}. ${err < epsilon ? "Inside the band at all 2,001 sampled points." : "The curve leaves the band; try more steps or a wider tolerance."} ${approxStep === "fit" ? `Guaranteed uniform error ≤ ${a.bound.toFixed(4)}. Weights are constructed from the target.` : ""}`
    : `Gray: target f(x). Shaded band: f(x) ± ε, with the same vertical tolerance ε = ${epsilon.toFixed(2)} everywhere. Narrow the band to ask for a more accurate approximation.`;
  $$("[data-step]").forEach(
    (el) => (el.hidden = el.dataset.step !== approxStep),
  );
  $$("[data-approx]").forEach((el) => {
    el.classList.toggle("active", el.dataset.approx === approxStep);
    el.setAttribute("aria-pressed", String(el.dataset.approx === approxStep));
  });
}
$$("[data-approx]").forEach(
  (b) =>
    (b.onclick = () => {
      approxStep = b.dataset.approx!;
      drawApprox();
    }),
);
$("#epsilon").oninput = drawApprox;
$("#sigmoid-count").oninput = drawApprox;
$("#sigmoid-sharpness").oninput = drawApprox;
$("#sigmoid-a").oninput = drawLogistic;
$("#sigmoid-b").oninput = drawLogistic;
$("#logistic-reset").onclick = () => {
  $("#sigmoid-a").value = "1";
  $("#sigmoid-b").value = "0";
  drawLogistic();
};
$("#sigmoid-reset").onclick = () => {
  $("#sigmoid-sharpness").value = "12";
  $("#sigmoid-count").value = "8";
  drawApprox();
};
drawLogistic();
drawApprox();

let left = [1, 0],
  right = [1, 1, 0];
const stackVal = (bits: number[]) =>
  bits.reduce((v, b, i) => v + (2 * b + 1) / 4 ** (i + 1), 0);
const tapeHistory: { x: number; y: number }[] = [];
const tapeHistoryLimit = 30;
function recordTapePosition() {
  tapeHistory.push({ x: stackVal(left), y: stackVal(right) });
  if (tapeHistory.length > tapeHistoryLimit) tapeHistory.shift();
}
function drawTapePlot() {
  const X = (x: number) => 42 + 240 * x;
  const Y = (y: number) => 264 - 240 * y;
  let body = "";
  for (let i = 0; i <= 4; i++) {
    const value = i / 4;
    body += `<path d="M${X(value)} 24V264 M42 ${Y(value)}H282" stroke="#d5dfe5" fill="none"/><text x="${X(value)}" y="282" text-anchor="middle">${value}</text><text x="34" y="${Y(value) + 3}" text-anchor="end">${value}</text>`;
  }
  body +=
    '<text x="162" y="305" text-anchor="middle">x · left stack</text><text x="42" y="13">y · at / right of head</text>';
  tapeHistory.forEach((point, index) => {
    const opacity = (
      0.12 +
      (0.73 * index) / Math.max(1, tapeHistory.length - 1)
    ).toFixed(3);
    const previous = tapeHistory[index - 1];
    if (previous)
      body += `<path class="tape-trail-segment" d="M${X(previous.x)} ${Y(previous.y)}L${X(point.x)} ${Y(point.y)}" stroke="#08776b" stroke-width="1.5" opacity="${opacity}" fill="none"/>`;
    body += `<circle class="tape-trail-point" data-x="${point.x}" data-y="${point.y}" cx="${X(point.x)}" cy="${Y(point.y)}" r="3" fill="#08776b" opacity="${opacity}"><title>Position ${index + 1}: (${point.x}, ${point.y})</title></circle>`;
  });
  const current = tapeHistory[tapeHistory.length - 1];
  body += `<circle id="tape-current-point" data-x="${current.x}" data-y="${current.y}" cx="${X(current.x)}" cy="${Y(current.y)}" r="5" fill="#ae6333" stroke="#fff" stroke-width="1.5"/>`;
  $("#tape-plot").innerHTML = svg(
    body,
    "0 0 310 318",
    `Encoded tape position: x ${current.x}, y ${current.y}. Last ${tapeHistory.length} positions; older positions fade.`,
  );
  $("#tape-coordinates").textContent =
    `x = ${current.x.toFixed(6)}, y = ${current.y.toFixed(6)}`;
  $("#tape-trail-count").textContent =
    `${tapeHistory.length} / ${tapeHistoryLimit} positions`;
}
function drawTape() {
  const box = (bits: number[], label: string) =>
    `<div><span class="micro">${label}</span><div class="bits">${bits.length ? bits.map((b) => `<b>${b}</b>`).join("") : "<small>empty</small>"}</div><div class="stack-coordinate">0.${bits.map((b) => 2 * b + 1).join("") || "0"}₄<br>q = ${stackVal(bits).toFixed(6)}</div></div>`;
  $("#tape").innerHTML =
    `<div class="tape-stacks">${box(left, "Left of head")}${box(right, "At / right of head")}</div>`;
  drawTapePlot();
  $$<HTMLButtonElement>("[data-tape]").forEach(
    (b) =>
      (b.disabled =
        (b.dataset.tape === "left" && right.length >= 12) ||
        (b.dataset.tape === "right" && left.length >= 12)),
  );
}
$$<HTMLButtonElement>("[data-tape]").forEach(
  (b) =>
    (b.onclick = () => {
      const a = b.dataset.tape;
      if (a === "left" && right.length < 12) right.unshift(left.shift() || 0);
      if (a === "right" && left.length < 12) left.unshift(right.shift() || 0);
      if (a === "write") right[0] = right[0] ? 0 : 1;
      if (a === "reset") {
        left = [1, 0];
        right = [1, 1, 0];
        tapeHistory.length = 0;
      }
      recordTapePosition();
      drawTape();
    }),
);
recordTapePosition();
drawTape();
const tokenNames = ["return", "if", "raise", "pass"];
let probs: number[] = [];
function drawSoftmax() {
  const t = Number($("#temperature").value),
    weights = [3, 1.9, 1.1, 0].map((z) => Math.exp((z - 3) / t)),
    sum = weights.reduce((a, b) => a + b, 0);
  probs = weights.map((w) => w / sum);
  $("#temperature-value").textContent = t.toFixed(1);
  $("#probabilities").innerHTML = probs
    .map(
      (p, i) =>
        `<div class="prob-row"><span>${tokenNames[i]}</span><i><b style="width:${p * 100}%"></b></i><span>${(p * 100).toFixed(1)}%</span></div>`,
    )
    .join("");
}
$("#temperature").oninput = () => {
  drawSoftmax();
  $("#sampled").textContent = "▌";
};
$("#sample").onclick = () => {
  let r = Math.random(),
    i = 0;
  for (; i < probs.length - 1; i++) {
    r -= probs[i];
    if (r < 0) break;
  }
  $("#sampled").textContent = tokenNames[i];
};
drawSoftmax();
$("#agent-diagram").innerHTML = svg(
  `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#08776b"/></marker></defs><g fill="none" stroke="#08776b" stroke-width="1.5" marker-end="url(#arrow)"><path d="M180 40V78"/><path d="M260 110H350"/><path d="M415 140V200H180V142"/><path d="M100 110H55V270H98"/></g><g fill="#e8ede4" stroke="#92aa9b"><rect x="75" y="0" width="210" height="40"/><rect x="100" y="80" width="160" height="60"/><rect x="350" y="80" width="140" height="60"/><rect x="100" y="250" width="160" height="40"/></g><g fill="#143334" text-anchor="middle" font-family="Consolas,monospace" font-size="13"><text x="180" y="25">Instructions + task</text><text x="180" y="115">Model</text><text x="420" y="115">Execute tools</text><text x="180" y="275">Final answer</text></g><g fill="#566865" font-family="Segoe UI,Arial" font-size="11"><text x="282" y="96">tool call</text><text x="240" y="190">result + context</text><text x="15" y="230">done</text></g>`,
  "0 0 500 300",
  "Agent loop: instructions and task enter model, model requests tools, results return to model, or model returns a final answer",
);
