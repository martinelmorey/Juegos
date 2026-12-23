function renderProgress({ played, alias, avatar }, xp = played * 20) {
  const level = 1 + Math.floor(xp / 100);
  const $ = (id) => document.getElementById(id);
  $("portrait").src =
    `/assets/neo/${avatarKeys.includes(avatar) ? avatar : "snake"}.png`;
  $("player").textContent = alias || "Jugador 01";
  $("level").textContent = `Nivel ${level}`;
  $("xp").textContent = `${xp} XP`;
  $("meter").value = xp % 100;
  $("next").textContent =
    `${played} ${played === 1 ? "partida" : "partidas"} · ${100 - (xp % 100)} XP para subir`;
  $("progress").hidden = false;
}
(async () => {
  const $ = (id) => document.getElementById(id),
    scores = ArcadeScores;
  const params = new URLSearchParams(location.search);
  const note = (message) => {
    $("auth-note").textContent = message;
  };
  if (params.has("perfil")) {
    $("local-area").hidden = true;
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) location.reload();
    });
    document.querySelector("h1").textContent = "Perfil";
    $("mode").textContent = "TARJETA PÚBLICA";
    const player = params.get("perfil");
    try {
      if (!scores.enabled || !/^[0-9a-f-]{36}$/i.test(player)) throw Error();
      const card = await scores.api("rpc/arcade_card", { player });
      if (!card) throw Error();
      renderProgress(card);
      document.title = card.alias + " · REM Arcade";
      $("progress-tip").textContent =
        "Compartí esta tarjeta copiando la dirección de la página.";
    } catch {
      $("progress-tip").textContent = "Perfil privado o no disponible.";
    }
    return;
  }
  $("profile-form").hidden = true;
  const ok = await scores.ready;
  $("logout").hidden = !scores.cloud;
  $("logout").onclick = async () => {
    try {
      const { error } = await (await scores.auth()).signOut({ scope: "local" });
      if (error) throw error;
      location.replace("/mi-arcade/");
    } catch {
      note("No se pudo cerrar la sesión. Revisá tu conexión y reintentá.");
    }
  };
  if (!ok) {
    $("mode").textContent = "SIN CONEXIÓN";
    note("No se pudo abrir tu cuenta. Revisá la conexión o pedí otro enlace.");
    const retry = document.createElement("a");
    retry.href = "/mi-arcade/";
    retry.textContent = "Reintentar";
    retry.className = "hub-link";
    $("auth-note").after(retry);
    return;
  }
  $("profile-form").hidden = false;
  $("mode").textContent = scores.cloud
    ? "CUENTA · SINCRONIZADA"
    : "INVITADO · ESTE NAVEGADOR";
  $("progress-tip").textContent =
    (scores.cloud
      ? "Sumás 20 XP por partida guardada en el ranking."
      : "Sumás 20 XP por partida terminada en este navegador, 50 XP por el reto diario y 30 XP cada 3 días de racha.") +
    " Los XP no cambian tu posición.";
  if (!scores.enabled || scores.cloud) return;
  const redirectTo = location.origin + "/mi-arcade/";
  $("login").hidden = false;
  $("google").hidden = !window.SUPABASE_CONFIG.google;
  async function login(provider) {
    const buttons = $("login").querySelectorAll("button");
    buttons.forEach((b) => (b.disabled = true));
    note("Conectando…");
    try {
      const client = await scores.auth();
      const { error } =
        provider === "google"
          ? await client.signInWithOAuth({ provider, options: { redirectTo } })
          : await client.signInWithOtp({
              email: $("email").value.trim(),
              options: { emailRedirectTo: redirectTo },
            });
      if (error) throw error;
      note(
        provider === "google"
          ? "Abriendo Google…"
          : "Revisá tu correo y abrí el enlace en este mismo navegador.",
      );
    } catch {
      note("No se pudo iniciar sesión. Revisá tus datos y volvé a intentar.");
    } finally {
      buttons.forEach((b) => (b.disabled = false));
    }
  }
  $("google").onclick = () => login("google");
  $("email-login").onsubmit = (e) => {
    e.preventDefault();
    login("email");
  };
})();
