export const defaultFunction =
  "x => 0.51 + 0.28 * Math.sin(2 * Math.PI * x - 0.3) + 0.12 * Math.cos(5 * Math.PI * x + 0.5)";
const sampleCount = 2400; // Divisible by 4, 8, 12, and 16.
let targetSamples = Array.from({ length: sampleCount + 1 }, (_, i) => {
  const x = i / sampleCount;
  return (
    0.51 +
    0.28 * Math.sin(2 * Math.PI * x - 0.3) +
    0.12 * Math.cos(5 * Math.PI * x + 0.5)
  );
});
export function approxTarget(x: number) {
  const position = Math.max(0, Math.min(sampleCount, x * sampleCount));
  const left = Math.floor(position),
    right = Math.min(sampleCount, left + 1);
  return (
    targetSamples[left] +
    (targetSamples[right] - targetSamples[left]) * (position - left)
  );
}
export function targetRange() {
  return [Math.min(...targetSamples), Math.max(...targetSamples)];
}

// Evaluate the entered function away from the UI thread, with a time limit.
function sampleFunction(source: string): Promise<number[]> {
  const url = URL.createObjectURL(
    new Blob(
      [
        `
    onmessage = ({ data: source }) => {
      try {
        const f = new Function('"use strict"; return (' + source + '\\n);')();
        if (typeof f !== 'function') throw new Error('Enter a function, for example x => Math.sin(x) + 2.');
        const samples = Array.from({ length: 2401 }, (_, i) => {
          const x = i / 2400, y = f(x);
          if (typeof y !== 'number' || !Number.isFinite(y) || Math.abs(y) > 1e12)
            throw new Error('Return a finite number between −1e12 and 1e12 at every sampled x. Invalid at x = ' + x.toFixed(4) + '.');
          return y;
        });
        postMessage({ samples });
      } catch (error) { postMessage({ error: error.message }); }
    };
  `,
      ],
      { type: "text/javascript" },
    ),
  );
  return new Promise((resolve, reject) => {
    const worker = new Worker(url);
    const finish = (error?: string, samples?: number[]) => {
      clearTimeout(timeout);
      worker.terminate();
      URL.revokeObjectURL(url);
      if (error) reject(new Error(error));
      else resolve(samples!);
    };
    const timeout = setTimeout(
      () => finish("Function took too long. Try a simpler function."),
      1500,
    );
    worker.onmessage = ({ data }) => finish(data.error, data.samples);
    worker.onerror = (event) => {
      event.preventDefault();
      finish("Could not evaluate this function. Check the JavaScript syntax.");
    };
    worker.postMessage(source);
  });
}

type Unit = { a: number; b: number; c: number };
type Network = { bias: number; units: Unit[] };
let neuronCount = 8;
function randomNetwork(): Network {
  const units = Array.from({ length: neuronCount }, () => ({
    a: 4 + Math.random() * 10,
    b: -18 + Math.random() * 30,
    c: 5 + Math.random() * 10,
  }));
  const total = units.reduce((sum, unit) => sum + Math.abs(unit.c), 0) || 1;
  units.forEach((unit) => (unit.c *= 0.5 / total));
  return { bias: approxTarget(0), units };
}
function endpointNetwork(): Network {
  const a = 12 * neuronCount;
  return {
    bias: approxTarget(0),
    units: Array.from({ length: neuronCount }, (_, j) => ({
      a,
      b: (-a * (j + 0.5)) / neuronCount,
      c: approxTarget((j + 1) / neuronCount) - approxTarget(j / neuronCount),
    })),
  };
}
let network = randomNetwork();
let revision = 0;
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
  revision++;
  if (state === "Sampling") state = "Ready";
  if (frame) {
    cancelAnimationFrame(frame);
    frame = 0;
    state = "Paused";
  }
}
export function drawNetwork() {
  const color = (v: number) => (v < 0 ? "#ae6333" : "#08776b");
  const middle = 27 + ((neuronCount - 1) * 29) / 2;
  const height = 70 + (neuronCount - 1) * 29;
  const outputScale =
    4 / Math.max(1, ...network.units.map((u) => Math.abs(u.c)));
  const label = (v: number) =>
    Math.abs(v) >= 1000 ? v.toExponential(1) : v.toFixed(2);
  let edges = "",
    nodes = "",
    labels = "";
  network.units.forEach((u, j) => {
    const y = 27 + j * 29;
    // A bounded bias mapping keeps nodes in their lanes during interpolation.
    // Negative bias moves a rising sigmoid to the right (for fixed positive a).
    const x = 285 - 75 * Math.tanh(u.b / Math.max(8, u.a / 2));
    const active = j === selected;
    const edge = (weight: number, d: string, kind: string, scale: number) =>
      `<path class="network-edge" data-weight="${weight}" data-kind="${kind}" d="${d}" fill="none" stroke="${color(weight)}" stroke-width="${0.6 + Math.abs(weight) * scale}" opacity="${active ? 1 : 0.55}" marker-end="url(#network-arrow-${weight < 0 ? "negative" : "positive"})"/>`;
    // Horizontal runs leave room for readable labels in each neuron's own lane.
    edges += edge(
      u.a,
      `M57 ${middle}L${x - 96} ${y}H${x - 15}`,
      "input",
      0.15 / Math.max(1, (12 * neuronCount) / 18),
    );
    edges += edge(
      u.c,
      `M${x + 13} ${y}H${x + 90}L514 ${middle}`,
      "output",
      outputScale,
    );
    labels += `<text class="network-edge-label" x="${x - 55}" y="${y - 4}" text-anchor="middle" fill="${color(u.a)}">${label(u.a)}</text><text class="network-edge-label" x="${x + 55}" y="${y - 4}" text-anchor="middle" fill="${color(u.c)}">${label(u.c)}</text>`;
    nodes += `<g class="network-unit" data-unit="${j}" data-bias="${u.b}"><title>Neuron ${j + 1}: a=${u.a.toFixed(3)}, b=${u.b.toFixed(3)}, c=${u.c.toFixed(3)}</title><circle cx="${x}" cy="${y}" r="12" fill="${active ? "#08776b" : "#f4f7f9"}" stroke="#08776b"/><text x="${x}" y="${y + 4}" text-anchor="middle" fill="${active ? "white" : "#202c38"}">${j + 1}</text></g>`;
  });
  el("network-diagram").innerHTML =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 570 ${height}" role="img" aria-label="${neuronCount} sigmoid neurons with labeled directed weights. Horizontal positions encode bias. Selected neuron ${selected + 1}."><defs><marker id="network-arrow-positive" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#08776b"/></marker><marker id="network-arrow-negative" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="#ae6333"/></marker></defs>${edges}${labels}${nodes}<circle cx="40" cy="${middle}" r="17" fill="#f4f7f9" stroke="#202c38"/><text x="40" y="${middle + 5}" text-anchor="middle">x</text><circle cx="534" cy="${middle}" r="18" fill="#f4f7f9" stroke="#202c38"/><text x="534" y="${middle + 5}" text-anchor="middle">Σ</text><text x="140" y="${height - 10}" text-anchor="middle">input weights a</text><text x="430" y="${height - 10}" text-anchor="middle">output weights c</text></svg>`;
  const u = network.units[selected];
  for (const key of ["a", "b", "c"] as const)
    el(`network-${key}`).textContent = u[key].toFixed(3);
  el("network-bias").textContent = network.bias.toFixed(3);
  el("network-status").textContent = state;
  el("network-demo").dataset.state = state;
  el<HTMLButtonElement>("network-fit").disabled =
    state === "Sampling" || state === "Fitting" || state === "Fitted";
  el("network-fit").textContent =
    state === "Sampling"
      ? "Sampling…"
      : state === "Fitting"
        ? "Fitting…"
        : "Fit";
  el("network-interval").textContent =
    `Neuron ${selected + 1}: interval [${(selected / neuronCount).toFixed(3)}, ${((selected + 1) / neuronCount).toFixed(3)}], step at x = ${((selected + 0.5) / neuronCount).toFixed(3)}.`;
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
  const updateOptions = () => {
    selected = Math.min(selected, neuronCount - 1);
    el("network-unit").replaceChildren(
      ...Array.from(
        { length: neuronCount },
        (_, j) => new Option(String(j + 1), String(j)),
      ),
    );
    el<HTMLSelectElement>("network-unit").value = String(selected);
  };
  const clearError = () => {
    el("network-function-error").textContent = "";
    el("network-function").removeAttribute("aria-invalid");
  };
  el<HTMLInputElement>("network-function").value = defaultFunction;
  updateOptions();
  el("network-function").oninput = () => {
    stopNetworkFit();
    state = "Ready";
    clearError();
    onChange();
  };
  el<HTMLSelectElement>("network-count").onchange = () => {
    stopNetworkFit();
    neuronCount = Number(el<HTMLSelectElement>("network-count").value);
    updateOptions();
    network = randomNetwork();
    state = "Ready";
    onChange();
  };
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
  el<HTMLFormElement>("network-function-form").onsubmit = async (event) => {
    event.preventDefault();
    if (frame || state === "Fitted" || state === "Sampling") return;
    clearError();
    const request = ++revision;
    state = "Sampling";
    onChange();
    try {
      const samples = await sampleFunction(
        el<HTMLInputElement>("network-function").value,
      );
      if (request !== revision) return;
      targetSamples = samples;
    } catch (error) {
      if (request !== revision) return;
      state = "Ready";
      el("network-function-error").textContent =
        error instanceof Error ? error.message : String(error);
      el("network-function").setAttribute("aria-invalid", "true");
      onChange();
      return;
    }
    const fitted = endpointNetwork();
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
