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
test("board games expose mechanic-specific direct touch state", async () => {
  const server = await startStaticServer(root),
    browser = await chromium.launch({ headless: true });
  try {
    const memory = await open(browser, server.baseURL, "memory");
    const card = memory.locator(".memory-card").first();
    assert.match(await card.getAttribute("aria-label"), /Carta 1.*oculta/);
    await card.click();
    assert.equal(await card.getAttribute("data-state"), "selected");
    assert.match(
      await memory.locator("#status").textContent(),
      /Elegí otra carta/,
    );
    await memory.close();
    const merge = await open(browser, server.baseURL, "merge");
    assert.match(await merge.locator("#hint").textContent(), /Deslizá/);
    const grid = merge.locator(".merge-grid"),
      box = await grid.boundingBox();
    await merge.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5);
    await merge.mouse.down();
    await merge.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5, {
      steps: 5,
    });
    await merge.mouse.up();
    assert.equal(await grid.getAttribute("data-last-input"), "swipe");
    await merge.close();
    const connect = await open(browser, server.baseURL, "connect", {
      width: 320,
      height: 844,
    });
    assert.equal(
      await connect
        .locator("h1")
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
      true,
      "Connect 4 title remains visible",
    );
    assert.equal(
      await connect
        .locator("#status")
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
      true,
      "Connect 4 state remains visible",
    );
    assert.equal(await connect.locator(".connect-drop").count(), 7);
    assert.equal(
      await connect.locator(".connect-drop").first().getAttribute("aria-label"),
      "Soltar ficha en columna 1",
    );
    await connect.locator(".connect-drop").first().click();
    assert.match(
      await connect.locator("#status").textContent(),
      /CPU pensando/,
    );
    await connect.close();
    const tic = await open(browser, server.baseURL, "tic", {
      width: 320,
      height: 844,
    });
    assert.equal(await tic.locator("h1").textContent(), "3 en raya");
    assert.equal(
      await tic
        .locator("h1")
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
      true,
      "3 en raya title remains visible",
    );
    assert.equal(
      await tic
        .locator("#status")
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
      true,
      "3 en raya state remains visible",
    );
    assert.equal(
      await tic.locator(".tic-grid").getAttribute("data-player"),
      "x",
    );
    assert.match(
      await tic.locator(".tic-cell").first().getAttribute("aria-label"),
      /Casilla 1.*vacía/,
    );
    await tic.locator(".tic-cell").first().click();
    assert.equal(
      await tic.locator(".tic-grid").getAttribute("data-player"),
      "cpu",
    );
    await tic.close();
  } finally {
    await browser.close();
    await server.close();
  }
});
test("board rules cover every line and direct boards scale on tablet", async () => {
  const server = await startStaticServer(root),
    browser = await chromium.launch({ headless: true });
  try {
    const page = await open(browser, server.baseURL, "tic");
    const rules = await page.evaluate(() => window.arcadeBoardRules);
    assert.ok(rules);
    for (const line of [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ]) {
      const board = Array(9).fill(0);
      line.forEach((i) => (board[i] = 1));
      assert.deepEqual(
        await page.evaluate(
          ([b, p]) => window.arcadeBoardRules.ticWinningLine(b, p),
          [board, 1],
        ),
        line,
      );
    }
    for (const line of [
      [35, 36, 37, 38],
      [0, 7, 14, 21],
      [0, 8, 16, 24],
      [3, 9, 15, 21],
    ]) {
      const board = Array(42).fill(0);
      line.forEach((i) => (board[i] = 2));
      assert.deepEqual(
        (
          await page.evaluate(
            ([b, p]) => window.arcadeBoardRules.connectWinningLine(b, p),
            [board, 2],
          )
        ).toSorted((a, b) => a - b),
        line.toSorted((a, b) => a - b),
      );
    }
    await page.close();
    for (const [key, selector, min] of [
      ["memory", ".memory-grid", 430],
      ["merge", ".merge-grid", 430],
      ["connect", ".connect-wrap", 500],
      ["tic", ".tic-grid", 430],
    ]) {
      const p = await open(browser, server.baseURL, key, {
          width: 592,
          height: 1280,
        }),
        r = await p.locator(selector).boundingBox();
      assert.ok(r.width >= min, `${key} tablet width ${r.width}`);
      assert.ok(r.y + r.height <= 1200, `${key} board remains with controls`);
      await p.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
});
