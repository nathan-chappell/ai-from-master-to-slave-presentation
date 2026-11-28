import { renderFormula } from "./math";

const reflections: Record<string, string> = {
  i: "you",
  me: "you",
  my: "your",
  mine: "yours",
  am: "are",
  you: "I",
  your: "my",
  yours: "mine",
  yourself: "myself",
  myself: "yourself",
};
const reflect = (text: string) =>
  text.replace(
    /\b(i|me|my|mine|am|you|your|yours|yourself|myself)\b/gi,
    (word) => reflections[word.toLowerCase()],
  );
export const elizaRules: [RegExp, string][] = [
  [/^(?:hello|hi|hey)\b.*$/i, "Hello. What would you like to discuss?"],
  [/^I need (.+)$/i, "Why do you need $1?"],
  [/^I am (.+)$/i, "How long have you been $1?"],
  [/^I feel (.+)$/i, "What makes you feel $1?"],
  [/^I want (.+)$/i, "What would it mean to you to have $1?"],
  [/^I (?:can't|cannot) (.+)$/i, "What makes you think you cannot $1?"],
  [/^because (.+)$/i, "Is that the only reason?"],
  [/^my (.+)$/i, "Tell me more about your $1."],
  [/^you (.+)$/i, "We were discussing you. How does this relate to you?"],
  [/^(?:yes|no)\b.*$/i, "Can you explain a little more?"],
];
export function elizaReply(input: string) {
  const normalized = input.trim().replace(/[.!?]+$/, "");
  for (const [pattern, template] of elizaRules) {
    const match = normalized.match(pattern);
    if (match)
      return {
        reply: template.replace(/\$(\d)/g, (_, n) =>
          reflect(match[Number(n)] ?? ""),
        ),
        rule: `${pattern} → ${template}`,
      };
  }
  return { reply: "Please tell me more.", rule: "Fallback: no rule matched." };
}

const weights = [
  [1, 0, 1, 0],
  [1, 0, 0, 1],
  [0, 1, 1, 0],
  [0, 1, 0, 1],
];
const readout = [
  [0, 1, 1, 0],
  [1, 0, 0, 1],
  [1, 0, 0, 1],
  [1, 0, 1, 0],
];
const dot = (a: number[], b: number[]) =>
  a.reduce((sum, v, i) => sum + v * b[i], 0);
export function transition(state: "A" | "B", bit: number) {
  const z = [
    Number(state === "A"),
    Number(state === "B"),
    Number(bit === 0),
    Number(bit === 1),
  ];
  const pre = weights.map((row) => dot(row, z) - 1);
  const h = pre.map((v) => Math.max(0, v));
  const output = readout.map((row) => dot(row, h));
  return {
    z,
    pre,
    h,
    output,
    state: output[0] ? "A" : "B",
    write: output[2],
    direction: output[3] ? "Right" : "Left",
  };
}
export function initExplainers() {
  const get = <T extends HTMLElement>(id: string) => {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing explainer element: ${id}`);
    return element as T;
  };
  const input = get<HTMLInputElement>("eliza-input");
  const log = get("eliza-log");
  get("eliza-rules").textContent = elizaRules
    .map(([pattern, template]) => `${pattern}\n  → ${template}`)
    .join("\n\n");
  get<HTMLFormElement>("eliza-form").onsubmit = (event) => {
    event.preventDefault();
    if (!input.value.trim()) return;
    const result = elizaReply(input.value);
    for (const text of [`You: ${input.value}`, `ELIZA: ${result.reply}`]) {
      const p = document.createElement("p");
      p.textContent = text;
      log.append(p);
    }
    while (log.children.length > 8) log.firstElementChild!.remove();
    get("eliza-rule").textContent = result.rule;
    input.value = "";
    input.focus({ preventScroll: true });
  };
  get("eliza-reset").onclick = () => {
    log.replaceChildren();
    get("eliza-rule").textContent =
      "Try “I feel tired” or “I need my friends”.";
    input.value = "";
  };
  const state = get<HTMLSelectElement>("machine-state"),
    bit = get<HTMLSelectElement>("machine-bit");
  const draw = () => {
    const result = transition(state.value as "A" | "B", Number(bit.value));
    const vector = (v: number[]) =>
      `\\begin{bmatrix}${v.join("\\\\")}\\end{bmatrix}`;
    renderFormula(
      get("machine-calculation"),
      `z=${vector(result.z)},\\quad Wz-\\mathbf1=${vector(result.pre)},\\quad h=${vector(result.h)}`,
    );
    get("machine-result").textContent =
      `${state.value} / ${bit.value} → ${result.state}, write ${result.write}, move ${result.direction.toLowerCase()}.`;
    document.querySelectorAll<HTMLElement>("[data-rule]").forEach((row, i) => {
      row.classList.toggle("active-rule", result.h[i] === 1);
      row.setAttribute("aria-current", String(result.h[i] === 1));
    });
    return result;
  };
  state.onchange = draw;
  bit.onchange = draw;
  get("machine-step").onclick = () => {
    state.value = draw().state;
    draw();
  };
  draw();
}
