import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const presentation = pathToFileURL(resolve("dist/index.html")).href;
test.beforeEach(async ({ page }) => {
  await page.goto(presentation);
  await page.evaluate(() => document.fonts.ready);
});

test("opens offline with rendered math and working data downloads", async ({
  page,
}) => {
  await expect(page.locator("main > section")).toHaveCount(19);
  const numbering = await page
    .locator("main > section")
    .evaluateAll((sections) =>
      sections
        .map((section, index) => ({
          index,
          text: section.querySelector(":scope > .eyebrow")?.textContent ?? "",
        }))
        .filter(({ text }) => /^\d+ \/ /.test(text)),
    );
  for (const { index, text } of numbering)
    expect(text.slice(0, 2)).toBe(String(index).padStart(2, "0"));

  expect(await page.locator(".katex").count()).toBeGreaterThan(20);
  await expect(page.locator(".katex-error")).toHaveCount(0);
  const resources = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((r) => r.name),
  );
  expect(resources.filter((url) => !url.startsWith("data:"))).toEqual([]);
  expect(await page.locator("#scale-chart .point").count()).toBeGreaterThan(
    700,
  );
  for (const name of ["models.csv", "chips.csv", "README.txt"]) {
    const downloadEvent = page.waitForEvent("download");
    await page.locator(`[data-download="${name}"]`).click();
    expect((await downloadEvent).suggestedFilename()).toBe(name);
  }
});

test("keyboard navigation and contents work without throwing", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.keyboard.press("PageDown");
  await expect(page).toHaveURL(/#perfection$/);
  await expect
    .poll(() =>
      page
        .locator("#perfection")
        .evaluate((e) => Math.round(e.getBoundingClientRect().top)),
    )
    .toBe(58);
  await page.locator("#contents").click();
  await expect(page.locator("#menu")).toBeVisible();
  await page.keyboard.press("PageDown");
  await expect(page).toHaveURL(/#perfection$/);
  await page.keyboard.press("Escape");
  await page.locator("#contents").evaluate((el) => el.blur());
  await page.keyboard.press("PageUp");
  await expect(page).toHaveURL(/#start$/);
  expect(errors).toEqual([]);
});

test("wheel gesture moves exactly one section and permits the next gesture", async ({
  page,
}) => {
  await page.mouse.move(1000, 400);
  await page.mouse.wheel(0, 120);
  await page.mouse.wheel(0, 90);
  await page.mouse.wheel(0, 50);
  await expect(page).toHaveURL(/#perfection$/);
  await expect
    .poll(() =>
      page
        .locator("#perfection")
        .evaluate((e) => Math.round(e.getBoundingClientRect().top)),
    )
    .toBe(58);
  // The authored section may be taller than the viewport; advance only at its bottom.
  await page
    .locator("#perfection")
    .evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
  await page.waitForTimeout(250); // A new wheel gesture starts after the inertia idle threshold.
  await page.mouse.wheel(0, 120);
  await expect(page).toHaveURL(/#history$/);
});

test("approximation separates the band, logistic controls, and network", async ({
  page,
}) => {
  await expect(page.locator('[data-step="band"]')).toBeVisible();
  await expect(page.locator(".theorem")).toBeHidden();
  await expect(page.locator("#sigmoid-sum")).toHaveCount(0);
  await page.locator('[data-approx="sigmoid"]').click();
  await expect(page.locator("#logistic-demo")).toBeVisible();
  const logistic = () => page.locator("#logistic-curve").getAttribute("d");
  const initialLogistic = await logistic();
  const setLogistic = async (id: string, value: string) =>
    page.locator(id).evaluate((el, value) => {
      (el as HTMLInputElement).value = value;
      el.dispatchEvent(new Event("input"));
    }, value);
  await setLogistic("#sigmoid-a", "4");
  expect(await logistic()).not.toBe(initialLogistic);
  await setLogistic("#sigmoid-b", "2");
  await expect(page.locator("#logistic-caption")).toContainText("−b/a = -0.50");
  await setLogistic("#sigmoid-a", "-2");
  await expect(page.locator("#logistic-caption")).toContainText("−b/a = 1.00");
  await setLogistic("#sigmoid-a", "0");
  await expect(page.locator("#logistic-caption")).toContainText(
    "curve is constant",
  );
  await page.locator("#logistic-reset").click();
  expect(await logistic()).toBe(initialLogistic);
  await expect(page.locator("#approx-chart")).toBeHidden();
  await expect(page.locator("#sigmoid-sum")).toHaveCount(0);
  await expect(page.locator("#network-demo")).toBeHidden();
  await expect(page.locator("#epsilon-control")).toBeHidden();
  await page.locator('[data-approx="fit"]').click();
  await expect(page.locator("#network-demo")).toBeVisible();
  await expect(page.locator(".network-unit")).toHaveCount(8);
  await expect(page.locator("#logistic-demo")).toBeHidden();
  await expect(page.locator(".theorem")).toBeVisible();
  await expect(page.locator("#sigmoid-sum")).toBeVisible();
  await page.locator('[data-network-view="graph"]').click();
  await expect(page.locator("#network-panel")).toBeHidden();
  await expect(page.locator("#graph-panel")).toBeVisible();
  await expect(page.locator("#network-function")).toBeVisible();
  await page.locator('[data-network-view="network"]').click();
  await expect(page.locator("#network-panel")).toBeVisible();
  await expect(page.locator("#graph-panel")).toBeHidden();
  await page.locator('[data-network-view="both"]').click();
  await expect(page.locator('[data-network-view="both"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const networkBox = await page.locator("#network-panel").boundingBox();
  const graphBox = await page.locator("#graph-panel").boundingBox();
  expect(graphBox!.x).toBeGreaterThan(networkBox!.x);
  expect(graphBox!.y).toBeCloseTo(networkBox!.y, 0);
  await page.locator("#network-count").selectOption("16");
  const diagramBox = await page.locator("#network-diagram svg").boundingBox();
  expect(diagramBox!.height).toBeLessThanOrEqual(320);
});

test("long sections retain native scrolling until their bottom", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 650 });
  await page
    .locator("#approximation")
    .evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
  const before = await page.evaluate(() => scrollY);
  await page.mouse.move(900, 400);
  await page.mouse.wheel(0, 140);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
  expect(
    await page
      .locator("#approximation")
      .evaluate((e) => e.getBoundingClientRect().bottom),
  ).toBeGreaterThan(58);
  await expect(page).not.toHaveURL(/#computation$/);
});

test("reduced motion lands immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("PageDown");
  expect(
    await page
      .locator("#perfection")
      .evaluate((e) => Math.round(e.getBoundingClientRect().top)),
  ).toBe(58);
});

for (const size of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`layout and screenshots at ${size.width}px`, async ({ page }, info) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const section of await page.locator("main > section").all()) {
      const id = await section.getAttribute("id");
      await section.evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(size.width);
      await section.screenshot({
        path: info.outputPath(`${id}.png`),
        // Avoid scroll snapping when screenshot capture resizes a tall slide.
        style:
          "html { scroll-snap-type: none !important; scroll-behavior: auto !important; } header { visibility: hidden !important; }",
      });
    }
  });
}

test("network fit animates weights and computed output, resets, and pauses off-tab", async ({
  page,
}) => {
  await page.clock.install();
  await page.locator('[data-approx="fit"]').click();
  const curve = () => page.locator("#sigmoid-sum").getAttribute("d");
  const initial = await curve();
  await page.locator("#network-fit").click();
  await expect(page.locator("#network-status")).toHaveText("Fitting");
  await page.clock.runFor(1200);
  const halfway = await curve();
  expect(halfway).not.toBe(initial);
  await expect(page.locator("#network-fit")).toBeDisabled();
  await page.clock.runFor(1500);
  await expect(page.locator("#network-status")).toHaveText("Fitted");
  expect(await curve()).not.toBe(halfway);
  await expect(page.locator("#approx-error")).toContainText(
    "8 sigmoid neurons",
  );
  await page.locator("#network-unit").selectOption({ value: "4" });
  const expected = (x: number) =>
    0.51 +
    0.28 * Math.sin(2 * Math.PI * x - 0.3) +
    0.12 * Math.cos(5 * Math.PI * x + 0.5);
  await expect(page.locator("#network-c")).toHaveText(
    (expected(5 / 8) - expected(4 / 8)).toFixed(3),
  );
  // The plotted value at x=0.5 agrees with the network's displayed parameters.
  const output = await page.locator("#sigmoid-sum").getAttribute("d");
  const coords = output!.match(/[ML][^ML]+/g)!;
  const y = Number(coords[600].trim().split(" ")[1]);
  const range = await page
    .locator("#approx-chart")
    .evaluate((el) => [
      Number((el as HTMLElement).dataset.yMin),
      Number((el as HTMLElement).dataset.yMax),
    ]);
  const actual = range[0] + ((295 - y) / 270) * (range[1] - range[0]);
  const predicted =
    expected(0) +
    Array.from(
      { length: 8 },
      (_, j) =>
        (expected((j + 1) / 8) - expected(j / 8)) /
        (1 + Math.exp(-96 * (0.5 - (j + 0.5) / 8))),
    ).reduce((a, b) => a + b, 0);
  expect(actual).toBeCloseTo(predicted, 4);
  await page.locator("#network-reset").click();
  expect(await curve()).not.toBe(initial);
  await expect(page.locator("#network-status")).toHaveText("Ready");
  await page.locator("#network-fit").click();
  await expect(page.locator("#network-status")).toHaveText("Fitting");
  await page.clock.runFor(500);
  await page.locator('[data-approx="sigmoid"]').click();
  await page.clock.runFor(3000);
  await page.locator('[data-approx="fit"]').click();
  await expect(page.locator("#network-status")).toHaveText("Paused");
  await page.locator("#network-reset").click();
  const resetCurve = await curve();
  await page.clock.runFor(3000);
  expect(await curve()).toBe(resetCurve);
});

test("randomized weights move neurons and retain consistent edge encodings", async ({
  page,
}) => {
  await page.clock.install();
  await page.locator('[data-approx="fit"]').click();
  const positions = () =>
    page
      .locator(".network-unit circle")
      .evaluateAll((nodes) =>
        nodes.map((node) => Number(node.getAttribute("cx"))),
      );
  const curve = () => page.locator("#sigmoid-sum").getAttribute("d");
  const initial = await positions();
  await page.locator("#network-randomize").click();
  await expect(page.locator("#network-status")).toHaveText("Randomized");
  const randomized = await positions();
  expect(randomized).not.toEqual(initial);
  expect(randomized.every((x) => x >= 210 && x <= 360)).toBe(true);
  await expect(page.locator(".network-edge-label")).toHaveCount(16);
  const widths = () =>
    page.locator(".network-edge").evaluateAll((nodes) =>
      nodes.map((node) => ({
        weight: Number(node.getAttribute("data-weight")),
        kind: node.getAttribute("data-kind"),
        width: Number(node.getAttribute("stroke-width")),
        arrow: node.getAttribute("marker-end"),
      })),
    );
  const edges = await widths();
  for (const edge of edges) {
    expect(edge.width).toBeCloseTo(
      0.6 +
        Math.abs(edge.weight) * (edge.kind === "input" ? 0.15 / (96 / 18) : 4),
    );
    expect(edge.arrow).toContain("network-arrow-");
  }
  await page.locator("#network-unit").selectOption({ value: "7" });
  expect(await widths()).toEqual(edges);
  await page.locator("#network-fit").click();
  await expect(page.locator("#network-status")).toHaveText("Fitting");
  await page.clock.runFor(1000);
  expect(await positions()).not.toEqual(randomized);
  await page.locator("#network-randomize").click();
  const interrupted = await curve();
  await page.clock.runFor(3000);
  expect(await curve()).toBe(interrupted);
  await expect(page.locator("#network-status")).toHaveText("Randomized");
  await page.locator("#network-fit").click();
  await expect(page.locator("#network-status")).toHaveText("Fitting");
  await page.clock.runFor(2500);
  await expect(page.locator("#network-status")).toHaveText("Fitted");
  await expect(page.locator("#approx-error")).toContainText(
    "8 sigmoid neurons",
  );
});

test("network fit respects reduced motion and fits on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator('[data-approx="fit"]').click();
  await page.locator("#network-fit").click();
  await expect(page.locator("#network-status")).toHaveText("Fitted");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("endpoint construction fits entered functions with 4, 8, 12, and 16 neurons", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator('[data-approx="fit"]').click();
  await page
    .locator("#network-function")
    .fill("x => { return Math.sin(x) + 2; }");
  for (const n of [4, 8, 12, 16]) {
    await page.locator("#network-count").selectOption(String(n));
    await page.locator("#network-fit").click();
    await expect(page.locator("#network-status")).toHaveText("Fitted");
    await expect(page.locator(".network-unit")).toHaveCount(n);
    await expect(page.locator("#network-unit option")).toHaveCount(n);
    await expect(page.locator("#network-bias")).toHaveText("2.000");
    const weights = await page
      .locator('.network-edge[data-kind="output"]')
      .evaluateAll((nodes) =>
        nodes.map((node) => Number(node.getAttribute("data-weight"))),
      );
    for (let j = 0; j < n; j++) {
      expect(weights[j]).toBeCloseTo(
        Math.sin((j + 1) / n) - Math.sin(j / n),
        12,
      );
    }
    await page.locator("#network-unit").selectOption({ value: String(n - 1) });
    await expect(page.locator("#network-a")).toHaveText((12 * n).toFixed(3));
    await expect(page.locator("#network-b")).toHaveText(
      (-12 * (n - 0.5)).toFixed(3),
    );
    expect(
      Number(await page.locator("#approx-chart").getAttribute("data-y-max")),
    ).toBeGreaterThan(2.84);
    expect(await page.locator("#sigmoid-sum").getAttribute("d")).not.toMatch(
      /NaN|Infinity/,
    );
  }
  await page.locator("#network-count").selectOption("4");
  await expect(page.locator("#network-unit")).toHaveValue("3");
  await page.locator("#network-function").fill("x => -3");
  await page.locator("#network-fit").click();
  await expect(page.locator("#network-status")).toHaveText("Fitted");
  await expect(page.locator("#network-bias")).toHaveText("-3.000");
  await expect(page.locator("#approx-error")).toContainText("0.0000");
});

test("invalid and nonterminating functions preserve the last plot and allow recovery", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator('[data-approx="fit"]').click();
  await page.locator("#network-function").fill("x => x");
  await page.locator("#network-fit").click();
  await expect(page.locator("#network-status")).toHaveText("Fitted");
  const before = await page.locator("#sigmoid-sum").getAttribute("d");
  for (const source of [
    "x => (",
    "x => 1 / (x - 0.5)",
    "x => 'text'",
    "x => { throw new Error('oops'); }",
    "x => { while (true) {} }",
  ]) {
    await page.locator("#network-function").fill(source);
    await page.locator("#network-fit").click();
    await expect(page.locator("#network-function-error")).not.toBeEmpty();
    await expect(page.locator("#network-fit")).toBeEnabled();
    expect(await page.locator("#sigmoid-sum").getAttribute("d")).toBe(before);
  }
  await page.locator("#network-function").fill("x => x * x");
  await page.locator("#network-fit").click();
  await expect(page.locator("#network-status")).toHaveText("Fitted");
  await expect(page.locator("#network-function-error")).toBeEmpty();
  expect(await page.locator("#sigmoid-sum").getAttribute("d")).not.toBe(before);
});

test("tape plot uses encoded coordinates and keeps 30 fading positions", async ({
  page,
}, info) => {
  const current = () =>
    page.locator("#tape-current-point").evaluate((el) => ({
      x: Number(el.getAttribute("data-x")),
      y: Number(el.getAttribute("data-y")),
    }));
  expect(await current()).toEqual({ x: 0, y: 0.4892578125 });
  await page.locator('[data-tape="left"]').click();
  expect(await current()).toEqual({ x: 0, y: 0.372314453125 });
  await page.locator('[data-tape="right"]').click();
  expect(await current()).toEqual({ x: 0.25, y: 0.4892578125 });
  await page.locator('[data-tape="write"]').click();
  expect(await current()).toEqual({ x: 0.25, y: 0.9892578125 });
  await page.evaluate(() => {
    for (let i = 0; i < 40; i++)
      (
        document.querySelector(
          `[data-tape="${i % 2 ? "right" : "left"}"]`,
        ) as HTMLButtonElement
      ).click();
  });
  await expect(page.locator(".tape-trail-point")).toHaveCount(30);
  await expect(page.locator(".tape-trail-segment")).toHaveCount(29);
  const opacities = await page
    .locator(".tape-trail-point")
    .evaluateAll((els) => els.map((el) => Number(el.getAttribute("opacity"))));
  expect(opacities.every((n, i) => i === 0 || n > opacities[i - 1])).toBe(true);
  await page
    .locator("#computation")
    .screenshot({ path: info.outputPath("tape-trail.png") });
  await page.locator("#machine-reset").click();
  await expect(page.locator(".tape-trail-point")).toHaveCount(1);
  expect(await current()).toEqual({ x: 0, y: 0.4892578125 });
});

test("language models introduce softmax before code and explain temperature as sampling", async ({
  page,
}) => {
  await expect(
    page.locator('main > section[data-name="Language and Intelligence"]'),
  ).toHaveCount(1);
  await expect(
    page.locator("#language .programming-reasons article"),
  ).toHaveCount(3);
  const ids = await page
    .locator("main > section")
    .evaluateAll((els) => els.map((el) => el.id));
  expect(
    ids.slice(ids.indexOf("computation"), ids.indexOf("section-3")),
  ).toEqual(["computation", "language-models", "language"]);
  await expect(page.locator("#softmax-mode")).toHaveText("Softmax(z) · T = 1");
  const probability = () =>
    page.locator(".prob-row").first().locator("span").last().textContent();
  const baseline = await probability();
  await expect(page.locator("#temperature")).toBeHidden();
  await page.locator(".language-details summary").click();
  await expect(page.locator("#temperature")).toBeVisible();
  await page.locator("#temperature").evaluate((el) => {
    (el as HTMLInputElement).value = "0.2";
    el.dispatchEvent(new Event("input"));
  });
  expect(parseFloat((await probability())!)).toBeGreaterThan(
    parseFloat(baseline!),
  );
  await expect(page.locator("#softmax-mode")).toHaveText(
    "Softmax(z / T) · T = 0.2",
  );
  await page.locator("#temperature-reset").click();
  expect(await probability()).toBe(baseline);
  await page.locator("#sample").click();
  await expect(page.locator("#sampled")).toHaveText(/^(return|if|raise|pass)$/);
  await expect(page.locator("#language-models .katex-error")).toHaveCount(0);
});

test("practical history exposes the API progression and ends with the title", async ({
  page,
}) => {
  const ids = await page
    .locator("main > section")
    .evaluateAll((els) => els.map((el) => el.id));
  expect(ids.slice(ids.indexOf("engineering"))).toEqual([
    "engineering",
    "interfaces",
    "structured-actions",
    "agents",
    "useful-work",
    "protostar",
    "protostar-projects",
    "ending",
  ]);
  await expect(page.locator("#engineering .qa-answer strong")).toHaveText(
    await page.locator("#engineering .qa-context mark").innerText(),
  );
  await expect(
    page.locator("#engineering .chatbot-states .current"),
  ).toHaveText("ASK_DATE");
  await expect(page.locator("#interfaces .api-chronology")).toHaveCount(0);
  await expect(
    page.locator("#interfaces .bottom-note, #structured-actions .bottom-note"),
  ).toHaveCount(0);
  await expect(page.locator("#interfaces")).toContainText("Chat Completions");
  await expect(page.locator("#structured-actions")).toContainText(
    "Structured Outputs",
  );
  await expect(page.locator("#agents")).toContainText("Responses");
  await expect(page.locator("#useful-work")).toContainText(
    "Progressive disclosure",
  );
  await expect(page.locator("#agents details")).toHaveCount(0);
  await page.locator("#contents").click();
  await page.locator('#menu-list a[href="#ending"]').click();
  await expect(page).toHaveURL(/#ending$/);
  await expect(page.locator("#ending")).toContainText(
    "AI is finally working for me",
  );
});

test("ELIZA uses visible rules and treats input as text", async ({ page }) => {
  await page.locator('[data-event="2"]').click();
  await expect(page.locator("#eliza-demo")).toBeVisible();
  const replies = [
    "Why do you need your friends?",
    "How do you feel when you don't have your friends?",
    "What makes your friends important to you?",
  ];
  const fallbacks = [
    "How are you feeling? Try starting with “I feel…”.",
    "Tell me about something you want. Try “I want…”.",
    "What do you need right now? Try “I need…”.",
  ];
  for (let choice = 0; choice < 3; choice++) {
    await page.evaluate(
      (value) => {
        Math.random = () => value;
      },
      (choice + 0.5) / 3,
    );
    await page.locator("#eliza-input").fill("I need my friends");
    await page.locator("#eliza-form button[type=submit]").click();
    await expect(page.locator("#eliza-log p").last()).toHaveText(
      `ELIZA: ${replies[choice]}`,
    );
    await expect(page.locator("#eliza-rule")).toContainText("I need");
    await page.locator("#eliza-input").fill("something unmatched");
    await page.locator("#eliza-form button[type=submit]").click();
    await expect(page.locator("#eliza-log p").last()).toHaveText(
      `ELIZA: ${fallbacks[choice]}`,
    );
    await expect(page.locator("#eliza-rule")).toContainText("Fallback");
    await expect(page.locator("#eliza-rules")).toContainText(fallbacks[choice]);
  }
  await page.locator("#eliza-input").fill("I need my friends");
  await page.locator("#eliza-form button[type=submit]").click();
  await expect(page.locator("#eliza-rule")).toContainText("I need");
  await page.locator("#eliza-input").fill('<img src=x onerror="alert(1)">');
  await page.locator("#eliza-form button[type=submit]").click();
  await expect(page.locator("#eliza-log img")).toHaveCount(0);
  await expect(page.locator("#eliza-rule")).toContainText("Fallback");
  await page.locator("#eliza-reset").click();
  await expect(page.locator("#eliza-log")).toBeEmpty();
});

test("ReLU controller implements all four transitions and feeds tape input back", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const cases = [
    ["A", "0", "B, write 1, move right."],
    ["A", "1", "A, write 0, move left."],
    ["B", "0", "A, write 0, move right."],
    ["B", "1", "B, write 1, move left."],
  ];
  for (const [i, [state, bit, expected]] of cases.entries()) {
    await page.locator("#machine-state").selectOption(state);
    await page.locator("#machine-bit").selectOption(bit);
    await expect(page.locator("#machine-result")).toHaveText(
      `${state} / ${bit} → ${expected}`,
    );
    await expect(page.locator(`[data-rule="${i}"]`)).toHaveClass("active-rule");
    await expect(page.locator(".active-rule")).toHaveCount(1);
  }
  await page.locator("#machine-state").selectOption("A");
  await page.locator("#machine-bit").selectOption("0");
  await page.locator("#machine-step").click();
  await expect(page.locator("#machine-state")).toHaveValue("B");
  await expect(page.locator("#machine-bit")).toHaveValue("1");
  await expect(page.locator("#machine-head-position")).toHaveText("1");
  await expect(
    page.locator('.machine-cell[data-position="0"]'),
  ).toHaveAttribute("data-bit", "1");
});

test("machine animates read, ReLU, output, write, and movement before feeding back", async ({
  page,
}) => {
  await page.clock.install();
  await page.locator("#machine-step").click();
  await expect(page.locator("#machine-demo")).toHaveAttribute(
    "data-phase",
    "read",
  );
  await expect(page.locator("#machine-step")).toBeDisabled();
  await expect(page.locator('[data-tape="right"]')).toBeDisabled();
  await expect(page.locator(".tape-trail-point")).toHaveCount(1);
  await expect(page.locator(".machine-transition.selected")).toHaveAttribute(
    "data-transition",
    "0",
  );
  await page.clock.runFor(550);
  await expect(page.locator("#machine-demo")).toHaveAttribute(
    "data-phase",
    "hidden",
  );
  await page.clock.runFor(550);
  await expect(page.locator("#machine-demo")).toHaveAttribute(
    "data-phase",
    "output",
  );
  await expect(page.locator("#machine-progress")).toContainText(
    "Output = (0, 1, 1, 1)",
  );
  await page.clock.runFor(550);
  await expect(page.locator("#machine-demo")).toHaveAttribute(
    "data-phase",
    "write",
  );
  await expect(
    page.locator('.machine-cell[data-position="0"]'),
  ).toHaveAttribute("data-bit", "1");
  await expect(page.locator("#machine-state")).toHaveValue("A");
  await expect(page.locator(".tape-trail-point")).toHaveCount(2);
  await expect(page.locator("#tape-current-point")).toHaveAttribute(
    "data-x",
    "0",
  );
  await expect(page.locator("#tape-current-point")).toHaveAttribute(
    "data-y",
    "0.9892578125",
  );
  await expect(page.locator(".tape-trail-point").last()).toHaveAttribute(
    "data-event",
    "write",
  );
  await page.clock.runFor(550);
  await expect(page.locator("#machine-demo")).toHaveAttribute(
    "data-phase",
    "move",
  );
  await page.clock.runFor(550);
  await expect(page.locator("#machine-demo")).toHaveAttribute(
    "data-phase",
    "ready",
  );
  await expect(page.locator("#machine-state")).toHaveValue("B");
  await expect(page.locator("#machine-bit")).toHaveValue("1");
  await expect(page.locator("#machine-head-position")).toHaveText("1");
  await expect(page.locator("#machine-step-count")).toHaveText("1");
  await expect(page.locator(".tape-trail-point")).toHaveCount(3);
  await expect(page.locator("#tape-current-point")).toHaveAttribute(
    "data-x",
    "0.75",
  );
  await expect(page.locator("#tape-current-point")).toHaveAttribute(
    "data-y",
    "0.95703125",
  );
  await expect(page.locator(".tape-trail-point").last()).toHaveAttribute(
    "data-event",
    "move",
  );
  await expect(page.locator("#machine-progress")).toContainText(
    "New input: B / 1",
  );
  await page.locator("#machine-step").click();
  await page.clock.runFor(2750);
  await expect(page.locator("#machine-head-position")).toHaveText("0");
  await page.locator("#machine-step").click();
  await page.clock.runFor(2750);
  await expect(page.locator("#machine-head-position")).toHaveText("-1");
  await expect(page.locator("#machine-bit")).toHaveValue("0");
  await page.locator("#machine-step").click();
  await page.clock.runFor(1800);
  await page.locator("#machine-reset").click();
  await page.clock.runFor(5000);
  await expect(page.locator("#machine-demo")).toHaveAttribute(
    "data-phase",
    "ready",
  );
  await expect(page.locator("#machine-head-position")).toHaveText("0");
  await expect(page.locator("#machine-step-count")).toHaveText("0");
  await expect(page.locator(".tape-trail-point")).toHaveCount(1);
  await expect(page.locator("#tape-current-point")).toHaveAttribute(
    "data-x",
    "0",
  );
  await expect(page.locator("#tape-current-point")).toHaveAttribute(
    "data-y",
    "0.4892578125",
  );
  await expect(page.locator("#machine-state")).toHaveValue("A");
  await expect(page.locator("#machine-bit")).toHaveValue("0");
  await expect(
    page.locator('.machine-cell[data-position="0"]'),
  ).toHaveAttribute("data-bit", "0");
  await expect(page.locator("#machine-step")).toBeEnabled();
});
