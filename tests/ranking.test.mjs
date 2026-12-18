import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
test("ranking migration, isolation, score bounds, single use and monthly order", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("create role anon;create role authenticated;");
  for (const f of ["schema", "arcade-v2", "arcade-v2"])
    await db.exec(fs.readFileSync("supabase/" + f + ".sql", "utf8"));
  const q = async (sql, args = []) => (await db.query(sql, args)).rows;
  await db.exec("set role anon");
  await assert.rejects(q("select id from arcade_runs"));
  await assert.rejects(
    q(
      "insert into score_submissions(player_name,game_key,score) values ('QA','pong',7)",
    ),
  );
  const start = async (game) =>
    (await q("select arcade_start($1) id", [game]))[0].id;
  const end = async (id, n) =>
    (await q("select arcade_finish($1,'QA',$2) ok", [id, n]))[0].ok;
  await assert.rejects(start("bad"));
  for (const [game, score, invalid] of [
    ["pong", 7, 74],
    ["tic", 3, 2],
    ["connect", 1, 5],
    ["memory", 9, 2],
    ["memory", 12, 1],
    ["reaction", 230, 10],
    ["reaction", 500, 0],
  ]) {
    const id = await start(game);
    await db.exec(
      "reset role;update arcade_runs set started_at=now()-interval '10 seconds' where created_at is null;set role anon",
    );
    assert.equal(await end(id, invalid), false);
    assert.equal(await end(id, score), true);
    assert.equal(await end(id, score), false);
  }
  const best = await q("select game_key,score from arcade_best_scores");
  assert.deepEqual(Object.fromEntries(best.map((r) => [r.game_key, r.score])), {
    pong: 7,
    tic: 3,
    connect: 1,
    memory: 9,
    reaction: 230,
  });
  const [month] = await q("select * from arcade_month");
  assert.equal(month.games_played, 5);
  assert.equal(
    month.total_score,
    7 + 3 + 1 + Math.floor(10000 / 9) + Math.floor(100000 / 230),
  );
});
