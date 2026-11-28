# Code and presentation review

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
