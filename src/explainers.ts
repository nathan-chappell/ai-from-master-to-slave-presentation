import { renderFormula } from "./math";
import { updateTapeEncoding } from "./tape-encoding";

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
export const elizaRules: [RegExp, string[]][] = [
  [
    /^(?:hello|hi|hey)\b.*$/i,
    [
      "Hello. What would you like to discuss?",
      "Hello. How do you feel today?",
      "Hi. Tell me something you want or need.",
    ],
  ],
  [
    /^I need (.+)$/i,
    [
      "Why do you need $1?",
      "How do you feel when you don't have $1?",
      "What makes $1 important to you?",
    ],
  ],
  [
    /^I am (.+)$/i,
    [
      "How long have you been $1?",
      "How do you feel about being $1?",
      "Why do you think you are $1?",
    ],
  ],
  [
    /^I feel (.+)$/i,
    [
      "What makes you feel $1?",
      "When do you feel $1?",
      "What do you need when you feel $1?",
    ],
  ],
  [
    /^I want (.+)$/i,
    [
      "What would it mean to you to have $1?",
      "Why do you want $1?",
      "How would you feel if you got $1?",
    ],
  ],
  [
    /^I (?:can't|cannot) (.+)$/i,
    [
      "What makes you think you cannot $1?",
      "How do you feel when you try to $1?",
      "What would you need to be able to $1?",
    ],
  ],
  [
    /^because (.+)$/i,
    [
      "Is that the only reason?",
      "How does that make you feel?",
      "What do you want to happen next?",
    ],
  ],
  [
    /^my (.+)$/i,
    [
      "Tell me more about your $1.",
      "How do you feel about your $1?",
      "What do you need from your $1?",
    ],
  ],
  [
    /^you (.+)$/i,
    [
      "We were discussing you. How does this relate to you?",
      "What makes you say that about me?",
      "How do you feel about that?",
    ],
  ],
  [
    /^(?:yes|no)\b.*$/i,
    [
      "Can you explain a little more?",
      "Why do you say that?",
      "What do you feel most strongly about here?",
    ],
  ],
];
const elizaFallbacks = [
  "How are you feeling? Try starting with “I feel…”.",
  "Tell me about something you want. Try “I want…”.",
  "What do you need right now? Try “I need…”.",
];
const chooseReply = (choices: string[]) =>
  choices[Math.floor(Math.random() * choices.length)];

export function elizaReply(input: string) {
  const normalized = input.trim().replace(/[.!?]+$/, "");
  for (const [pattern, templates] of elizaRules) {
    const match = normalized.match(pattern);
    if (match) {
      const template = chooseReply(templates);
      return {
        reply: template.replace(/\$(\d)/g, (_, n) =>
          reflect(match[Number(n)] ?? ""),
        ),
        rule: `${pattern} → ${template}`,
      };
    }
  }
  return {
    reply: chooseReply(elizaFallbacks),
    rule: "Fallback: no rule matched.",
  };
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
    .map(
      ([pattern, templates]) => `${pattern}\n  → ${templates.join("\n  → ")}`,
    )
    .concat(`Fallback\n  → ${elizaFallbacks.join("\n  → ")}`)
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
  initMachine();
}

function initMachine() {
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id)! as T;
  const state = get<HTMLSelectElement>("machine-state");
  const bit = get<HTMLSelectElement>("machine-bit");
  const next = get<HTMLButtonElement>("machine-step");
  const demo = get("machine-demo");
  let tape = new Map<number, number>();
  let head = 0,
    steps = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const read = () => tape.get(head) ?? 0;
  const vector = (v: number[]) =>
    `\\begin{bmatrix}${v.join("\\\\")}\\end{bmatrix}`;
  const phase = (name: string, text: string) => {
    demo.dataset.phase = name;
    get("machine-progress").textContent = text;
    document
      .querySelectorAll<HTMLElement>("[data-machine-stage]")
      .forEach((el) => {
        const active = el.dataset.machineStage === name;
        el.classList.toggle("active", active);
        if (active) el.setAttribute("aria-current", "step");
        else el.removeAttribute("aria-current");
      });
  };
  const drawTape = (written = false, event?: string) => {
    get("machine-tape").innerHTML = Array.from({ length: 11 }, (_, j) => {
      const position = head + j - 5;
      const value = tape.get(position) ?? 0;
      return `<div class="machine-cell ${position === head ? "at-head" : ""} ${written && position === head ? "written" : ""}" data-position="${position}" data-bit="${value}"><span>${value}</span><small>${position}</small></div>`;
    }).join("");
    get("machine-tape").style.transform = "translateX(-50%)";
    get("machine-head-position").textContent = String(head);
    get("machine-step-count").textContent = String(steps);
    demo.dataset.head = String(head);
    demo.dataset.steps = String(steps);
    const positions = [...tape.keys(), head];
    const min = Math.min(...positions),
      max = Math.max(...positions);
    const left = Array.from(
      { length: head - min },
      (_, i) => tape.get(head - 1 - i) ?? 0,
    );
    const right = Array.from(
      { length: max - head + 1 },
      (_, i) => tape.get(head + i) ?? 0,
    );
    updateTapeEncoding(left, right, event);
  };
  const draw = () => {
    const result = transition(state.value as "A" | "B", Number(bit.value));
    renderFormula(get("machine-input"), `z=${vector(result.z)}`);
    renderFormula(get("machine-hidden-live"), `h=${vector(result.h)}`);
    renderFormula(get("machine-output-live"), `y=${vector(result.output)}`);
    renderFormula(
      get("machine-calculation"),
      `z=${vector(result.z)},\\quad Wz-\\mathbf1=${vector(result.pre)},\\quad h=${vector(result.h)}`,
    );
    renderFormula(
      get("machine-output"),
      `\\begin{bmatrix}s'_A\\\\s'_B\\\\w\\\\r\\end{bmatrix}=${vector(result.output)}`,
    );
    get("machine-result").textContent =
      `${state.value} / ${bit.value} → ${result.state}, write ${result.write}, move ${result.direction.toLowerCase()}.`;
    document.querySelectorAll<HTMLElement>("[data-rule]").forEach((row, i) => {
      row.classList.toggle("active-rule", result.h[i] === 1);
      row.setAttribute("aria-current", String(result.h[i] === 1));
    });
    const activeRule = result.h.indexOf(1);
    const edge = (i: number, d: string, x: number, y: number, label: string) =>
      `<g class="machine-transition ${i === activeRule ? "selected" : ""}" data-transition="${i}"><path d="${d}" marker-end="url(#machine-arrow-${i === activeRule ? "active" : "idle"})"/><text x="${x}" y="${y}" text-anchor="middle">${label}</text></g>`;
    get("machine-fsm").innerHTML =
      `<svg viewBox="0 0 460 220" role="img" aria-label="Two-state controller. Current state ${state.value}, read ${bit.value}. ${get("machine-result").textContent}"><defs><marker id="machine-arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#08776b"/></marker><marker id="machine-arrow-idle" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#9aa8b2"/></marker></defs>${edge(0, "M136 106Q230 45 324 106", 230, 65, "0 / 1, R")}${edge(1, "M85 105C20 20 145 20 117 92", 85, 22, "1 / 0, L")}${edge(2, "M324 134Q230 195 136 134", 230, 194, "0 / 0, R")}${edge(3, "M343 92C315 20 440 20 375 105", 375, 22, "1 / 1, L")}${["A", "B"].map((name, i) => `<g class="machine-state-node ${state.value === name ? "current" : ""}" data-state="${name}"><circle cx="${110 + 240 * i}" cy="120" r="28"/><text x="${110 + 240 * i}" y="127" text-anchor="middle">${name}</text></g>`).join("")}</svg>`;
    return result;
  };
  const lock = (busy: boolean) => {
    next.disabled = state.disabled = bit.disabled = busy;
    document
      .querySelectorAll<HTMLButtonElement>("[data-tape]")
      .forEach((button) => (button.disabled = busy));
    next.textContent = busy ? "Stepping…" : "Next →";
  };
  const reset = () => {
    clearTimeout(timer);
    timer = undefined;
    tape = new Map([0, 1, 1, 0, 0].map((value, i) => [i, value]));
    head = steps = 0;
    state.value = "A";
    bit.value = String(read());
    lock(false);
    phase("ready", "Ready. Next runs one complete transition.");
    drawTape(false, "reset");
    draw();
  };
  state.onchange = () => {
    phase("ready", "State changed. Next runs the selected rule.");
    draw();
  };
  bit.onchange = () => {
    tape.set(head, Number(bit.value));
    phase("ready", "Current tape cell updated. Next runs the selected rule.");
    drawTape(false, "edit");
    draw();
  };
  next.onclick = () => {
    if (next.disabled) return;
    const result = draw();
    const from = `${state.value} / ${bit.value}`;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish = () => {
      head += result.direction === "Right" ? 1 : -1;
      state.value = result.state;
      bit.value = String(read());
      tape.set(head, read());
      steps++;
      timer = undefined;
      lock(false);
      phase(
        "ready",
        `Step ${steps}: ${from} → ${result.state}; wrote ${result.write}, moved ${result.direction.toLowerCase()}. New input: ${state.value} / ${bit.value}.`,
      );
      drawTape(false, "move");
      draw();
    };
    lock(true);
    if (reduced) {
      tape.set(head, result.write);
      drawTape(true, "write");
      finish();
      return;
    }
    const stages: [string, string, () => void][] = [
      [
        "read",
        `Read state ${state.value} and tape bit ${bit.value} → z = (${result.z.join(", ")}).`,
        () => {},
      ],
      [
        "hidden",
        `ReLU selects the matching state–symbol pair: h = (${result.h.join(", ")}).`,
        () => {},
      ],
      [
        "output",
        `Output = (${result.output.join(", ")}): state ${result.state}, write ${result.write}, move ${result.direction.toLowerCase()}.`,
        () => {},
      ],
      [
        "write",
        `Write ${result.write} at tape position ${head}.`,
        () => {
          tape.set(head, result.write);
          drawTape(true, "write");
        },
      ],
      [
        "move",
        `Move ${result.direction.toLowerCase()} and feed state ${result.state} back into the next input.`,
        () => {
          const moving = result.direction === "Right" ? -1 : 1;
          get("machine-tape").style.transform =
            `translateX(calc(-50% + ${moving * 44}px))`;
        },
      ],
    ];
    let index = 0;
    const advance = () => {
      if (index === stages.length) {
        finish();
        return;
      }
      const [name, text, action] = stages[index++];
      phase(name, text);
      action();
      timer = setTimeout(advance, 550);
    };
    advance();
  };
  get("machine-reset").onclick = reset;
  document
    .querySelectorAll<HTMLButtonElement>("[data-tape]")
    .forEach((button) => {
      button.onclick = () => {
        if (next.disabled) return;
        const action = button.dataset.tape;
        if (action === "write") tape.set(head, 1 - read());
        else {
          head += action === "right" ? 1 : -1;
          tape.set(head, read());
        }
        bit.value = String(read());
        phase(
          "ready",
          "Tape changed manually. Next uses the current state and cell.",
        );
        drawTape(false, action === "write" ? "write" : "move");
        draw();
      };
    });
  reset();
}
