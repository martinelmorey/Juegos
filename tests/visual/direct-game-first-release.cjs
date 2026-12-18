const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { chromium } = require("playwright");
const { startStaticServer } = require("./capture-routes.cjs");
const root = path.resolve(__dirname, "../..");
async function open(
  browser,
  baseURL,
  key,
  viewport = { width: 390, height: 844 },
) {
  const page = await browser.newPage({
    viewport,
    hasTouch: true,
    isMobile: true,
  });
  const response = await page.goto(`${baseURL}/game.html?game=${key}`, {
    waitUntil: "domcontentloaded",
  });
  assert.equal(response.status(), 200, key);
  await page.locator("#stage>*").first().waitFor({ state: "visible" });
  return page;
}
test("direct minigames expose explicit touch phases and feedback", async () => {
  const server = await startStaticServer(root),
    browser = await chromium.launch({ headless: true });
  try {
    const fast = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    await fast.addInitScript(() => {
      const native = setInterval;
      window.setInterval = (fn, ms, ...args) =>
        native(fn, Math.min(ms, 5), ...args);
    });
    await fast.goto(`${server.baseURL}/game.html?game=whack`, {
      waitUntil: "domcontentloaded",
    });
    await fast.waitForFunction(() =>
      document.body.classList.contains("game-over"),
    );
    assert.equal(await fast.locator(".hole:not([disabled])").count(), 0);
    assert.equal(
      await fast.locator('.hole[aria-label^="Golpear píxel"]').count(),
      0,
    );
    await fast.close();
    const whack = await open(browser, server.baseURL, "whack");
    const holes = whack.locator(".hole");
    assert.equal(await holes.count(), 9);
    await whack.waitForFunction(
      () =>
        document.querySelectorAll('.hole[data-state="target"]').length === 1,
    );
    const target = whack.locator('.hole[data-state="target"]');
    assert.match(await target.getAttribute("aria-label"), /Golpear píxel/);
    await target.click();
    assert.equal(
      await whack.locator(".whack-grid").getAttribute("data-hits"),
      "1",
    );
    await whack.close();
    const reaction = await open(browser, server.baseURL, "reaction");
    const surface = reaction.locator(".reaction-box");
    assert.equal(await surface.getAttribute("data-state"), "waiting");
    assert.equal(await surface.getAttribute("aria-live"), "polite");
    await surface.click();
    assert.equal(await surface.getAttribute("data-state"), "early");
    assert.match(await reaction.locator("#status").textContent(), /Muy pronto/);
    await reaction.close();
    const simon = await open(browser, server.baseURL, "simon");
    await simon.getByRole("button", { name: "Jugar", exact: true }).click();
    assert.equal(
      await simon.locator(".simon-wrap").getAttribute("data-phase"),
      "watch",
    );
    assert.match(await simon.locator("#status").textContent(), /MIRÁ/);
    for (const disabled of await simon
      .locator(".simon-pad")
      .evaluateAll((nodes) => nodes.map((node) => node.disabled)))
      assert.equal(disabled, true);
    await simon.close();
    const rps = await open(browser, server.baseURL, "rps");
    assert.equal(
      await rps.locator(".rps-score").textContent(),
      "VOS 0 — 0 CPU",
    );
    assert.equal(await rps.locator(".rps-choice").count(), 3);
    await rps.locator(".rps-choice").first().click();
    assert.equal(
      await rps.locator(".rps-wrap").getAttribute("data-phase"),
      "reveal",
    );
    assert.match(
      await rps.locator(".rps-result").textContent(),
      /VOS|CPU|EMPATE/,
    );
    await rps.close();
    const math = await open(browser, server.baseURL, "math");
    assert.equal(
      await math.locator(".math-progress").textContent(),
      "Pregunta 1/10",
    );
    assert.equal(
      await math.locator('.math-option[data-correct="true"]').count(),
      1,
    );
    await math.locator('.math-option[data-correct="true"]').click();
    assert.match(await math.locator("#status").textContent(), /Correcto/);
    await math.close();
    const maze = await open(browser, server.baseURL, "maze");
    assert.equal(
      await maze.locator(".maze-progress strong").textContent(),
      "Nivel 1 de 3",
    );
    assert.equal(
      await maze.getByRole("button", { name: "Mover arriba" }).count(),
      1,
    );
    await maze.close();
  } finally {
    await browser.close();
    await server.close();
  }
});
test("direct game surfaces scale at 592px and all visible targets remain touch-safe", async () => {
  const server = await startStaticServer(root),
    browser = await chromium.launch({ headless: true });
  try {
    for (const [key, selector, min] of [
      ["whack", ".whack-grid", 430],
      ["reaction", ".reaction-box", 450],
      ["simon", ".simon-wrap", 450],
      ["rps", ".rps-wrap", 480],
      ["math", ".math-wrap", 450],
      ["maze", "#stage canvas", 480],
    ]) {
      const page = await open(browser, server.baseURL, key, {
        width: 592,
        height: 1280,
      });
      const box = await page.locator(selector).boundingBox();
      assert.ok(box.width >= min, `${key} width ${box.width}`);
      const small = await page.locator("button:visible").evaluateAll((nodes) =>
        nodes
          .filter((n) => {
            const r = n.getBoundingClientRect();
            return r.width < 44 || r.height < 44;
          })
          .map((n) => ({
            text: n.textContent,
            w: n.getBoundingClientRect().width,
            h: n.getBoundingClientRect().height,
          })),
      );
      assert.deepEqual(small, [], `${key} touch targets`);
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
});
