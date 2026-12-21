(() => {
  const { ranking, format, personal, read, save } = ArcadeScores;
  const game = document.body.dataset.game;
  function render(el, rows, fmt) {
    el.replaceChildren();
    for (const row of rows) {
      const li = document.createElement("li"),
        b = document.createElement("b"),
        v = document.createElement("span");
      b.textContent = row.player_name;
      v.textContent = fmt(row);
      li.append(b, v);
      el.append(li);
    }
    if (!rows.length) el.textContent = "Sin récords todavía";
  }
  const home = document.querySelector("#home-ranking");
  if (home) {
    ranking()
      .then((rows) =>
        render(home, rows.slice(0, 3), (r) => r.total_score + " pts"),
      )
      .catch(
        () =>
          (home.textContent =
            "Ranking no disponible · Podés jugar y guardar en este dispositivo."),
      );
    return;
  }
  const root = document.querySelector("#records");
  if (!root) return;
  root.innerHTML = `<div class="record-head"><h2>Récords</h2><span>Esta partida</span></div><label class="name-label">Tu nombre<input id="player-name" maxlength="16" placeholder="MARTIN" autocomplete="nickname"></label><button id="save-score" class="game-btn">Guardar puntaje de sesión</button><p id="record-note">Guardá tu puntaje al terminar una partida.</p><div class="record-columns"><section><h3>Por juego</h3><ol id="game-records"></ol></section><section><h3>General del mes</h3><ol id="month-records"></ol></section></div>`;
  const name = root.querySelector("#player-name"),
    note = root.querySelector("#record-note"),
    button = root.querySelector("#save-score");
  const link = document.createElement("a");
  link.className = "ranking-link";
  link.href = "/ranking/?juego=" + encodeURIComponent(game);
  link.textContent = "Ver ranking del juego →";
  link.hidden = true;
  note.after(link);
  ArcadeScores.ready.then(() => {
    if (!name.value && ArcadeScores.account?.alias)
      name.value = ArcadeScores.account.alias;
  });
  name.value = read("arcade-player-name") || "";
  note.setAttribute("role", "status");
  const list = root.querySelector("#game-records"),
    month = root.querySelector("#month-records");
  function load() {
    ranking(game)
      .then((rows) => render(list, rows, (r) => format(game, r.score)))
      .catch(() => (list.textContent = "Sin conexión"));
    ranking()
      .then((rows) => render(month, rows, (r) => r.total_score + " pts"))
      .catch(() => (month.textContent = "Sin conexión"));
  }
  function reset() {
    link.hidden = true;
    button.disabled = false;
    note.textContent =
      "Tu resultado: " + format(game, ArcadeScores.current.score);
    if (ArcadeScores.current.earned) note.textContent += " · +20 XP";
    const best = personal(game);
    if (best !== null)
      note.textContent +=
        (ArcadeScores.cloud ? " · Mejor de cuenta: " : " · Mejor local: ") +
        format(game, best);
    load();
  }
  window.addEventListener("runend", reset);
  button.onclick = async () => {
    const run = ArcadeScores.current;
    button.disabled = true;
    note.textContent = "Guardando…";
    const result = await save(name.value);
    if (run !== ArcadeScores.current) return;
    note.textContent = result.message;
    button.disabled = !!result.ok;
    if (result.ok) {
      link.hidden = false;
      load();
    }
  };
})();
