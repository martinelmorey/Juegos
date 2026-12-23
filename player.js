(() => {
  const game = document.body.dataset.game?.replace("-", "_");
  const entry = games.find(([id]) => id === game);
  if (!entry) return;
  const runner = game === "rem_runner";
  const mark = challengeMark(game);
  const lower = ["memory", "reaction"].includes(game);
  const scores = ArcadeScores;
  const card = document.createElement("section");
  card.id = "round-card";
  card.hidden = true;
  card.setAttribute("aria-label", "Resultado de la partida");
  card.innerHTML = `
    <button type="button" class="dismiss" aria-label="Cerrar resultado">×</button>
    <div role="status">
      <b class="verdict"></b>
      <strong class="points"></strong>
      <div class="compare"></div>
      <div class="reward"></div>
      <div class="cup-result"></div>
      <div class="level"></div>
    </div>
    <div class="track"><div></div></div>
    <button type="button" class="again">Volver a jugar</button>
    <a class="share" target="_blank" rel="noopener noreferrer">Desafiar por WhatsApp ↗</a>`;
  const el = (selector) => card.querySelector(selector);
  const verdict = document.querySelector("#neo-result");
  if (!verdict) return;
  verdict.removeAttribute("role");
  el(".verdict").replaceWith(verdict);
  if (runner) {
    const panel = document.querySelector("#reward-panel");
    panel.prepend(card);
    const next = document.createElement("button");
    next.className = "next-level";
    next.type = "button";
    next.onclick = () => window.dispatchEvent(new Event("runner-next"));
    el(".again").before(next);
    el(".again").textContent = "Reintentar";
    window.addEventListener("runend", () => {
      next.textContent = panel.dataset.next || "Continuar";
    });
  } else document.body.append(card);
  // Keep the native Tetris start/pause handler and one accessible retry button.
  const start = game === "tetris" && document.querySelector("#start-button");
  const anchor = document.createComment("start");
  const again = el(".again");
  function close() {
    card.hidden = true;
    if (start && anchor.isConnected) {
      start.replaceWith(again);
      start.classList.remove("again");
      anchor.replaceWith(start);
    }
  }
  el(".dismiss").onclick = close;
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key === "Escape" &&
        !document.body.classList.contains("records-open")
      )
        close();
    },
    true,
  );
  el(".again").onclick = () => {
    if (runner) window.dispatchEvent(new Event("runner-retry"));
    else document.querySelector("#restart").click();
  };
  window.addEventListener("runstart", close);
  function updateLevel() {
    const run = scores.current;
    if (!run?.done) return;
    el(".cup-result").textContent = run.cup || "";
    const xp = scores.xp(),
      level = Math.floor(xp / 100) + 1;
    const up = level > Math.floor(run.beforeXP / 100) + 1;
    card.classList.toggle("level-up", up);
    el(".level").textContent =
      `${up ? "★ ¡Subiste al nivel " + level + "!" : "Nivel " + level} · ${xp} XP`;
    el(".track div").style.width = (xp % 100) + "%";
    el(".reward").textContent = [
      run.earned
        ? "+20 XP"
        : scores.cloud
          ? "Guardá para sumar XP"
          : "Sin guardar",
      run.dailyXP ? "Reto +50 XP" : run.daily ? "★ Reto logrado" : "",
      run.streakXP ? "Racha +30 XP" : run.streak ? `Racha: ${run.streak}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  window.addEventListener("profilechange", updateLevel);
  window.addEventListener("runend", () => {
    const { score } = scores.current;
    const best = scores.personal(game);
    const delta = lower ? best - score : score - best;
    if (mark !== null)
      verdict.textContent =
        score === mark
          ? "¡Marca igualada!"
          : (lower ? score < mark : score > mark)
            ? "¡Desafío superado!"
            : "Probá otra vez";
    el(".points").textContent = scores.format(game, score);
    el(".compare").textContent =
      mark !== null
        ? `Meta: ${challengeText(game, mark)}`
        : best === null
          ? entry[1]
          : delta > 0
            ? `Mejoraste en ${scores.format(game, delta)}`
            : `Tu récord: ${scores.format(game, best)}`;
    if (game === "maze") {
      const summary = document.querySelector(".maze-progress")?.dataset.summary;
      if (summary) el(".compare").append(document.createElement("br"), summary);
    }
    const url = new URL("/", location.origin);
    url.searchParams.set("duelo", game);
    url.searchParams.set("marca", score);
    const message = `🕹️ REM Arcade · ${entry[1]}\nHice ${scores.format(game, score)}. ¿Podés igualarme o mejorar mi marca?\n${url}`;
    el(".share").hidden = challengeMark(game, String(score)) === null;
    el(".share").href = `https://wa.me/?text=${encodeURIComponent(message)}`;
    updateLevel();
    if (start && !anchor.isConnected) {
      start.before(anchor);
      start.classList.add("again");
      again.replaceWith(start);
    }
    card.hidden = false;
    if (!runner) el(".again").focus({ preventScroll: true });
  });
})();
