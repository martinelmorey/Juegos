window.ArcadeScores = (() => {
  const cfg = window.SUPABASE_CONFIG;
  async function api(path, data) {
    if (!cfg) throw Error();
    const r = await fetch(cfg.url + "/rest/v1/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        apikey: cfg.key,
        "Content-Type": "application/json",
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) throw Error();
    return r.json();
  }
  // Both previews and full tables keep the server's metric and tie ordering.
  function ranking(game = null, limit = 10) {
    const query = game
      ? `arcade_best_scores?game_key=eq.${encodeURIComponent(game)}&select=player_name,score&order=points.desc,score.asc,player_name.asc`
      : 'arcade_month?select=player_name,total_score,games_played&order=total_score.desc,player_name.asc';
    return api(`${query}&limit=${limit}`);
  }
  let run;
  function begin(game) {
    run = { game, ticket: api("rpc/arcade_start", { game }).catch(() => null) };
    window.dispatchEvent(new Event("runstart"));
  }
  function resume() {
    if (run?.done) begin(run.game);
  }
  function finish(score, victory = false) {
    if (!run || run.done || !Number.isSafeInteger(score) || score < 0) return;
    run.score = score;
    run.done = true;
    run.victory = victory;
    window.dispatchEvent(new Event("runend"));
  }
  function read(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }
  function personal(game) {
    const raw = read("arcade-best:" + game);
    return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
  }
  function format(game, n) {
    return (
      n +
      (game === "memory" ? " intentos" : game === "reaction" ? " ms" : " pts")
    );
  }
  async function save(name) {
    let r = run;
    const nickname = name.trim().toUpperCase();
    if (!r?.done || r.busy || r.saved)
      return { message: "Terminá una partida nueva." };
    if (
      nickname.length < 2 ||
      nickname.length > 16 ||
      /[\x00-\x1f]/.test(nickname)
    )
      return { message: "Usá de 2 a 16 caracteres." };
    r.busy = true;
    let local = false;
    try {
      localStorage.setItem("arcade-player-name", nickname);
      const old = personal(r.game);
      if (
        old === null ||
        (["memory", "reaction"].includes(r.game)
          ? r.score < old
          : r.score > old)
      )
        localStorage.setItem("arcade-best:" + r.game, JSON.stringify(r.score));
      local = true;
    } catch {}
    try {
      const ticket = await r.ticket;
      if (!ticket) throw Error();
      const ok = await api("rpc/arcade_finish", {
        ticket,
        nickname,
        result: r.score,
      });
      if (!ok) return { message: "Resultado no admitido en el ranking." };
      r.saved = true;
      return { ok: true, message: "¡Puntaje guardado!" };
    } catch {
      return {
        message: local
          ? "Récord local · ranking sin conexión"
          : "No se pudo guardar.",
      };
    } finally {
      r.busy = false;
    }
  }
  return {
    ranking,
    begin,
    resume,
    finish,
    save,
    read,
    personal,
    format,
    api,
    get current() {
      return run;
    },
  };
})();
