const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startStaticServer } = require("./capture-routes.cjs");
const { routes } = require("./routes");

test("Mobile headers and thumb controls have independent 44px targets with 8px gutters", async () => {
  const browser = await chromium.launch(),
    server = await startStaticServer();
  try {
    const problems = [];
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [390, 844],
      [430, 932],
      [568, 320],
      [844, 390],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
        reducedMotion: "reduce",
      });
      for (const { path, name } of routes.slice(1)) {
        await p.goto(server.baseURL + path);
        await p.evaluate(() => document.fonts.ready);
        const issues = await p.evaluate(() => {
          const errors = [];
          const rect = (e) => e.getBoundingClientRect();
          const header = rect(document.querySelector(".game-first-bar"));
          const targets = (selector) =>
            [...document.querySelectorAll(selector)]
              .map(rect)
              .filter((b) => b.width);
          const actions = targets(".game-first-bar :is(a,button)");
          if (header.left < 11.9 || header.right > innerWidth - 11.9)
            errors.push("edge");
          if (
            actions.some(
              (b) =>
                b.left < header.left - 1 ||
                b.right > header.right + 1 ||
                b.top < header.top - 1 ||
                b.bottom > header.bottom + 1,
            )
          )
            errors.push("header overflow");
          const score = rect(
            document.querySelector(
              ".game-first-score,.game-first-runner-score",
            ),
          );
          const identity = rect(document.querySelector(".game-first-identity"));
          if (score.left - identity.right < 7.9) errors.push("score gap");
          for (const [key, boxes] of [
            ["header", actions],
            ["controls", targets(".mobile-controls button,.controls button")],
          ]) {
            for (const [i, a] of boxes.entries()) {
              if (
                a.width < 43.99 ||
                a.height < 43.99 ||
                a.bottom > innerHeight + 0.1 ||
                a.left < 0 ||
                a.right > innerWidth + 0.1
              )
                errors.push(key + " clipped " + JSON.stringify(a));
              for (const b of boxes.slice(i + 1))
                if (
                  Math.max(
                    a.left - b.right,
                    b.left - a.right,
                    a.top - b.bottom,
                    b.top - a.bottom,
                  ) < 7.9
                )
                  errors.push(key + " gap");
            }
          }
          return [...new Set(errors)];
        });
        if (issues.length)
          problems.push(`${name} ${width}: ${issues.join(", ")}`);
      }
      await p.close();
    }
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    await server.close();
  }
});
