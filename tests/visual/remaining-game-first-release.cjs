const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { chromium } = require("playwright");
const { startStaticServer } = require("./capture-routes.cjs");
const root = path.resolve(__dirname, "../..");
const games = [
  ["pong", "Pong"],
  ["breakout", "Breakout"],
  ["dodge", "Astro Dodge"],
];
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
  await page.locator("#stage canvas").waitFor({ state: "visible" });
  return page;
}
test("remaining games expose touch-first world state and direct play", async () => {
  const server = await startStaticServer(root),
    browser = await chromium.launch({ headless: true });
  try {
    for (const [key, title] of games) {
      const page = await open(browser, server.baseURL, key),
        canvas = page.locator("#stage canvas");
      assert.equal(await page.locator("h1").textContent(), title);
      assert.equal(
        await canvas.getAttribute("data-world"),
        key === "dodge" ? "astro-dodge" : key,
      );
      const intrinsic = await canvas.evaluate(
        (node) => node.height / node.width,
      );
      assert.ok(
        intrinsic >= 2,
        `${key} uses a tall mobile field: ${intrinsic.toFixed(2)}`,
      );
      assert.equal(
        await page
          .locator("#records")
          .evaluate((node) => getComputedStyle(node).display),
        "none",
      );
      const help = await page.locator("#hint").textContent();
      assert.match(
        help,
        key === "pong" ? /Mantené/ : /Arrastrá/,
        `${key} touch copy`,
      );
      await page.close();
    }
    const pong = await open(browser, server.baseURL, "pong"),
      pc = pong.locator("#stage canvas"),
      py = Number(await pc.getAttribute("data-player-y"));
    await pong
      .getByRole("button", { name: "Mover abajo" })
      .click({ delay: 220 });
    assert.ok(Number(await pc.getAttribute("data-player-y")) > py + 12);
    assert.match(
      await pong.locator("#status").textContent(),
      /Saque|Golpe|Punto/,
    );
    await pong.close();
    const breakout = await open(browser, server.baseURL, "breakout"),
      bc = breakout.locator("#stage canvas");
    assert.equal(await bc.getAttribute("data-ball-state"), "ready");
    assert.equal(await bc.getAttribute("data-lives"), "3");
    assert.equal(await bc.getAttribute("data-remaining"), "45");
    const bb = await bc.boundingBox();
    await breakout.touchscreen.tap(
      bb.x + bb.width * 0.82,
      bb.y + bb.height * 0.88,
    );
    await breakout.waitForFunction(
      () =>
        document.querySelector("#stage canvas").dataset.ballState === "live",
    );
    assert.ok(Number(await bc.getAttribute("data-paddle-x")) > 250);
    assert.match(
      await breakout.locator("#status").textContent(),
      /Pelota en juego|Bloques/,
    );
    await breakout.close();
    const rulePage = await open(browser, server.baseURL, "dodge");
    const rule = await rulePage.evaluate(() =>
      window.arcadeMotionRules?.resolveDodgeFrame(
        186,
        [
          { x: 180, y: 800, s: 36 },
          { x: 180, y: 920, s: 36 },
        ],
        860,
      ),
    );
    assert.deepEqual(
      rule,
      { collision: true, nearMiss: false },
      "collision wins over near-miss feedback",
    );
    await rulePage.close();
    const dodge = await open(browser, server.baseURL, "dodge"),
      dc = dodge.locator("#stage canvas");
    assert.ok(Number(await dc.getAttribute("data-hazards")) >= 3);
    const db = await dc.boundingBox(),
      sx = Number(await dc.getAttribute("data-ship-x"));
    await dodge.touchscreen.tap(
      db.x + db.width * 0.78,
      db.y + db.height * 0.82,
    );
    await dodge.waitForTimeout(80);
    const moved = Number(await dc.getAttribute("data-ship-x"));
    assert.ok(moved > sx + 30);
    await dodge
      .getByRole("button", { name: "Mover izquierda" })
      .click({ delay: 180 });
    assert.ok(Number(await dc.getAttribute("data-ship-x")) < moved);
    assert.match(
      await dodge.locator("#status").textContent(),
      /Corredor|Virando|Casi|Impacto/,
    );
    await dodge.close();
  } finally {
    await browser.close();
    await server.close();
  }
});
test("remaining fields dominate required portraits and short landscape", async () => {
  const server = await startStaticServer(root),
    browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [
      { width: 320, height: 844 },
      { width: 390, height: 844 },
      { width: 592, height: 1280 },
      { width: 844, height: 390 },
    ])
      for (const [key] of games) {
        const page = await open(browser, server.baseURL, key, viewport);
        const r = await page.evaluate(() => {
            const box = (s) =>
              document.querySelector(s).getBoundingClientRect().toJSON();
            return {
              stage: box(".game-first-stage"),
              canvas: box("#stage canvas"),
              controls: box(".game-first-controls"),
              w: innerWidth,
              h: innerHeight,
              scroll: document.documentElement.scrollWidth,
            };
          }),
          label = `${key} ${viewport.width}x${viewport.height}`;
        assert.equal(r.scroll, r.w, label);
        assert.ok(
          r.canvas.width >= 180 && r.canvas.height >= 250,
          `${label} field ${JSON.stringify(r.canvas)}`,
        );
        const utilization =
          (r.canvas.width * r.canvas.height) / (r.stage.width * r.stage.height);
        if (viewport.height > 430)
          assert.ok(
            utilization >= 0.78,
            `${label} playable utilization ${utilization.toFixed(2)}`,
          );
        else
          assert.ok(
            r.canvas.height >= r.stage.height * 0.85,
            `${label} landscape height`,
          );
        assert.ok(
          r.canvas.bottom <= r.stage.bottom + 1 &&
            r.canvas.right <= r.stage.right + 1,
          `${label} clipping ${JSON.stringify(r)}`,
        );
        assert.ok(r.controls.bottom <= r.h + 1, `${label} controls`);
        await page.close();
      }
  } finally {
    await browser.close();
    await server.close();
  }
});
