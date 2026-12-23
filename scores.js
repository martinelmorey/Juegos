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
    run.beforeXP = xp();
    run.daily = recordChallenge(run.game, score);
    if (!cloud) run.earned = recordGuest(run.game, score);
    window.dispatchEvent(new Event("runend"));
  }
  // Local rewards never modify the public ranking or signed account XP.
  function xp() {
    return progress().played * 20 + (cloud ? 0 : missions().bonus);
  }
  // Day rolls over in Uruguay.
  const challenges = [
    ["snake", 3],
    ["merge", 256],
    ["memory", 24],
    ["pong", 4],
    ["breakout", 100],
    ["tetris", 400],
    ["maze", 1800],
  ];
  // The Unix epoch was a Thursday. Week keys represent Monday in Montevideo.
  const cups = [
    ["Copa Retro", ["snake", "breakout", "tetris"]],
    ["Copa Ingenio", ["memory", "merge", "math"]],
    ["Copa Relámpago", ["reaction", "whack", "pong"]],
    ["Copa Aventura", ["maze", "dodge", "rem_runner"]],
  ];
  function weekly(day, data) {
    const week = Math.floor((day + 3) / 7);
    const [name, games] = cups[week % cups.length];
    const completed = games.filter(
      (id) =>
        data?.week === week &&
        Array.isArray(data?.completed) &&
        data.completed.includes(id),
    );
    const medals = Array.isArray(data?.medals)
      ? [
          ...new Set(
            data.medals.filter(
              (w) => Number.isSafeInteger(w) && w >= 0 && w <= week,
            ),
          ),
        ]
      : [];
    return {
      week,
      name,
      games,
      completed,
      medals,
      daysLeft: 7 - ((day + 3) % 7),
      trophies: cups.map(([title], i) => ({
        title,
        count: medals.filter((w) => w % cups.length === i).length,
      })),
    };
  }
  function missions() {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Montevideo",
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(new Date());
    const date = Object.fromEntries(
      parts.map(({ type, value }) => [type, Number(value)]),
    );
    const day = Date.UTC(date.year, date.month - 1, date.day) / 86400000;
    const [game, goal] = challenges[day % challenges.length];
    const key = "rem-missions-v1:" + (userId || "guest");
    let data;
    try {
      data = JSON.parse(raw(key));
    } catch {}
    const played = Array.isArray(data?.played)
      ? data.played.filter((v) => typeof v === "string")
      : [];
    const days = Number.isSafeInteger(data?.days) ? data.days : 0;
    const last = data?.last;
    const count = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
    const active = data?.active;
    const streak =
      active === day || active === day - 1 ? count(data?.streak) : 0;
    return {
      game,
      goal,
      day,
      key,
      played,
      days,
      last,
      done: last === day,
      active,
      streak,
      best: count(data?.best),
      bonus: count(data?.bonus),
      cup: weekly(day, data),
    };
  }
  function watchDay(refresh) {
    let day = missions().day;
    const tick = () => {
      if (document.hidden) return;
      const current = missions().day;
      if (current !== day) {
        day = current;
        refresh();
      }
    };
    setInterval(tick, 15000);
    document.addEventListener("visibilitychange", tick);
  }
  function recordChallenge(game, score) {
    if (cloud && !userId) return false;
    const m = missions();
    const won =
      !m.done &&
      game === m.game &&
      (game === "memory" ? score >= 8 && score <= m.goal : score >= m.goal);
    const fresh = m.active !== m.day;
    const streak = m.streak + Number(fresh);
    const streakXP = !cloud && fresh && streak % 3 === 0 ? 30 : 0;
    const dailyXP = !cloud && won ? 50 : 0;
    const { week, games, completed, medals, name } = m.cup;
    const advanced = games.includes(game) && !completed.includes(game);
    if (advanced) completed.push(game);
    const champion =
      advanced && completed.length === games.length && !medals.includes(week);
    if (champion) medals.push(week);
    if (!m.played.includes(game)) m.played.push(game);
    try {
      localStorage.setItem(
        m.key,
        JSON.stringify({
          week,
          completed,
          medals,
          active: m.day,
          streak,
          best: Math.max(m.best, streak),
          bonus: m.bonus + dailyXP + streakXP,
          played: m.played,
          days: m.days + Number(won),
          last: won ? m.day : m.last,
        }),
      );
      Object.assign(run, { dailyXP, streakXP, streak });
      if (advanced)
        run.cup = champion
          ? `★ ${name} · ${medals.length === 1 ? "Prisma desbloqueada" : "Insignia ganada"}`
          : `${name} · ${completed.length}/${games.length}`;
      return won;
    } catch {
      return false;
    }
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
      (game === "memory"
        ? " intentos"
        : game === "reaction"
          ? " ms"
          : n === 1
            ? " pt"
            : " pts")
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
    missions,
    watchDay,
    xp,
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
