# Code and presentation review

## Flow and voice review — 28 November 2026

Scope: the sequence after the author's edits through section 06. The checkpoint
before this revision is `74a8a65`.

- **07 — Language models:** define tokens, conditional next-token probabilities,
  logits, softmax, and the generation loop before asking why code is a useful
  application. Introduce pretraining and the transformer connection without
  treating the earlier RNN construction as the architecture of a GPT model.
- **08 — Programming:** focus on abundant examples and executable checks. Keep
  the difference between passing tests and complete correctness explicit.
- **09 — Post-training:** distinguish demonstrations, preference feedback/RLHF,
  and acting on context. RLHF is an important route to useful behavior, not a
  necessary condition for every context-sensitive controller. The runtime
  executes actions and returns observations; ordinary inference does not update
  weights. Primary references: InstructGPT, DPO, and ReAct.
- **Temperature:** introduce the ordinary softmax first. Put temperature in an
  optional sampling explanation, with T = 1 as the baseline and a reset button.
  The always-visible distribution label reflects the current T. Fixed toy
  logits are explicitly distinguished from a live model's changing context.
- **Later sequence:** connect the desired controller behavior to the author's
  experience with specialist models, then interfaces, structured actions, and
  agent loops. Remove the suggestion that information retrieval began with BERT.
  Add a transition from coding agents to Protostar's physical applications.
- **Voice:** begin with a question or concrete problem, introduce the mechanism,
  and then state what it enables. Keep the author's personal experience distinct
  from general claims, and retain the closing return to the title. Existing
  company figures and API chronology were retained, not independently audited
  as part of this editorial pass.

Validation: 18 sections; all 16 Playwright tests pass against the offline export,
including desktop/mobile overflow, navigation, network animation, and sampling.
TypeScript checking and the single-file build pass. Network reset coverage now
matches the author's change to fresh random parameters on reset.

## Earlier migration review (historical)

The findings and counts below describe the earlier migration, not the current
presentation.

## Findings fixed

- Keyboard navigation threw when no dialog was open: the required-element helper was used for an optional `dialog[open]` lookup. The guard now uses a nullable query, with regression coverage for Page Up/Down and N.
- Navigation could retain a stale destination when the scroll position did not match the exact expected header offset. Scroll completion now clears it unconditionally, with a timeout fallback and consistent rapid-key handling.
- The sigmoid demo conflated approximation tolerance with shape controls. Its first tab now plots sigma(a*x+b) on [-4,4] with independent a/b sliders, an explicit midpoint, negative/zero handling, and reset. Epsilon remains specific to the approximation tabs.
- Equations used improvised text/subscripts. Authored TeX now renders through a small KaTeX module with MathML and embedded fonts. Rendering disables trusted HTML commands.
- Slider labels initially wrapped into extra grid rows after math rendering. Labels now group their text and symbol; the two controls sit side by side.

## Behavior and validation

Wheel gestures advance smoothly by one section. Oversized sections retain normal scrolling until their edge; dialogs, inputs, horizontal gestures, and browser zoom are exempt. Touch uses native CSS snapping. Reduced-motion preferences disable smooth animation.

Eight Playwright tests pass against the exported file, covering offline resources/downloads, keyboard/dialog behavior, wheel inertia, long sections, reduced motion, sigmoid edge cases, and 1440px/390px layout overflow. All twelve desktop sections and representative mobile math sections were visually inspected from screenshots. Source TypeScript checking passes.

The export remains one HTML file, about 2.1 MB including KaTeX and its fonts. External citation links require internet only when followed. Browser testing used Chromium; physical touchscreen/trackpad behavior and Firefox/Safari were not independently tested. Content claims and dataset provenance were retained rather than fact-checked in this code review.
