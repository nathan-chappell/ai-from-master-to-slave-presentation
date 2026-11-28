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
  await expect(page.locator("main > section")).toHaveCount(18);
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
  await expect(page.locator(".network-unit")).toHaveCount(10);
  await expect(page.locator("#logistic-demo")).toBeHidden();
  await expect(page.locator(".theorem")).toBeVisible();
  await expect(page.locator("#sigmoid-sum")).toBeVisible();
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
  await expect(page.locator("#approx-error")).toContainText("0.0219");
  await page.locator("#network-unit").selectOption({ value: "4" });
  await expect(page.locator("#network-c")).toHaveText("-0.685");
  // The plotted value at x=0.5 agrees with the network's displayed parameters.
  const output = await page.locator("#sigmoid-sum").getAttribute("d");
  const coords = output!.match(/[ML][^ML]+/g)!;
  const y = Number(coords[600].trim().split(" ")[1]);
  expect((279 - y) / 212).toBeCloseTo(0.534692, 4);
  await page.locator("#network-reset").click();
  expect(await curve()).not.toBe(initial);
  await expect(page.locator("#network-status")).toHaveText("Ready");
  await page.locator("#network-fit").click();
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
  await expect(page.locator(".network-edge-label")).toHaveCount(20);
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
      0.6 + Math.abs(edge.weight) * (edge.kind === "input" ? 0.15 : 4),
    );
    expect(edge.arrow).toContain("network-arrow-");
  }
  await page.locator("#network-unit").selectOption({ value: "8" });
  expect(await widths()).toEqual(edges);
  await page.locator("#network-fit").click();
  await page.clock.runFor(1000);
  expect(await positions()).not.toEqual(randomized);
  await page.locator("#network-randomize").click();
  const interrupted = await curve();
  await page.clock.runFor(3000);
  expect(await curve()).toBe(interrupted);
  await expect(page.locator("#network-status")).toHaveText("Randomized");
  await page.locator("#network-fit").click();
  await page.clock.runFor(2500);
  await expect(page.locator("#network-status")).toHaveText("Fitted");
  await expect(page.locator("#approx-error")).toContainText("0.0219");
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

test("tape plot uses encoded coordinates and keeps 30 fading positions", async ({
  page,
}, info) => {
  const current = () =>
    page.locator("#tape-current-point").evaluate((el) => ({
      x: Number(el.getAttribute("data-x")),
      y: Number(el.getAttribute("data-y")),
    }));
  expect(await current()).toEqual({ x: 0.8125, y: 0.953125 });
  await page.locator('[data-tape="left"]').click();
  expect(await current()).toEqual({ x: 0.25, y: 0.98828125 });
  await page.locator('[data-tape="right"]').click();
  expect(await current()).toEqual({ x: 0.8125, y: 0.953125 });
  await page.locator('[data-tape="write"]').click();
  expect(await current()).toEqual({ x: 0.8125, y: 0.453125 });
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
  await page.locator('[data-tape="reset"]').click();
  await expect(page.locator(".tape-trail-point")).toHaveCount(1);
  expect(await current()).toEqual({ x: 0.8125, y: 0.953125 });
});

test("language models introduce softmax before code and explain temperature as sampling", async ({
  page,
}) => {
  await expect(
    page.locator('main > section[data-name="Why programming?"]'),
  ).toHaveCount(1);
  await expect(
    page.locator("#language .programming-reasons article"),
  ).toHaveCount(2);
  const ids = await page
    .locator("main > section")
    .evaluateAll((els) => els.map((el) => el.id));
  expect(ids.slice(6, 10)).toEqual([
    "computation",
    "language-models",
    "language",
    "post-training",
  ]);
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
  expect(ids.slice(10)).toEqual([
    "engineering",
    "interfaces",
    "structured-actions",
    "agents",
    "useful-work",
    "protostar",
    "protostar-projects",
    "ending",
  ]);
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
  await page.locator("#eliza-input").fill("I need my friends");
  await page.locator("#eliza-form button[type=submit]").click();
  await expect(page.locator("#eliza-log")).toContainText(
    "Why do you need your friends?",
  );
  await expect(page.locator("#eliza-rule")).toContainText("I need");
  await page.locator("#eliza-input").fill('<img src=x onerror="alert(1)">');
  await page.locator("#eliza-form button[type=submit]").click();
  await expect(page.locator("#eliza-log img")).toHaveCount(0);
  await expect(page.locator("#eliza-rule")).toContainText("Fallback");
  await page.locator("#eliza-reset").click();
  await expect(page.locator("#eliza-log")).toBeEmpty();
});

test("ReLU controller implements all four transitions and feeds state back", async ({
  page,
}) => {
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
  await expect(page.locator("#machine-bit")).toHaveValue("0");
});
