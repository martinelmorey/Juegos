const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startStaticServer } = require("./capture-routes.cjs");
async function check(run) {
  const browser = await chromium.launch(),
    server = await startStaticServer();
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    await run(p, server.baseURL);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await server.close();
  }
}
test("Neo: cover art loads, favorites persist and recent links reopen games", () =>
  check(async (p, url) => {
    await p.goto(url);
    assert.equal(
      await p
        .locator(".scene img")
        .evaluateAll((imgs) => imgs.filter((i) => i.naturalWidth > 0).length),
      16,
    );
    const star = p.getByRole("button", { name: "Favorito: Memory" });
    await star.tap();
    await p.reload();
    await p.getByRole("button", { name: "Favoritos", exact: true }).tap();
    assert.equal(await p.locator(".cards a:visible").count(), 1);
    await p.tap(".cards a:visible");
    await p.waitForSelector(".memory-grid");
    await p.tap(".game-first-back");
    await p.waitForSelector("#recent a");
    assert.equal(await p.textContent("#recent a"), "Memory");
    await p.getByRole("button", { name: "Favoritos", exact: true }).tap();
    await star.tap();
    assert.ok(await p.isDisabled("#random"));
  }));
test("Neo: background pause freezes game time and pending callbacks, preferences persist", () =>
  check(async (p, url) => {
    await p.goto(url + "/game.html?game=maze");
    await p.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        value: true,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
      window.finished = false;
      playClock.later(() => (window.finished = true), 80);
    });
    await p.waitForSelector("#neo-options[open]");
    const now = await p.evaluate(() => playClock.now());
    await p.tap("#neo-sound");
    await p.waitForTimeout(210);
    assert.equal(await p.evaluate(() => playClock.now()), now);
    assert.equal(await p.evaluate(() => window.finished), false);
    await p.tap("#neo-continue");
    await p.waitForFunction(() => window.finished);
    await p.goto(url + "/rem-runner/");
    await p.tap("#game");
    await p.tap("#neo-open");
    assert.equal(await p.getAttribute("#neo-sound", "aria-pressed"), "false");
    assert.equal(await p.textContent("#pause"), "Continuar");
    await p.tap("#neo-sound");
    assert.equal(await p.textContent("#mute"), "Audio");
    await p.tap("#neo-continue");
    await p.waitForFunction(
      () => document.querySelector("#pause").textContent === "Pausa",
    );
  }));
test("Neo: swipe turns Snake and result respects a saved best with reduced motion", () =>
  check(async (p, url) => {
    await p.goto(url + "/game.html?game=snake");
    await p.mouse.move(144, 350);
    await p.mouse.down();
    await p.mouse.move(144, 430);
    await p.mouse.up();
    await p.waitForFunction(
      () => document.querySelector("canvas").dataset.direction === "0,1",
    );
    await p.evaluate(() => localStorage.setItem("arcade-best:snake", "0"));
    await p.tap("#restart");
    await p.waitForSelector("#neo-result:not(:empty)");
    assert.match(await p.textContent("#neo-result"), /Nuevo récord/);
    assert.equal(await p.locator(".neo-pixel").count(), 0);
  }));
test("Neo: fullscreen round trip, synthesized sound and paddle dragging", () =>
  check(async (p, url) => {
    await p.addInitScript(() => {
      const start = OscillatorNode.prototype.start;
      window.notes = 0;
      OscillatorNode.prototype.start = function (...args) {
        window.notes++;
        return start.apply(this, args);
      };
    });
    await p.goto(url + "/game.html?game=pong");
    await p.tap("#neo-open");
    if (await p.evaluate(() => document.fullscreenEnabled)) {
      await p.tap("#neo-full");
      await p.waitForFunction(() => !!document.fullscreenElement);
      await p.tap("#neo-full");
      await p.waitForFunction(() => !document.fullscreenElement);
    }
    await p.tap("#neo-continue");
    await p.waitForFunction(() => !playClock.paused);
    const court = p.locator("#stage canvas"),
      rect = await court.boundingBox();
    await p.mouse.move(rect.x + 25, rect.y + rect.height * 0.2);
    await p.mouse.down();
    const first = Number(await court.getAttribute("data-player-y"));
    await p.mouse.move(rect.x + 25, rect.y + rect.height * 0.8);
    await p.mouse.up();
    assert.ok(Number(await court.getAttribute("data-player-y")) > first);
    assert.ok(await p.evaluate(() => window.notes > 0));
  }));
test("Neo: long status stays clear of the score on small screens", () =>
  check(async (p, url) => {
    await p.setViewportSize({ width: 320, height: 568 });
    for (const game of ["breakout", "maze", "pong"]) {
      await p.goto(`${url}/game.html?game=${game}`);
      const clear = await p.evaluate(() => {
        const status = document.querySelector("#status").getBoundingClientRect();
        const score = document.querySelector(".game-first-score").getBoundingClientRect();
        return status.width > 0 && status.right <= score.left;
      });
      assert.ok(clear, game);
    }
  }));

test("Neo: compact titles and two-digit equations fit without truncation", () =>
  check(async (p, url) => {
    await p.setViewportSize({ width: 320, height: 568 });
    for (const route of require("./routes").routes.slice(1)) {
      await p.goto(url + route.path);
      await p.evaluate(() => document.fonts.ready);
      assert.ok(await p.locator(".game-first-identity h1").evaluate(
        (h) => h.scrollWidth <= h.clientWidth,
      ), route.name);
      if (route.name === "math") {
        assert.ok(await p.locator(".math-question").evaluate((q) => {
          q.textContent = "12 × 12 = ?";
          const text = document.createRange();
          text.selectNodeContents(q);
          return text.getClientRects().length === 1 && q.scrollWidth <= q.clientWidth;
        }));
      }
    }
  }));

test("Neo: only the latest move animates, and reduced motion keeps it still", () =>
  check(async (p, url) => {
    for (const game of ["tic", "connect"]) {
      await p.goto(`${url}/game.html?game=${game}`);
      await p.locator(game === "tic" ? ".tic-cell" : ".connect-drop").first().tap();
      await p.waitForSelector(".p2.last-move");
      const animation = (selector) => p.locator(selector).evaluate(
        (cell) => getComputedStyle(cell).animationName,
      );
      assert.equal(await animation(".p2"), "none");
      await p.emulateMedia({ reducedMotion: "no-preference" });
      assert.equal(await animation(".p1"), "none");
      assert.equal(await animation(".p2"), game === "tic" ? "cabinet-confirm" : "cabinet-land");
      await p.emulateMedia({ reducedMotion: "reduce" });
    }
  }));

test("Neo: map, level strip and board edges stay inside the stage", () =>
  check(async (p, url) => {
    for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390]]) {
      await p.setViewportSize({ width, height });
      for (const [game, selector] of Object.entries({
        maze: ".maze-progress, canvas",
        connect: ".connect-wrap, .connect-cell, .connect-drop",
        whack: ".whack-grid, .hole",
        merge: ".merge-grid, .tile",
      })) {
        await p.goto(`${url}/game.html?game=${game}`);
        await p.evaluate(() => document.fonts.ready);
        const stage = await p.locator("#stage").boundingBox();
        const boxes = await p.locator(`#stage :is(${selector})`).evaluateAll(
          (els) => els.map((el) => el.getBoundingClientRect().toJSON()),
        );
        const label = `${game} ${width}x${height}`;
        assert.ok(boxes.length > 1, label);
        for (const box of boxes) {
          assert.ok(box.left >= stage.x - 0.5 && box.top >= stage.y - 0.5 &&
            box.right <= stage.x + stage.width + 0.5 &&
            box.bottom <= stage.y + stage.height + 0.5, `${label} ${JSON.stringify(box)}`);
        }
        if (game === "maze") {
          const [strip, map] = boxes;
          assert.ok(map.top - strip.bottom >= 6 && map.top - strip.bottom <= 12, label);
          assert.ok(Math.abs(map.width - map.height) < 1, label);
        }
      }
    }
  }));
