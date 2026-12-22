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
      p.on("pageerror", (e) => errors.push(e.message));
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

check("Daily missions reset at Uruguay midnight and count each day once", async p => {
  await p.setViewportSize({width:320,height:568});
  await p.clock.setFixedTime(new Date('2026-12-23T02:59:59Z'));
  await p.goto('/mi-arcade/');
  await p.locator('#daily').waitFor();
  const before = await p.evaluate(() => {
    const {game,goal} = ArcadeScores.missions();
    for(let i=0;i<2;i++) {
      ArcadeScores.begin(game);
      ArcadeScores.finish(goal);
    }
    return ArcadeScores.missions();
  });
  assert.equal(before.days,1);
  await p.reload();
  await p.getByText('✓ Listo').waitFor();
  await p.clock.setFixedTime(new Date('2026-12-23T03:00:00Z'));
  await p.reload();
  await p.locator('#daily').waitFor();
  const after = await p.evaluate(() => ArcadeScores.missions());
  assert.equal(after.done,false);
  assert.notEqual(after.game,before.game);
  assert.equal(after.played.length,1);
  assert.equal(await p.locator('#badges span').count(),3);
  await p.locator('#daily').click();
  assert.equal(await p.locator('body').getAttribute('data-game'),after.game);
});
