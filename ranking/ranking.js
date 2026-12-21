(() => {
  const $ = (selector) => document.querySelector(selector);
  const filter = $("#game-filter"),
    results = $("#results"),
    standing = $("#standing");
  const group = document.createElement("optgroup");
  group.label = "Por juego · histórico";
  for (const [key, title] of games) group.append(new Option(title, key));
  filter.append(group);
  let generation = 0;
  function text(tag, value) {
    const el = document.createElement(tag);
    el.textContent = value;
    return el;
  }
  async function load() {
    const request = ++generation;
    const game = filter.value;

    $("#play").href = game ? gamePath(game) : "/#catalogo";
    $("#rules").textContent = !game
      ? "Este mes · Se suma tu mejor puntaje de cada juego."
      : "Histórico · " +
        (game === "memory"
          ? "Gana quien usa menos intentos."
          : game === "reaction"
            ? "Gana el menor tiempo."
            : "Gana el mayor puntaje.");
    results.replaceChildren();
    $("#retry").hidden = true;
    standing.textContent = "Cargando posiciones…";
    try {
      const [rows] = await Promise.all([
        ArcadeScores.ranking(game, 20),
        ArcadeScores.ready,
      ]);
      const alias = ArcadeScores.read("arcade-player-name");
      if (request !== generation) return;
      const index = rows.findIndex((r) =>
        ArcadeScores.cloud
          ? !!r.player_ref && r.player_ref === ArcadeScores.account?.ref
          : !r.player_ref && r.player_name === alias,
      );
      const identity = ArcadeScores.cloud ? "Tu cuenta" : "Tu alias";
      standing.textContent = !rows.length
        ? "Sin récords todavía. ¡Sumá el primero!"
        : !alias && !ArcadeScores.account
          ? ""
          : index === -1
            ? `${identity} no figura en este Top 20.`
            : `${identity} · ${rows[index].player_name} ocupa el puesto ${index + 1}`;
      results.classList.toggle("podium", rows.length >= 3);
      rows.forEach((row, i) => {
        const item = document.createElement("li");
        if (index === i) item.classList.add("mine");
        const rank = text("span", i + 1);
        const duplicate = rows.some(
          (other) => other !== row && other.player_name === row.player_name,
        );
        const tag = duplicate
          ? row.player_ref
            ? " #" + row.player_ref.slice(0, 5)
            : " · Invitado"
          : "";
        const name = text("b", row.player_name + tag);
        const score = text(
          "strong",
          game
            ? ArcadeScores.format(game, row.score)
            : row.total_score.toLocaleString("es-UY") + " pts",
        );
        item.append(rank, name, score);
        if (!game)
          item.append(
            text(
              "small",
              row.games_played === 1 ? "1 juego" : `${row.games_played} juegos`,
            ),
          );
        results.append(item);
      });
    } catch {
      if (request !== generation) return;
      standing.textContent = "Ranking sin conexión. Podés seguir jugando.";
      $("#retry").hidden = false;
    }
  }
  function restore() {
    const key = new URLSearchParams(location.search).get("juego");
    filter.value = games.some(([id]) => id === key) ? key : "";
    load();
  }
  filter.onchange = () => {
    history.pushState(
      null,
      "",
      filter.value ? `/ranking/?juego=${filter.value}` : "/ranking/",
    );
    load();
  };
  window.addEventListener("popstate", restore);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) restore();
  });
  $("#retry").onclick = load;
  restore();
})();
