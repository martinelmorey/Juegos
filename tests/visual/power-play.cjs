const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startStaticServer } = require("./capture-routes.cjs");

// Step the real game loops without adding debug controls to production.
async function play(game, check) {
  const browser = await chromium.launch(),
    server = await startStaticServer();
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      let now = 0,
        id = 0,
        pending = new Map();
      performance.now = () => now;
      window.requestAnimationFrame = (fn) => {
        pending.set(++id, fn);
        return id;
      };
      window.cancelAnimationFrame = (n) => pending.delete(n);
      window.framesFor = (n) => {
        while (n--) {
          now += 1000 / 60;
          const batch = pending;
          pending = new Map();
          for (const fn of batch.values()) fn(now);
        }
      };
      window.key = (key, down = true) =>
        document.dispatchEvent(
          new KeyboardEvent(down ? "keydown" : "keyup", { key, code: key }),
        );
      window.tapCanvas = (fraction = 0.5) => {
        const c = document.querySelector("canvas"),
          r = c.getBoundingClientRect();
        c.dispatchEvent(
          new PointerEvent("pointerdown", {
            clientX: r.left + fraction * r.width,
            clientY: r.top + r.height / 2,
            pointerType: "touch",
            isPrimary: true,
          }),
        );
      };
      Math.random = () => 0.5;
    });
    await page.goto(
      server.baseURL +
        (game === "runner" ? "/rem-runner/" : "/game.html?game=" + game),
    );
    await page.evaluate(() => framesFor(2));
    await check(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await server.close();
  }
}

test("Snake: gold fruit opens a one-use edge crossing, reset removes it", () =>
  play("snake", async (p) => {
    const result = await p.evaluate(() => {
      const d = document.querySelector("canvas").dataset;
      // The next free cell after the head at x=15,16,17... is index 211.
      let free = 395;
      Math.random = () => 211.1 / free--;
      framesFor(44);
      const earned = [
        d.level,
        d.portal,
        document.querySelector("#score").textContent,
      ];
      Math.random = () => 0;
      framesFor(27);
      const crossed = [d.portal, d.head, !!ArcadeScores.current.done];
      document.querySelector("#restart").click();
      return {
        earned,
        crossed,
        reset: [
          d === document.querySelector("canvas").dataset,
          document.querySelector("canvas").dataset.level,
        ],
      };
    });
    assert.deepEqual(result.earned, ["2", "ready", "3"]);
    assert.equal(result.crossed[0], "spent");
    assert.match(result.crossed[1], /^[0-3],10$/);
    assert.equal(result.crossed[2], false);
    assert.deepEqual(result.reset, [false, "1"]);
  }));

test("Breakout: blast blocks, sector changes and boss keep the 450 point cap", () =>
  play("breakout", async (p) => {
    const result = await p.evaluate(() => {
      const d = document.querySelector("canvas").dataset,
        levels = new Set(),
        remaining = [];
      let laser = false;
      tapCanvas();
      if (!d.level) return null;
      for (let i = 0; i < 18000 && !ArcadeScores.current.done; i++) {
        if (i % 4 === 0) tapCanvas(Number(d.ballX) / 420);
        framesFor(1);
        if (d.charged === "true") laser = true;
        levels.add(d.level);
        const n = Number(d.remaining);
        if (n !== remaining.at(-1)) remaining.push(n);
      }
      return {
        laser,
        levels: [...levels],
        blast: remaining.some((n, i) => remaining[i - 1] - n > 1),
        score: ArcadeScores.current.score,
        won: ArcadeScores.current.victory,
      };
    });
    assert.deepEqual(result, {
      laser: true,
      levels: ["1", "2", "3", "boss"],
      blast: true,
      score: 450,
      won: true,
    });
  }));

test("Astro Dodge: collect, pause and spend one shield; reset clears it", () =>
  play("dodge", async (p) => {
    const result = await p.evaluate(() => {
      const d = document.querySelector("canvas").dataset;
      tapCanvas(0.5);
      framesFor(87);
      const power = d.shield;
      playClock.pause();
      framesFor(90);
      const paused = d.shield;
      playClock.resume();
      framesFor(140);
      const spent = d.shield;
      document.querySelector("#restart").click();
      return [
        power,
        paused,
        spent,
        document.querySelector("canvas").dataset.shield,
      ];
    });
    assert.deepEqual(result, ["ready", "ready", "spent", "empty"]);
  }));

test("Runner: collect shield on the ground, take one hit and reach a new world", () =>
  play("runner", async (p) => {
    const result = await p.evaluate(() => {
      tapCanvas();
      framesFor(20);
      const d = document.querySelector("#game").dataset;
      key("ArrowRight");
      framesFor(31);
      const first = d.shield;
      framesFor(57);
      const hit = d.shield;
      framesFor(50);
      const wings = d.boost;
      key("ArrowUp");
      framesFor(5);
      key("ArrowUp", false);
      key("ArrowUp");
      framesFor(4);
      key("ArrowUp", false);
      const jump = d.jump;
      framesFor(360);
      key("ArrowRight", false);
      const won = ArcadeScores.current.done;
      tapCanvas();
      framesFor(4);
      return [first, hit, wings, jump, won, d.level, d.shield, d.boost];
    });
    assert.deepEqual(result, [
      "ready",
      "spent",
      "ready",
      "double",
      true,
      "2",
      "empty",
      "empty",
    ]);
  }));

test("Astro Dodge: progress by distance through all zones without a score bonus", () =>
  play("dodge", async (p) => {
    const result = await p.evaluate(() => {
      const d = document.querySelector("canvas").dataset;
      tapCanvas(0.5);
      framesFor(85);
      tapCanvas(0.02);
      framesFor(150);
      tapCanvas(0.95);
      framesFor(480);
      return [
        d.level,
        !!ArcadeScores.current.done,
        Number(document.querySelector("#score").textContent),
      ];
    });
    assert.equal(result[0], "3");
    assert.equal(result[1], false);
    assert.ok(result[2] >= 200 && result[2] <= 216);
  }));

test("Snake: sixth fruit triggers Eclipse, slow motion expires on game ticks", () =>
  play("snake", async (p) => {
    const result = await p.evaluate(() => {
      const d = document.querySelector("canvas").dataset;
      let free = 395;
      Math.random = () => (free === 391 ? 200.1 : 211.1) / free--;
      framesFor(64);
      Math.random = () => 0;
      const level = d.level,
        calm = Number(d.calm);
      playClock.pause();
      framesFor(80);
      const frozen = Number(d.calm);
      playClock.resume();
      framesFor(148);
      return {
        level,
        calm,
        frozen,
        expired: Number(d.calm),
        over: !!ArcadeScores.current.done,
      };
    });
    assert.equal(result.level, "3");
    assert.ok(result.calm > 0);
    assert.equal(result.calm, result.frozen);
    assert.equal(result.expired, 0);
    assert.equal(result.over, false);
  }));

test("Pong rotates through all three rivals in a seven-point match", () =>
  play("pong", async (p) => {
    const result = await p.evaluate(() => {
      key("ArrowUp");
      const rivals = new Set();
      for (let i = 0; i < 180 && !ArcadeScores.current.done; i++) {
        rivals.add(document.querySelector("canvas").dataset.rival);
        framesFor(10);
      }
      return [[...rivals], ArcadeScores.current.done];
    });
    assert.deepEqual(result, [["LUNA", "VOLT", "NOVA"], true]);
  }));

test("Astro Dodge accepts a tap entirely between animation frames", () =>
  play("dodge", async (p) => {
    const positions = await p.evaluate(() => {
      const x = () => Number(document.querySelector("canvas").dataset.shipX);
      const before = x();
      key("ArrowLeft");
      key("ArrowLeft", false);
      framesFor(1);
      const left = x();
      key("ArrowRight");
      key("ArrowRight", false);
      framesFor(1);
      return [before, left, x()];
    });
    assert.ok(positions[1] < positions[0]);
    assert.equal(positions[2], positions[0]);
  }));
