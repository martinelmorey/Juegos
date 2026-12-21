const test = require("node:test"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright"),
  { startStaticServer } = require("./capture-routes.cjs");
async function check(fn) {
  const b = await chromium.launch(),
    s = await startStaticServer();
  try {
    const p = await b.newPage({
        baseURL: s.baseURL,
        viewport: { width: 320, height: 568 },
      }),
      errors = [];
    p.setDefaultTimeout(4000);
    p.on("pageerror", (e) => errors.push(e.message));
    await fn(p);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
    await s.close();
  }
}
test("Guest XP counts a finish once, survives reload and unlocks a sprite", () =>
  check(async (p) => {
    await p.goto("/mi-arcade/");
    assert.ok(await p.isDisabled("[value=tetris]"));
    await p.evaluate(() => {
      for (let i = 0; i < 5; i++) {
        ArcadeScores.begin("memory");
        ArcadeScores.finish(10);
        ArcadeScores.finish(12);
      }
    });
    await p.reload();
    assert.equal(await p.innerText("#xp"), "100 XP");
    assert.equal(await p.innerText("#level"), "Nivel 2");
    assert.equal(await p.locator("#history a").count(), 5);
    assert.ok(await p.isEnabled("[value=tetris]"));
    assert.ok(await p.isDisabled("[value=pong]"));
    await p.fill("#alias", "LUNA");
    await p.check("[value=tetris]");
    await p.click("#profile-form button");
    await p.reload();
    assert.match(await p.getAttribute("#portrait", "src"), /tetris/);
  }));
test("Optional access uses the SDK, PKCE and same-origin email return URL", () =>
  check(async (p) => {
    await p.route("**/supabase-config.js", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: 'window.SUPABASE_CONFIG={url:location.origin,key:"test",accounts:true,google:true}',
      }),
    );
    await p.route("**/auth/v1/otp*", (r) => r.fulfill({ json: {} }));
    await p.goto("/mi-arcade/");
    await p.click("#login summary");
    await p.fill("#email", "test@example.org");
    const request = p.waitForRequest(/auth\/v1\/otp/);
    await p.click("#email-login button");
    const req = await request;
    assert.ok(req.postDataJSON().code_challenge);
    assert.equal(
      new URL(req.url()).searchParams.get("redirect_to"),
      new URL("/mi-arcade/", p.url()).href,
    );
    await p.getByText(/Revisá tu correo/).waitFor();
    await p.route("**/auth/v1/authorize*", (r) =>
      r.fulfill({ body: "OAuth redirect test" }),
    );
    const oauth = p.waitForRequest(/auth\/v1\/authorize/);
    await p.click("#google");
    const target = new URL((await oauth).url());
    assert.equal(target.searchParams.get("provider"), "google");
    assert.ok(target.searchParams.get("code_challenge"));
  }));

test("Local SDK session + PGlite: two browsers share progress, not guest history or private fields", () =>
  check(async (p) => {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite();
    try {
      await db.exec(
        `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`,
      );
      for (const file of ["schema", "arcade-v2", "accounts"])
        await db.exec(
          require("node:fs").readFileSync(`supabase/${file}.sql`, "utf8"),
        );
      const id = (
        await db.query(
          "insert into auth.users values(gen_random_uuid()) returning id",
        )
      ).rows[0].id;
      await db.exec(`set request.jwt.claim.sub='${id}';set role authenticated`);
      await p.goto("/");
      const url = new URL(p.url()).origin;
      const hook = async (page) => {
        await page.route("**/supabase-config.js", (r) =>
          r.fulfill({
            contentType: "application/javascript",
            body: 'window.SUPABASE_CONFIG={url:location.origin,key:"test",accounts:true}',
          }),
        );
        await page.route("**/auth/v1/logout*", (r) =>
          r.fulfill({ status: 204 }),
        );
        await page.route("**/rest/v1/rpc/*", async (r) => {
          const req = r.request(),
            fn = new URL(req.url()).pathname.split("/").pop(),
            params = req.postDataJSON();
          const signed = req.headers().authorization === "Bearer local-session";
          if (fn !== "arcade_card" && !signed)
            return r.fulfill({ status: 403 });
          const calls = {
            arcade_start: ["game"],
            arcade_finish: ["ticket", "nickname", "result"],
            arcade_profile: ["nickname", "sprite", "visible"],
            arcade_me: [],
            arcade_card: ["player"],
          };
          const fields = calls[fn];
          assert.ok(Array.isArray(fields));
          const result = await db.query(
            `select public.${fn}(${fields.map((_, i) => "$" + (i + 1)).join(",")}) as value`,
            fields.map((k) => params[k]),
          );
          return r.fulfill({
            contentType: "application/json",
            body: JSON.stringify(result.rows[0].value),
          });
        });
      };
      const login = async (page) => {
        await hook(page);
        await page.goto(url + "/mi-arcade/");
        await page.evaluate((id) => {
          localStorage.setItem(
            "rem-account-v1",
            JSON.stringify({
              user: { id },
              access_token: "local-session",
              refresh_token: "test-only",
              token_type: "bearer",
              expires_at: Math.floor(Date.now() / 1000) + 3600,
            }),
          );
        }, id);
        await page.reload();
        await page.waitForSelector("#sharing");
      };
      await login(p);
      await p.fill("#alias", "CIELO");
      await p.check("#shared");
      await p.click("#profile-form button");
      await p.waitForSelector("#card-link");
      const link = await p.getAttribute("#card-link", "href");
      const result = await p.evaluate(async () => {
        ArcadeScores.begin("math");
        ArcadeScores.finish(7);
        return ArcadeScores.save("CIELO");
      });
      assert.equal(result.ok, true);
      const other = await p.context().browser().newPage();
      other.setDefaultTimeout(4000);
      await login(other);
      assert.equal(await other.inputValue("#alias"), "CIELO");
      assert.equal(await other.innerText("#xp"), "20 XP");
      assert.match(await other.innerText("#history"), /7 pts/);
      await other.click("#logout");
      await other.waitForSelector("#login");
      assert.equal(await other.innerText("#xp"), "0 XP");
      await other.goto(url + link);
      await other.waitForSelector("#portrait");
      assert.equal(await other.innerText("#player"), "CIELO");
      assert.equal(await other.isVisible("#history"), false);
      await p.uncheck("#shared");
      await p.click("#profile-form button");
      await p.waitForSelector("#card-link", { state: "hidden" });
      await other.reload();
      await other.getByText(/Perfil privado/).waitFor();
      await other.close();
    } finally {
      await db.close();
    }
  }));
