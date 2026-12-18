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
