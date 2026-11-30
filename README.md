# AI: from Master to Slave

A vanilla TypeScript + Vite version of the supplied Sites presentation. No React. KaTeX renders equations, with its fonts embedded in the export.

## Development

```sh
npm ci
npm run dev
```

Edit `index.html` for slide content, `src/style.css` for styling, and `src/main.ts` for interactions. Datasets and their original provenance are in `src/data/`. The unused portrait from the original archive is preserved in `src/assets/`.

## Single-file export

```sh
npm run build
```

This runs strict TypeScript checking and writes **only `dist/index.html`**. Open that file directly in a browser or send it as an attachment. Styles, scripts, chart datasets, CSV downloads, and provenance text are included. External source links still require an internet connection when followed.

Use `npm run check` to type-check, `npm run format` to format source, or `npm run preview` to serve the export locally. The existing Sites hosting configuration still points at `dist`.

The presentation content and dataset claims are preserved from the supplied archive; this migration does not independently verify them.

## Interaction and checks

Scroll a mouse wheel or trackpad to move smoothly between sections. Longer sections scroll normally until their edge. Touch uses native scroll snapping. Page Up/Down and Left/Right navigate. Reduced-motion preferences are respected.

Universal approximation starts with a uniform ε-band. The second tab shows the logistic sigmoid σ(ax+b), with scale, bias, and reset controls. The Cybenko tab accepts a JavaScript function such as `x => Math.sin(x) + 2` on [0, 1], and offers 4, 8, 12, or 16 neurons. Fit samples the interval endpoints, sets the output bias to f(0), and gives neuron j the output weight f((j+1)/n) − f(j/n). Its sigmoid has scale a = 12n and midpoint (j+0.5)/n. The resulting sum approximates the changes in the function with steep, smooth steps; no optimizer is used. Fit animates the parameters over 2.4 seconds. The graph scales to the target and marks sampled endpoints. Network, Graph, and Side by side view buttons keep the controls shared; the network illustration is capped at 320px tall. Side by side stacks on narrow screens. Functions are evaluated in a time-limited worker; errors retain the last valid target and network. The curve uses a cached 2,401-point sample of the entered function, interpolated between samples. Edges show numeric weights, direction arrows, and magnitude-based thickness (separate input/output scales). Select a neuron to inspect its interval and weights. Randomize and Reset start a fresh random network and cancel any active fit. Leaving the tab pauses the animation, and reduced-motion preferences make the fit immediate. Tolerance changes the band independently of the network. Error is measured on 2,001 sampled points, not asserted as a uniform guarantee. The unified machine illustration retains the last 30 encoded tape positions, recording writes and moves separately; older points fade and Reset clears the trail.

Select ELIZA in the history timeline to try ten local regex/substitution rules and inspect the matched rule. The computation section demonstrates a two-state controller using an affine map, ReLU, and a linear readout; its animated two-state diagram is connected to a read/write tape. Next highlights input encoding, ReLU selection, and output decoding, then writes the cell, moves the head, and feeds the new state and tape bit into the next transition. State and the current tape cell are editable, Reset cancels an active step, and reduced motion completes each transition immediately. The matrix/table example and stack-encoding explanation come first, followed by one illustration combining the FSM, tape, live vectors, base-4 stack values, and their ℝ² trace. Tape exploration controls operate on the same machine state. These explainers live in `src/explainers.ts`.

The specialist-model section shows an extractive-QA example with a highlighted source span and a booking chatbot driven by intent, entities, and dialogue state. Dates remain in the evolution rail; the duplicate API milestones block and closing commentary have been removed.

Author equations with `data-tex` on a `div` (display) or `span` (inline). `src/math.ts` renders these with KaTeX and accessible MathML.

```sh
npx playwright install chromium
npm test
```

Tests run against the exported `file://` HTML, covering offline resources/downloads, keyboard and wheel navigation, long slides, reduced motion, approximation tabs and controls, and desktop/mobile overflow. Screenshots of every section are saved under `test-results/` for visual review.

## Repository and built presentation

Repository: https://github.com/nathan-chappell/ai-from-master-to-slave-presentation

`dist/index.html` is checked into Git so the repository includes the ready-to-open presentation. After editing the source, run `npm run build` (or `npm test`) and commit the updated HTML alongside the source. Download the raw HTML file from GitHub and open it locally; GitHub’s normal file viewer displays its source.

## Editorial structure

After section 06, the presentation introduces language models (tokens, conditional probabilities, logits, and softmax), then explains programming's abundant data and executable feedback, followed by demonstrations, RLHF, and context-driven action. Temperature is an optional sampling adjustment to the same softmax, with T = 1 as the baseline. The subsequent practical history follows specialist NLP and its integration burden; completion, chat, and multimodal interfaces; the property-manager example and structured actions; Responses and the agent loop; the personal threshold of useful coding agents; Protostar; and a closing reflection on the title. API references appear on the relevant slides. The March 2026 turning point is explicitly a personal recollection, not a universal milestone. See `REVIEW.md` for the editorial review.

The practical stages include approximate dates and a release timeline, with links to the original API announcements and changelog. The March 2026 observation is kept separate as personal experience. Protostar content and four embedded images are adapted from the supplied company deck, “20 - Protostar Labs - 2027 - Sidus Space.pptx” (cover dated November 2026), slides 2–9, 13, and 17–21. The source deck is not included in this repository. Company figures are dated to that presentation. Completed OPS-SAT work is distinguished from missions in development.
