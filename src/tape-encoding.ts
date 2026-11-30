// The controller owns the tape; this view only encodes and traces its stacks.
const get = (id: string) => document.getElementById(id)!;
const svg = (body: string, viewBox: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${label}">${body}</svg>`;
let left: number[] = [],
  right: number[] = [];
const stackVal = (bits: number[]) =>
  bits.reduce((v, b, i) => v + (2 * b + 1) / 4 ** (i + 1), 0);
const tapeHistory: { x: number; y: number; event: string }[] = [];
const tapeHistoryLimit = 30;
function recordTapePosition(event: string) {
  tapeHistory.push({ x: stackVal(left), y: stackVal(right), event });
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
    body += `<circle class="tape-trail-point" data-x="${point.x}" data-y="${point.y}" data-event="${point.event}" cx="${X(point.x)}" cy="${Y(point.y)}" r="3" fill="#08776b" opacity="${opacity}"><title>${point.event}: (${point.x}, ${point.y})</title></circle>`;
  });
  const current = tapeHistory[tapeHistory.length - 1];
  body += `<circle id="tape-current-point" data-x="${current.x}" data-y="${current.y}" cx="${X(current.x)}" cy="${Y(current.y)}" r="5" fill="#ae6333" stroke="#fff" stroke-width="1.5"/>`;
  get("tape-plot").innerHTML = svg(
    body,
    "0 0 310 318",
    `Encoded tape position: x ${current.x}, y ${current.y}. Last ${tapeHistory.length} positions; older positions fade.`,
  );
  get("tape-coordinates").textContent =
    `x = ${current.x.toFixed(6)}, y = ${current.y.toFixed(6)}`;
  get("tape-trail-count").textContent =
    `${tapeHistory.length} / ${tapeHistoryLimit} positions`;
}
function drawTape() {
  const box = (bits: number[], label: string) =>
    `<div><span class="micro">${label}</span><div class="bits">${bits.length ? bits.map((b) => `<b>${b}</b>`).join("") : "<small>empty</small>"}</div><div class="stack-coordinate">0.${bits.map((b) => 2 * b + 1).join("") || "0"}₄<br>q = ${stackVal(bits).toFixed(6)}</div></div>`;
  get("tape").innerHTML =
    `<div class="tape-stacks">${box(left, "Left of head")}${box(right, "At / right of head")}</div>`;
  drawTapePlot();
}

export function updateTapeEncoding(
  leftBits: number[],
  rightBits: number[],
  event?: string,
) {
  left = leftBits;
  right = rightBits;
  if (event === "reset") tapeHistory.length = 0;
  if (event) recordTapePosition(event);
  drawTape();
}
