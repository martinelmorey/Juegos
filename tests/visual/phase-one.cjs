const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startStaticServer } = require("./capture-routes.cjs");

function check(name, run) {
  test(name, async () => {
    const browser = await chromium.launch(),
      server = await startStaticServer();
    try {
      const p = await browser.newPage({ baseURL: server.baseURL });
      p.setDefaultTimeout(3000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.stack));
      await run(p);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      await server.close();
    }
  });
}
check(
  "Navigation stays separate from game filters and does not cover the last action",
  async (p) => {
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [390, 844],
      [1280, 800],
    ]) {
      await p.setViewportSize({ width, height });
      for (const path of ["/", "/ranking/", "/mi-arcade/"]) {
        await p.goto(path);
        assert.equal(await p.locator(".app-nav a").count(), 3);
        assert.equal(
          await p.locator(".app-nav [aria-current=page]").getAttribute("href"),
          path,
        );
        assert.ok(
          await p.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              [...document.querySelectorAll(".app-nav a")].every(
                (a) => a.offsetHeight >= 44 && a.offsetWidth >= 44,
              ),
          ),
        );
        if (width < 760)
          assert.ok(
            await p.evaluate(() => {
              scrollTo(0, document.body.scrollHeight);
              const last = [...document.querySelectorAll("main a, main button")]
                .filter((e) => e.offsetHeight && !e.closest(".app-nav"))
                .at(-1);
              return (
                last.getBoundingClientRect().bottom <=
                document.querySelector(".app-nav").getBoundingClientRect().top +
                  1
              );
            }),
          );
      }
    }
    await p.click('.app-nav a[href="/"]');
    await p.getByText("Reflejos", { exact: true }).click();
    assert.equal(await p.locator(".cards a:visible").count(), 4);
  },
);
check(
  "Profile keeps local preferences, ignores unknown keys and formats saved records",
  async (p) => {
    await p.goto("/mi-arcade/");
    await p.locator("[value=maze]").check();
    await p.fill("#alias", "luna");
    await p.click("#profile-form button");
    await p.evaluate(() => {
      localStorage.setItem("rem-stars", '["bad","snake"]');
      localStorage.setItem("rem-recent", '["rem_runner"]');
      localStorage.setItem("arcade-best:memory", "12");
    });
    await p.reload();
    assert.equal(await p.inputValue("#alias"), "LUNA");
    assert.equal(
      await p.getAttribute(".app-nav img", "src"),
      "/assets/neo/maze.png",
    );
    assert.equal(await p.locator("#stars a").count(), 1);
    assert.equal(
      await p.locator("#recent-games a").getAttribute("href"),
      "/rem-runner/",
    );
    assert.match(await p.innerText("#bests"), /12 intentos/);
    await p.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw Error("blocked");
        },
      }),
    );
    await p.reload();
    await p.fill("#alias", "test");
    await p.click("#profile-form button");
    assert.match(await p.innerText("#feedback"), /no se pudo/i);
  },
);
check(
  "Ranking honors server order, highlights aliases safely and rejects stale responses",
  async (p) => {
    await p.route("**/supabase-config.js", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: 'window.SUPABASE_CONFIG={url:location.origin,key:"test"}',
      }),
    );
    let release;
    const held = new Promise((resolve) => (release = resolve));
    await p.route("**/rest/v1/**", async (r) => {
      const url = new URL(r.request().url());
      assert.equal(url.searchParams.get("limit"), "20");
      const id = url.searchParams.get("game_key");
      if (id === "eq.snake") await held;
      if (id === "eq.pong") return r.fulfill({ json: [] });
      return r.fulfill({
        json: id
          ? [{ player_name: "LUNA", score: id === "eq.memory" ? 9 : 185 }]
          : Array.from({ length: 20 }, (_, i) => ({
              player_name: i === 3 ? "LUNA" : `<i>${i}</i>`,
              total_score: 20,
              games_played: 2,
            })),
      });
    });
    await p.addInitScript(() =>
      localStorage.setItem("arcade-player-name", "LUNA"),
    );
    await p.goto("/ranking/?juego=nope");
    await p.waitForSelector("#results li");
    assert.equal(await p.locator("#results li").count(), 20);
    assert.equal(await p.locator("#results i").count(), 0);
    assert.match(await p.innerText("#standing"), /4/);
    assert.equal(await p.locator("#game-filter option").count(), 17);
    const pending = p.waitForRequest(/eq.snake/);
    await p.selectOption("#game-filter", "snake");
    await pending;
    await p.selectOption("#game-filter", "memory");
    await p.getByText("9 intentos", { exact: true }).waitFor();
    release();
    await p.waitForLoadState("networkidle");
    assert.equal(await p.locator("#results li").count(), 1);
    assert.match(await p.innerText("#results"), /9 intentos/);
    assert.equal(
      await p.locator("#play").getAttribute("href"),
      "/game.html?game=memory",
    );
    await p.selectOption("#game-filter", "reaction");
    await p.getByText("185 ms", { exact: true }).waitFor();
    await p.selectOption("#game-filter", "pong");
    await p.getByText(/Sin récords/).waitFor();
    await p.unroute("**/rest/v1/**");
    await p.selectOption("#game-filter", "tetris");
    await p.getByRole("button", { name: "Reintentar" }).waitFor();
  },
);
check(
  "Saved results link back to the correct ranking from all three game shells",
  async (p) => {
    await p.setViewportSize({ width: 320, height: 568 });
    await p.addInitScript(() =>
      localStorage.setItem("arcade-player-name", "LUNA"),
    );
    await p.route("**/supabase-config.js", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: 'window.SUPABASE_CONFIG={url:location.origin,key:"test"}',
      }),
    );
    await p.route("**/rest/v1/**", (r) => {
      const path = new URL(r.request().url()).pathname;
      return r.fulfill({
        json: path.endsWith("arcade_start")
          ? "test-ticket"
          : path.endsWith("arcade_finish")
            ? true
            : [],
      });
    });
    for (const [key, path] of [
      ["memory", "/game.html?game=memory"],
      ["tetris", "/tetris/"],
      ["rem_runner", "/rem-runner/"],
    ]) {
      await p.goto(path);
      const runner = key === "rem_runner";
      assert.equal(await p.locator(".app-nav").count(), 0);
      assert.equal(
        await p.inputValue(runner ? "#runner-name" : "#player-name"),
        "LUNA",
      );
      await p.evaluate((game) => {
        if (!ArcadeScores.current) ArcadeScores.begin(game);
        ArcadeScores.finish(12);
        if (game === "rem_runner")
          document.querySelector("#reward-panel").hidden = false;
        else document.body.classList.add("game-over", "records-open");
      }, key);
      await p.click(runner ? "#save-runner" : "#save-score");
      await p.click(".ranking-link");
      await p.locator("#game-filter optgroup").waitFor({ state: "attached" });
      assert.equal(await p.inputValue("#game-filter"), key);
      assert.equal(await p.getAttribute("#play", "href"), path);
    }
  },
);

check(
  "Daily missions reset at Uruguay midnight and count each day once",
  async (p) => {
    await p.setViewportSize({ width: 320, height: 568 });
    await p.clock.setFixedTime(new Date("2026-12-23T02:59:59Z"));
    await p.goto("/mi-arcade/");
    await p.locator("#daily").waitFor();
    const before = await p.evaluate(() => {
      const { game, goal } = ArcadeScores.missions();
      for (let i = 0; i < 2; i++) {
        ArcadeScores.begin(game);
        ArcadeScores.finish(goal);
      }
      return ArcadeScores.missions();
    });
    assert.equal(before.days, 1);
    await p.reload();
    await p.getByText("✓ Listo").waitFor();
    await p.clock.setFixedTime(new Date("2026-12-23T03:00:00Z"));
    await p.reload();
    await p.locator("#daily").waitFor();
    const after = await p.evaluate(() => ArcadeScores.missions());
    assert.equal(after.done, false);
    assert.notEqual(after.game, before.game);
    assert.equal(after.played.length, 1);
    assert.equal(await p.locator("#badges span").count(), 3);
    await p.locator("#daily").click();
    assert.equal(await p.locator("body").getAttribute("data-game"), after.game);
  },
);

check(
  "Daily bonus, streak milestones and level survive reload without double rewards",
  async (p) => {
    const at = (day) =>
      p.clock.setFixedTime(new Date(`2026-12-${day}T15:00:00Z`));
    await at(23);
    await p.goto("/");
    const path = await p.locator("#featured").evaluate((a) => a.href);
    await p.goto("/mi-arcade/");
    assert.equal(await p.locator("#daily").evaluate((a) => a.href), path);
    const finish = () =>
      p.evaluate(() => {
        const { game, goal } = ArcadeScores.missions();
        ArcadeScores.begin(game);
        ArcadeScores.finish(goal);
        ArcadeScores.finish(goal);
        const { streak, best, days, bonus } = ArcadeScores.missions();
        return [streak, best, days, bonus, ArcadeScores.xp()];
      });
    assert.deepEqual(await finish(), [1, 1, 1, 50, 70]);
    assert.deepEqual(await finish(), [1, 1, 1, 50, 90]);
    await at(24);
    assert.deepEqual(await finish(), [2, 2, 2, 100, 160]);
    await p.reload();
    assert.ok(await p.isEnabled("[value=tetris]"));
    await at(25);
    assert.deepEqual(await finish(), [3, 3, 3, 180, 260]);
    await p.goto("/");
    assert.match(await p.innerText("#daily-label"), /COMPLETADO/);
    assert.match(await p.innerText("#pilot"), /Nivel 3 · 260 XP/);
    await at(27);
    assert.deepEqual(await finish(), [1, 3, 4, 230, 330]);
  },
);

check(
  "WhatsApp challenge round trip, inverted metric and retry on mobile",
  async (p) => {
    await p.setViewportSize({ width: 320, height: 568 });
    await p.goto("/game.html?game=memory");
    await p.evaluate(() => ArcadeScores.finish(16));
    const share = new URL(await p.getAttribute("#round-card .share", "href"));
    assert.equal(share.origin, "https://wa.me");
    const link = new URL(share.searchParams.get("text").split("\n").pop());
    assert.equal(link.origin, new URL(p.url()).origin);
    await p.goto(link.href);
    assert.match(await p.innerText("#goal"), /16 intentos o menos/);
    await p.click("#featured");
    await p.waitForSelector("#stage .memory-grid, #stage > *");
    await p.evaluate(() => ArcadeScores.finish(12));
    assert.match(await p.innerText("#round-card"), /Desafío superado/);
    await p.setViewportSize({ width: 568, height: 320 });
    await p.click("#round-card .again");
    assert.equal(await p.isVisible("#round-card"), false);
    await p.evaluate(() => ArcadeScores.finish(20));
    assert.match(await p.innerText("#round-card"), /Probá otra vez/);
    await p.goto("/?duelo=memory&marca=-1");
    assert.equal(await p.isVisible("#back-daily"), false);
  },
);

check(
  "All catalog games show a result and share only the game and score",
  async (p) => {
    await p.goto("/");
    const routes = await p.evaluate(() =>
      games.map(([id]) => [id, gamePath(id)]),
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    for (const [id, path] of routes) {
      await p.goto(path);
      await p.evaluate((game) => {
        ArcadeScores.begin(game);
        const score =
          {
            memory: 12,
            reaction: 245,
            breakout: 20,
            merge: 64,
            rem_runner: 800,
          }[game] ?? 1;
        ArcadeScores.finish(score);
        if (game === "rem_runner")
          document.querySelector("#reward-panel").hidden = false;
      }, id);
      assert.ok(await p.isVisible("#round-card .share"), id);
      const share = new URL(await p.getAttribute("#round-card .share", "href"));
      const link = new URL(share.searchParams.get("text").split("\n").pop());
      assert.deepEqual([...link.searchParams.keys()], ["duelo", "marca"]);
      assert.equal(link.searchParams.get("duelo"), id);
      assert.equal(
        await p
          .locator("#round-card .points")
          .evaluate((e) => getComputedStyle(e).animationName),
        "none",
      );
      await p.goto(link.href);
      assert.equal(await p.innerText("#featured"), "Aceptar desafío");
    }
  },
);

check(
  "Weekly medals are unique, change Monday in Uruguay and unlock permanent Prisma",
  async (p) => {
    await p.clock.setFixedTime(new Date("2026-12-28T02:59:59Z"));
    await p.goto("/");
    await p.click("#cup-link");
    await p.waitForSelector("#club");
    assert.ok(await p.isDisabled("#skins button:last-child"));
    const before = await p.evaluate(() => {
      const { games } = ArcadeScores.missions().cup;
      for (const game of [games[0], games[0], games[1], games[2], games[2]]) {
        ArcadeScores.begin(game);
        ArcadeScores.finish(12);
      }
      return ArcadeScores.missions().cup;
    });
    assert.equal(before.medals.length, 1);
    assert.equal(before.completed.length, 3);
    await p.reload();
    assert.equal(await p.locator("#medals [data-won=true]").count(), 1);
    await p.click("#skins button:last-child");
    await p.clock.setFixedTime(new Date("2026-12-28T03:00:00Z"));
    await p.reload();
    const after = await p.evaluate(() => ArcadeScores.missions().cup);
    assert.notEqual(before.name, after.name);
    assert.equal(after.daysLeft, 7);
    assert.equal(after.completed.length, 0);
    assert.deepEqual(after.medals, before.medals);
    assert.equal(
      await p.getAttribute("#skins button:last-child", "aria-pressed"),
      "true",
    );
    await p.click("#skin-games [data-id=pong]");
    assert.equal(
      await p.getAttribute("#skins button:first-child", "aria-pressed"),
      "true",
    );
  },
);

check(
  "Skin picker locks by XP and paints actual board pixels without changing scores",
  async (p) => {
    await p.setViewportSize({ width: 320, height: 568 });
    await p.addInitScript(() => {
      Math.random = () => 0.01;
    });
    await p.goto("/mi-arcade/#club");
    assert.ok(await p.isDisabled("#skins button:nth-child(2)"));
    await p.evaluate(() => {
      for (let i = 0; i < 10; i++) {
        ArcadeScores.begin("simon");
        ArcadeScores.finish(1);
      }
    });
    for (const id of ["snake", "pong", "tetris", "maze"]) {
      await p.goto("/mi-arcade/#club");
      await p.click(`#skin-games [data-id=${id}]`);
      assert.ok(await p.isEnabled("#skins button:nth-child(2)"));
      assert.ok(await p.isDisabled("#skins button:last-child"));
      await p.click("#skins button:nth-child(3)");
      assert.equal(await p.evaluate(() => ArcadeScores.xp()), 200);
      await p.click("#skin-play");
      await p.waitForSelector("canvas[data-skin=Solar]");
      if (id === "tetris") await p.click("#start-button");
      await p.waitForFunction(() => {
        const c = document.querySelector("canvas[data-skin=Solar]");
        const pixels = c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < pixels.length; i += 4)
          if (
            pixels[i] === 255 &&
            pixels[i + 1] === 145 &&
            pixels[i + 2] === 66
          )
            return true;
        return false;
      });
    }
  },
);

check("Runner final grade only shows performance and points", async (p) => {
  // Exercise the actual final-world result handler without shipping debug controls.
  await p.route("**/rem-runner/src/main.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({
      response,
      body: body + "\nwindow.finishLastWorld = () => { save.unlocked = 3; startLevel(2); finish(); };",
    });
  });
  await p.goto("/rem-runner/");
  await p.evaluate(() => window.finishLastWorld());
  await p.waitForSelector("#reward-panel");
  assert.match(await p.innerText("#grade"), /^[^·]+ · \d+ PTS$/);
  assert.doesNotMatch(await p.innerText("body"), /cup[oó]n|descuento|REM\d+(OFF|OHH)/i);
  assert.equal(await p.innerText(".next-level"), "Volver al taller");
});
