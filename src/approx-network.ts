// Prepared least-squares fit on 2,001 evenly spaced samples of the displayed target.
// Hidden scales are 18, centers are (j + 0.5) / 10; output weights include a bias.
const fittedOutputs = [
  -0.0226899281, -0.1118587595, 0.6385845874, 0.0529528077, -0.6849487857,
  -0.3333498313, 0.2732020332, 0.2082022157, -0.6715823052, 0.505169872,
];
type Unit = { a: number; b: number; c: number };
type Network = { bias: number; units: Unit[] };
// const initial = (): Network => ({
//   bias: 0.35,
//   units: Array.from({ length: 10 }, (_, j) => ({
//     a: 5 + j * 0.4,
//     b: (-(5 + j * 0.4) * (j + 1)) / 12,
//     c: 0.12 * Math.sin(j * 2 + 1),
//   })),
// });
function randomNetwork(): Network {
  const units = Array.from({ length: 10 }, () => ({
    a: 4 + Math.random() * 10,
    b: -18 + Math.random() * 30,
    c: 5 + Math.random() * 10,
  }));
  const total = units.reduce((sum, unit) => sum + Math.abs(unit.c), 0) || 1;
  units.forEach((unit) => (unit.c *= .5 / total));
  return { bias: 0.4 + Math.random() * 0.2, units };
}
const fitted: Network = {
  bias: 0.5527463642,
  units: fittedOutputs.map((c, j) => ({ a: 18, b: (-18 * (j + 0.5)) / 10, c })),
};
let network = randomNetwork();
let frame = 0;
let state = "Ready";
let selected = 3;
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id)! as T;
export function networkValue(x: number) {
  return (
    network.bias +
    network.units.reduce(
      (sum, u) => sum + u.c / (1 + Math.exp(-(u.a * x + u.b))),
      0,
    )
  );
}
export function stopNetworkFit() {
  if (frame) {
    cancelAnimationFrame(frame);
    frame = 0;
    state = "Paused";
  }
}
export function drawNetwork() {
  const color = (v: number) => (v < 0 ? "#ae6333" : "#08776b");
  let edges = "",
    nodes = "",
    labels = "";
  network.units.forEach((u, j) => {
    const y = 27 + j * 29;
    // A bounded, fixed bias scale keeps nodes in their lanes during interpolation.
    // Negative bias moves a rising sigmoid to the right (for fixed positive a).
    const x = 285 - 75 * Math.tanh(u.b / 8);
    const active = j === selected;
    const edge = (weight: number, d: string, kind: string, scale: number) =>
      `<path class="network-edge" data-weight="${weight}" data-kind="${kind}" d="${d}" fill="none" stroke="${color(weight)}" stroke-width="${0.6 + Math.abs(weight) * scale}" opacity="${active ? 1 : 0.55}" marker-end="url(#network-arrow-${weight < 0 ? "negative" : "positive"})"/>`;
    // Horizontal runs leave room for readable labels in each neuron's own lane.
    edges += edge(u.a, `M57 158L${x - 96} ${y}H${x - 15}`, "input", 0.15);
    edges += edge(u.c, `M${x + 13} ${y}H${x + 90}L514 158`, "output", 4);
    labels += `<text class="network-edge-label" x="${x - 55}" y="${y - 4}" text-anchor="middle" fill="${color(u.a)}">${u.a.toFixed(2)}</text><text class="network-edge-label" x="${x + 55}" y="${y - 4}" text-anchor="middle" fill="${color(u.c)}">${u.c.toFixed(2)}</text>`;
    nodes += `<g class="network-unit" data-unit="${j}" data-bias="${u.b}"><title>Neuron ${j + 1}: a=${u.a.toFixed(3)}, b=${u.b.toFixed(3)}, c=${u.c.toFixed(3)}</title><circle cx="${x}" cy="${y}" r="12" fill="${active ? "#08776b" : "#f4f7f9"}" stroke="#08776b"/><text x="${x}" y="${y + 4}" text-anchor="middle" fill="${active ? "white" : "#202c38"}">${j + 1}</text></g>`;
  });
  el("network-diagram").innerHTML =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 570 340" role="img" aria-label="Ten sigmoid neurons with labeled directed weights. Horizontal positions encode bias. Selected neuron ${selected + 1}."><defs><marker id="network-arrow-positive" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#08776b"/></marker><marker id="network-arrow-negative" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#ae6333"/></marker></defs>${edges}${labels}${nodes}<circle cx="40" cy="158" r="17" fill="#f4f7f9" stroke="#202c38"/><text x="40" y="163" text-anchor="middle">x</text><circle cx="534" cy="158" r="18" fill="#f4f7f9" stroke="#202c38"/><text x="534" y="163" text-anchor="middle">Σ</text><text x="140" y="330" text-anchor="middle">input weights a</text><text x="430" y="330" text-anchor="middle">output weights c</text></svg>`;
  const u = network.units[selected];
  for (const key of ["a", "b", "c"] as const)
    el(`network-${key}`).textContent = u[key].toFixed(3);
  el("network-bias").textContent = network.bias.toFixed(3);
  el("network-status").textContent = state;
  el("network-demo").dataset.state = state;
  el<HTMLButtonElement>("network-fit").disabled =
    state === "Fitting" || state === "Fitted";
  el("network-fit").textContent = state === "Fitting" ? "Fitting…" : "Fit";
  el("network-diagram")
    .querySelectorAll<SVGElement>("[data-unit]")
    .forEach(
      (node) =>
        (node.onclick = () => {
          selected = Number(node.dataset.unit);
          el<HTMLSelectElement>("network-unit").value = String(selected);
          drawNetwork();
        }),
    );
}
export function initNetwork(onChange: () => void) {
  el<HTMLSelectElement>("network-unit").onchange = () => {
    selected = Number(el<HTMLSelectElement>("network-unit").value);
    drawNetwork();
  };
  el("network-reset").onclick = () => {
    stopNetworkFit();
    network = randomNetwork();
    state = "Ready";
    onChange();
  };
  el("network-randomize").onclick = () => {
    stopNetworkFit();
    network = randomNetwork();
    state = "Randomized";
    onChange();
  };
  el("network-fit").onclick = () => {
    if (frame || state === "Fitted") return;
    const from = structuredClone(network),
      start = performance.now();
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 2400;
    state = "Fitting";
    const tick = (now: number) => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = t * t * (3 - 2 * t);
      const mix = (a: number, b: number) => a + (b - a) * eased;
      network = {
        bias: mix(from.bias, fitted.bias),
        units: from.units.map((u, j) => ({
          a: mix(u.a, fitted.units[j].a),
          b: mix(u.b, fitted.units[j].b),
          c: mix(u.c, fitted.units[j].c),
        })),
      };
      if (t === 1) {
        frame = 0;
        state = "Fitted";
      } else frame = requestAnimationFrame(tick);
      onChange();
    };
    tick(start);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopNetworkFit();
      onChange();
    }
  });
}
