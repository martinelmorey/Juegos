const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startStaticServer } = require("./capture-routes.cjs");

test("Press feedback stays inside its target and clears on cancel", async () => {
  await mobile("snake", async (p) => {
    const button = p.locator(".mobile-controls button").first();
    const rect = await button.boundingBox();
    await p.mouse.move(rect.x + 10, rect.y + 10);
    await p.mouse.down();
    assert.equal(
      await button.evaluate((b) => getComputedStyle(b).outlineStyle),
      "solid",
    );
    await button.dispatchEvent("pointercancel", { pointerId: 1 });
    assert.equal(
      await button.evaluate((b) => b.classList.contains("rem-held")),
      false,
    );
  });
});

test("2048 merges 2-2-2-2 into two fours on consecutive gestures", async () => {
  await mobile("merge", async (p) => {
    const state = await p.evaluate(() => {
      // Start at indices 0,5. Spawn at 14 and 15 as the pieces move up, then down.
      const draws = [0, 0, 0.28, 0, 0.86, 0, 0.99, 0, 0, 0];
      const random = Math.random;
      Math.random = () => draws.shift() ?? 0;
      document.querySelector("#restart").click();
      const key = (direction) =>
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Arrow" + direction }),
        );
      const values = () =>
        [...document.querySelectorAll(".merge-grid [role=gridcell]")]
          .slice(12)
          .map((c) => Number(c.dataset.v));
      key("Up");
      key("Down");
      const before = values();
      key("Left");
      Math.random = random;
      const to = document.querySelector(".merged-tile");
      const ghost = document.querySelector(".merge-source");
      return {
        before,
        after: values(),
        score: document.querySelector("#score").textContent,
        size: [to.offsetWidth, ghost.offsetWidth],
        sources: document.querySelectorAll(".merge-source").length,
      };
    });
    assert.deepEqual(state.before, [2, 2, 2, 2]);
    assert.deepEqual(state.after, [4, 4, 0, 0]);
    assert.equal(state.score, "8");
    assert.equal(state.sources, 4);
    assert.equal(state.size[0], state.size[1]);
    await p.waitForSelector(".merge-source", {
      state: "detached",
      timeout: 1000,
    });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.keyboard.press("ArrowRight");
    assert.equal(await p.locator(".merge-source").count(), 0);
    assert.equal(await p.locator("#score").textContent(), "16");
  });
});

async function mobile(game, run) {
  const b = await chromium.launch(),
    s = await startStaticServer();
  try {
    const p = await b.newPage({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(s.baseURL + "/game.html?game=" + game);
    await p.evaluate(() => document.fonts.ready);
    await run(p);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
    await s.close();
  }
}

test("Connect 4 falls by row and reduced motion skips the drop", async () => {
  await mobile("connect", async (p) => {
    await p.locator(".connect-drop").first().tap();
    const chip = p.locator(".connect-cell.p1");
    assert.equal(
      await chip.evaluate((c) => c.style.getPropertyValue("--fall")),
      "-500%",
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await chip.evaluate((c) => getComputedStyle(c).animationName),
      "none",
    );
  });
});

test("A duel identifies both choices without blocking the next turn", async () => {
  await mobile("rps", async (p) => {
    await p.locator(".rps-choice").first().tap();
    assert.equal(await p.locator(".rps-choice[data-picked]").count(), 1);
    await p.waitForSelector(".rps-wrap[data-phase=ready]");
    assert.equal(await p.locator(".rps-choice[data-picked]").count(), 0);
  });
});

test("Restart clears record effects and repeated wins never stack", async () => {
  await mobile("breakout", async (p) => {
    await p.evaluate(() => localStorage.setItem("arcade-best:breakout", "10"));
    const samples = await p.evaluate(() =>
      Array.from({ length: 5 }, () => {
        ArcadeScores.finish(20, true);
        const result = document.querySelector("#neo-result");
        const before = [
          result.dataset.kind,
          document.querySelectorAll(".neo-pixel").length,
        ];
        document.querySelector("#restart").click();
        return [
          ...before,
          result.hidden,
          document.querySelectorAll(".neo-pixel").length,
        ];
      }),
    );
    for (const sample of samples)
      assert.deepEqual(sample, ["best", 18, true, 0]);
  });
});

test("Math Sprint streak counts first attempts and resets after a mistake", async () => {
  await mobile("math", async (p) => {
    const correct = p.locator(".math-option[data-correct=true]:enabled");
    await correct.tap();
    await correct.tap();
    assert.equal(
      await p.locator(".math-wrap").getAttribute("data-streak"),
      "2",
    );
    await p.locator(".math-option[data-correct=false]:enabled").first().tap();
    assert.equal(
      await p.locator(".math-wrap").getAttribute("data-streak"),
      "0",
    );
  });
});
