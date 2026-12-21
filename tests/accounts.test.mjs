import { PGlite } from "@electric-sql/pglite";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("Accounts isolate same-name players, protect history, XP, ownership and public links", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;`);
  for (const file of ["schema", "arcade-v2", "accounts", "accounts"])
    await db.exec(fs.readFileSync(`supabase/${file}.sql`, "utf8"));
  const q = async (sql, ...args) => (await db.query(sql, args)).rows;
  const rpc = async (expr, ...args) =>
    (await q("select public." + expr + " as value", ...args))[0].value;
  const [a, b] = (
    await q(
      "insert into auth.users values(gen_random_uuid()),(gen_random_uuid()) returning id",
    )
  ).map((r) => r.id);
  const login = (id) =>
    db.exec(
      `reset role; set request.jwt.claim.sub='${id || ""}'; set role ${id ? "authenticated" : "anon"}`,
    );
  const start = async () => {
    const ticket = await rpc("arcade_start('memory')");
    await db.exec(
      "reset role; update arcade_runs set started_at=now()-interval '1 minute' where created_at is null;",
    );
    return ticket;
  };
  const finish = (ticket, n) => rpc("arcade_finish($1,'ANA',$2)", ticket, n);
  await login();
  await assert.rejects(rpc("arcade_me()"));
  const guest = await start();
  await login();
  assert.equal(await finish(guest, 8), true);
  await login(a);
  await assert.rejects(q("select * from arcade_players"));
  await assert.rejects(rpc("arcade_profile('ANA','tetris',true)"));
  const ticket = await start();
  await login(b);
  await assert.rejects(finish(ticket, 9));
  await login(a);
  assert.equal(await finish(ticket, 10), true);
  assert.equal(await finish(ticket, 10), false);
  const me = await rpc("arcade_me()");
  assert.equal(me.played, 1);
  assert.equal(me.bests.memory, 10);
  assert.equal(me.history.length, 1);
  await login(b);
  assert.equal((await rpc("arcade_me()")).played, 0);
  assert.equal(await rpc("arcade_card($1)", me.ref), null);
  const second = await start();
  await login(b);
  await finish(second, 11);
  for (let i = 0; i < 4; i++) {
    await login(a);
    const id = await start();
    await login(a);
    await finish(id, 12);
  }
  await rpc("arcade_profile('ANA','tetris',true)");
  await login();
  const card = await rpc("arcade_card($1)", me.ref);
  assert.deepEqual(card, { alias: "ANA", avatar: "tetris", played: 5 });
  for (const table of ["arcade_month", "arcade_best_scores"]) {
    const rows = await q(`select * from ${table}`);
    assert.equal(rows.length, 3);
    assert.equal(rows.filter((x) => x.player_ref === me.ref).length, 1);
    assert.ok(!JSON.stringify(rows).includes(a));
  }
  await login(a);
  await rpc("arcade_profile('ANA','snake',false)");
  await login();
  assert.equal(await rpc("arcade_card($1)", me.ref), null);
});
