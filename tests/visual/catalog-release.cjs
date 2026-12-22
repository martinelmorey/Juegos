const test = require("node:test"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright"),
  { startStaticServer } = require("./capture-routes.cjs"),
  { routes } = require("./routes");
test("catalog has exactly the playable routes, category filters and launch link", async () => {
  const b = await chromium.launch(),
    s = await startStaticServer();
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 568 } });
    await p.goto(s.baseURL);
    assert.deepEqual(
      (
        await p.locator(".cards a").evaluateAll((as) => as.map((a) => a.href))
      ).sort(),
      routes
        .slice(1)
        .map((r) => s.baseURL + r.path)
        .sort(),
    );
    await p.getByText("Reflejos", { exact: true }).click();
    assert.equal(await p.locator(".cards a:visible").count(), 4);
    await p.click("#random");
    await p.waitForURL(/game.html/);
    await p.waitForSelector("#stage > *");
  } finally {
    await b.close();
    await s.close();
  }
});
test("production does not redirect games", () =>
  assert.equal(require("../../vercel.json").redirects?.length || 0, 0));
test("fixed clock handles 30,60,120 Hz identically and caps background gaps", () => {
  const clock = require("node:vm").runInNewContext(
    require("node:fs").readFileSync("clock.js", "utf8") + ";fixedClock",
  );
  for (const hz of [30, 60, 120]) {
    let steps = 0;
    const advance = clock(() => steps++);
    for (let i = 0; i <= hz; i++) advance((i * 1000) / hz);
    assert.equal(steps, 60);
    advance(90000);
    assert.equal(steps, 66);
  }
});
test("finished score survives HUD changes, saves offline and resets for a new run", async () => {
  const b = await chromium.launch(),
    s = await startStaticServer();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(5000);
    // Keep the second fruit off the straight path to the wall.
    await p.addInitScript(() => {
      if (location.search === "?game=snake") Math.random = () => 0;
    });
    await p.goto(s.baseURL + "/game.html?game=snake");
    await p.waitForSelector("#records-toggle");
    await p.evaluate(
      () => (document.querySelector("#score").textContent = "999"),
    );
    await p.click("#records-toggle");
    await p.fill("#player-name", "QA");
    await p.click("#save-score");
    await p.getByText(/Récord local/).waitFor();
    assert.equal(await p.evaluate(() => ArcadeScores.personal("snake")), 1);
    await p.click("#records-close");
    await p.click("#restart");
    assert.equal(await p.evaluate(() => !!ArcadeScores.current.done), false);
    await p.goto(s.baseURL + "/rem-runner/");
    await p.click("#game");
    await p.waitForFunction(
      () => document.querySelector("#game").width === 540,
    );
    assert.match(await p.locator("#level-label").textContent(), /01/);
    await p.click("#pause");
    assert.equal(await p.locator("#pause").textContent(), "Continuar");
  } finally {
    await b.close();
    await s.close();
  }
});
test("mobile actions stay visible and touch-sized on short screens in both orientations", async () => {
  const browser = await chromium.launch();
  const server = await startStaticServer();
  try {
    const p = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      reducedMotion: "reduce",
    });
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [667, 375],
    ]) {
      await p.setViewportSize({ width, height });
      for (const route of routes.slice(1)) {
        await p.goto(server.baseURL + route.path);
        const errors = await p.evaluate(() => {
          const bar = document
            .querySelector(".game-first-bar")
            .getBoundingClientRect();
          const issues = [];
          for (const node of document.querySelectorAll(
            ".game-first-bar a,.game-first-bar button,#stage button,.controls button,.mobile-controls button",
          )) {
            if (node.hidden || node.closest("[hidden]")) continue;
            const r = node.getBoundingClientRect(),
              parent = node.closest(".game-first-bar")
                ? bar
                : node.closest("#stage")?.getBoundingClientRect() || {
                    top: 0,
                    bottom: innerHeight,
                    left: 0,
                    right: innerWidth,
                  };
            if (
              r.width < 43.99 ||
              r.height < 43.99 ||
              r.top < parent.top - 1 ||
              r.left < parent.left - 1 ||
              r.bottom > parent.bottom + 1 ||
              r.right > parent.right + 1
            )
              issues.push([
                node.id || node.className,
                Math.round(r.x),
                Math.round(r.y),
                Math.round(r.width),
                Math.round(r.height),
              ]);
          }
          return issues;
        });
        assert.deepEqual(
          errors,
          [],
          `${route.name} ${width}x${height} ${JSON.stringify(errors)}`,
        );
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
});
