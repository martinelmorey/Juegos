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

test("Each game loads a unique pixel panorama and has its own voice", async () => {
  const { routes } = require("./routes");
  const browser = await chromium.launch(),
    server = await startStaticServer();
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const scenes = new Set(),
      voices = new Set();
    for (const { path, name } of routes.slice(1)) {
      await p.goto(server.baseURL + path);
      const info = await p.evaluate(async () => {
        const img = new Image();
        img.src = document.body.dataset.scene;
        await img.decode();
        return [
          img.src,
          img.naturalWidth,
          img.naturalHeight,
          document.body.dataset.voice,
        ];
      });
      assert.ok(
        info[0].endsWith("/assets/worlds/" + name.replace("-", "_") + ".png"),
        name,
      );
      assert.deepEqual(info.slice(1, 3), [160, 60]);
      assert.ok(info[3]);
      scenes.add(info[0]);
      voices.add(info[3]);
    }
    assert.equal(scenes.size, 16);
    assert.equal(voices.size, 16);
  } finally {
    await browser.close();
    await server.close();
  }
});

test("Simon plays four distinct tones and respects the sound switch", async () => {
  await mobile("simon", async (p) => {
    await p.evaluate(() => {
      const start = OscillatorNode.prototype.start;
      window.tones = [];
      OscillatorNode.prototype.start = function (...args) {
        window.tones.push(this.frequency.value);
        return start.apply(this, args);
      };
    });
    await p.tap(".simon-start");
    await p.waitForSelector(".simon-wrap[data-phase=input]");
    const tones = () =>
      p.evaluate(() => {
        window.tones = [];
        for (let i = 0; i < 4; i++) window.ArcadeFX.pad(i);
        return window.tones;
      });
    assert.equal(new Set(await tones()).size, 4);
    await p.tap("#neo-open");
    await p.tap("#neo-sound");
    await p.tap("#neo-continue");
    assert.deepEqual(await tones(), []);
  });
});

test("Memory reveals faces only on selected cards and smiles on a match", async () => {
  await mobile("memory", async (p) => {
    await p.evaluate(() => {
      const random = Math.random;
      Math.random = () => 0.5;
      document.querySelector("#restart").click();
      Math.random = random;
    });
    const cards = p.locator(".memory-card");
    const face = () =>
      cards.first().evaluate((c) => {
        const style = getComputedStyle(c, "::before");
        return [
          style.backgroundImage.includes("pals.png"),
          style.backgroundPositionY,
        ];
      });
    assert.equal((await face())[0], false);
    await cards.first().tap();
    assert.deepEqual(await face(), [true, "0px"]);
    await cards.nth(8).tap();
    await p.waitForSelector(".memory-card.done");
    assert.deepEqual(await face(), [true, "100%"]);
    assert.equal(
      await p
        .locator('.memory-card[data-state=hidden][style*="--pal"]')
        .count(),
      0,
    );
  });
});

test("The castle uses only free space below the playable map", async () => {
  await mobile("maze", async (p) => {
    for (const [width, height] of [
      [390, 844],
      [320, 568],
      [568, 320],
    ]) {
      await p.setViewportSize({ width, height });
      const info = await p.locator("#stage").evaluate((stage) => {
        const art = getComputedStyle(stage, "::after");
        return {
          display: art.display,
          art: parseFloat(art.height),
          space:
            stage.getBoundingClientRect().bottom -
            stage.querySelector("canvas").getBoundingClientRect().bottom,
        };
      });
      assert.ok(info.art <= info.space + 1);
      if (width === 390) {
        assert.equal(info.display, "block");
        assert.ok(info.art > 80);
      }
    }
  });
});

test("Memory advances worlds without moving hidden pairs", async () => {
  await mobile("memory", async p => {
    await p.evaluate(() => { Math.random = () => .5; document.querySelector('#restart').click(); });
    const cards = p.locator('.memory-card');
    const grid = p.locator('.memory-grid');
    for (let i=0;i<8;i++) {
      assert.equal(await grid.getAttribute('data-world'), ['Bosque','Océano','Órbita'][Math.floor(i/3)]);
      await cards.nth(i).tap(); await cards.nth(i+8).tap();
      await p.waitForFunction(i => document.querySelectorAll('.memory-card.done').length === (i+1)*2,i);
    }
    assert.equal(await p.evaluate(() => ArcadeScores.current.score),8);
  });
});

test("2048 advances targets and banks a three-turn streak until restart", async () => {
  await mobile('merge',async p => {
    const result=await p.evaluate(()=>{
      Math.random=()=>0;
      document.querySelector('#restart').click();
      const grid=document.querySelector('.merge-grid');
      for (let i=0;i<120 && !ArcadeScores.current.done;i++) {
        const dir=['Left','Down','Right','Up'][i%4];
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Arrow'+dir}));
        if(grid.dataset.chainWon==='true' && Number(grid.dataset.target)>16) break;
      }
      const result=[grid.dataset.chainWon,grid.dataset.target];
      document.querySelector('#restart').click();
      return [...result,document.querySelector('.merge-grid').dataset.target];
    });
    assert.deepEqual(result,['true','32','16']);
  });
});
