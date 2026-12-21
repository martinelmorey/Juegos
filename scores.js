window.ArcadeScores = (() => {
  const cfg = window.SUPABASE_CONFIG;
  const sessionKey = "rem-account-v1";
  const enabled = !!cfg?.accounts;
  const profilePage = location.pathname.startsWith("/mi-arcade/");
  let account, userId, pendingAuth;
  let cloud = enabled && !!raw(sessionKey);
  async function auth() {
    if (!enabled) throw Error("Accounts disabled");
    if (!pendingAuth)
      pendingAuth = import("/vendor/auth.js").then(async ({ AuthClient }) => {
        const client = new AuthClient({
          url: cfg.url + "/auth/v1",
          storageKey: sessionKey,
          headers: { apikey: cfg.key },
          flowType: "pkce",
          detectSessionInUrl: profilePage,
          persistSession: true,
          autoRefreshToken: true,
        });
        const { error } = await client.initialize();
        if (error) throw error;
        return client;
      });
    return pendingAuth;
  }
  async function session() {
    const { data, error } = await (await auth()).getSession();
    if (error) throw error;
    return data.session;
  }
  // Capture one identity per document. Never silently downgrade a signed run to a guest.
  const identity = (async () => {
    if (
      !cloud &&
      !(enabled && profilePage && /[?&](code|error)=/.test(location.search))
    )
      return;
    const current = await session();
    if (!current) throw Error("Session expired");
    cloud = true;
    userId = current.user.id;
  })();
  async function api(path, data) {
    if (!cfg) throw Error();
    let token;
    if (path.startsWith("rpc/") && path !== "rpc/arcade_card") {
      await identity;
      if (cloud) {
        const current = await session();
        if (!current || current.user.id !== userId)
          throw Error("Session changed");
        token = current.access_token;
      }
    }
    const r = await fetch(cfg.url + "/rest/v1/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        apikey: cfg.key,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
      : "arcade_month?select=player_name,total_score,games_played&order=total_score.desc,player_name.asc";
    const ordered = enabled
      ? query.replace("select=player_name", "select=player_ref,player_name") +
        ",player_ref.asc"
      : query;
    return api(`${ordered}&limit=${limit}`);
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
    if (!cloud) run.earned = recordGuest(run.game, score);
    window.dispatchEvent(new Event("runend"));
  }
  function raw(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }
  function read(k) {
    if (cloud && k === "arcade-player-name") return account?.alias || "";
    if (cloud && k === "rem-avatar") return account?.avatar || null;
    return raw(k);
  }
  function progress() {
    if (cloud) return account || { played: 0, history: [], bests: {} };
    try {
      const value = JSON.parse(raw("rem-progress-v1"));
      if (
        Number.isSafeInteger(value?.played) &&
        value.played >= 0 &&
        Array.isArray(value.history)
      )
        return value;
    } catch {}
    return { played: 0, history: [] };
  }
  function recordGuest(game, score) {
    const previous = progress();
    const next = {
      played: previous.played + 1,
      history: [
        { game, score, at: new Date().toISOString() },
        ...previous.history,
      ].slice(0, 20),
    };
    try {
      localStorage.setItem("rem-progress-v1", JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }
  async function sync(settings) {
    account = await api(
      settings ? "rpc/arcade_profile" : "rpc/arcade_me",
      settings || {},
    );
    window.dispatchEvent(new Event("profilechange"));
    return account;
  }
  const ready = identity
    .then(async () => {
      if (cloud) await sync();
      return true;
    })
    .catch(() => false);
  if (enabled) {
    const checkSession = () => {
      let current;
      try {
        current = JSON.parse(raw(sessionKey));
      } catch {
        return;
      }
      if (!!current !== cloud || (userId && current?.user?.id !== userId))
        location.reload();
    };
    window.addEventListener("storage", (e) => {
      if (e.key === sessionKey || !e.key) checkSession();
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) checkSession();
    });
  }
  function personal(game) {
    if (cloud) return account?.bests?.[game] ?? null;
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
      if (!cloud) {
        localStorage.setItem("arcade-player-name", nickname);
        const old = personal(r.game);
        if (
          old === null ||
          (["memory", "reaction"].includes(r.game)
            ? r.score < old
            : r.score > old)
        )
          localStorage.setItem(
            "arcade-best:" + r.game,
            JSON.stringify(r.score),
          );
        local = true;
      }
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
      if (cloud) {
        r.earned = true;
        sync().catch(() => {});
        return { ok: true, message: "¡Puntaje guardado! +20 XP" };
      }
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
    enabled,
    auth,
    ready,
    progress,
    sync,
    get cloud() {
      return cloud;
    },
    get account() {
      return account;
    },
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
