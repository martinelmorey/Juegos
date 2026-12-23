const grid = document.querySelector(".cards"),
  filters = [...document.querySelectorAll(".filters button")];
const favorites = new Set(list("rem-stars"));
const tiles = new Map();
let filter = 0;
function render() {
  filters.forEach((b, i) => b.setAttribute("aria-pressed", i === filter));
  for (const [key, { tile, star, group }] of tiles) {
    star.setAttribute("aria-pressed", favorites.has(key));
    tile.hidden =
      filter === 4 ? !favorites.has(key) : filter !== 0 && group !== filter - 1;
  }
  const empty = !grid.querySelector("article:not([hidden])");
  document.querySelector("#empty").hidden = !empty;
  document.querySelector("#random").disabled = empty;
}
for (const [key, title, group, copy] of games) {
  const tile = document.createElement("article"),
    a = document.createElement("a"),
    star = document.createElement("button");
  tile.dataset.id = key;
  a.href = gamePath(key);
  a.innerHTML = `<div class="scene"><img alt="" src="assets/neo/${key}.png"></div><strong>${title}</strong><small>${copy}</small>`;
  ArcadeScores.ready.then(() => {
    const best = ArcadeScores.personal(key);
    if (best !== null)
      a.lastChild.textContent = "Mejor: " + ArcadeScores.format(key, best);
  });
  star.setAttribute("aria-label", "Favorito: " + title);

  star.onclick = () => {
    if (favorites.has(key)) favorites.delete(key);
    else favorites.add(key);
    try {
      localStorage.setItem("rem-stars", JSON.stringify([...favorites]));
    } catch {}
    render();
  };
  tile.append(a, star);
  grid.append(tile);
  tiles.set(key, { tile, star, group, a });
}
filters.forEach(
  (button, i) =>
    (button.onclick = () => {
      filter = i;
      render();
    }),
);
document.querySelector("#random").onclick = () => {
  const pool = grid.querySelectorAll("article:not([hidden]) a");
  if (pool.length) pool[Math.floor(Math.random() * pool.length)].click();
};
function refresh() {
  const m = ArcadeScores.missions(),
    xp = ArcadeScores.xp();
  const pilot = document.querySelector("#pilot");
  const avatar = ArcadeScores.read("rem-avatar");
  pilot.querySelector("img").src =
    `assets/neo/${avatarKeys.includes(avatar) ? avatar : "snake"}.png`;
  pilot.querySelector("b").textContent =
    ArcadeScores.read("arcade-player-name") || "Jugador 01";
  pilot.querySelector("small").textContent =
    `Nivel ${1 + Math.floor(xp / 100)} · ${xp} XP`;
  pilot.querySelector("progress").value = xp % 100;
  pilot.querySelector("strong").textContent =
    `Racha · ${m.streak} ${m.streak === 1 ? "día" : "días"}`;
  const params = new URLSearchParams(location.search);
  const rival = params.get("duelo"),
    mark = challengeMark(rival);
  const duel = tiles.has(rival) && mark !== null;
  const id = duel ? rival : m.game;
  document.querySelector("h1").textContent = games.find(
    ([key]) => key === id,
  )[1];
  document.querySelector("#daily-art").src = `assets/neo/${id}.png`;
  document.querySelector("#daily-label").textContent = duel
    ? "DESAFÍO DE AMIGOS"
    : m.done
      ? "★ RETO COMPLETADO"
      : "RETO DEL DÍA" + (ArcadeScores.cloud ? "" : " · +50 XP");
  document.querySelector("#goal").textContent = duel
    ? challengeText(id, mark)
    : m.done
      ? "¡Volvé mañana por otro reto!"
      : id === "memory"
        ? `Hasta ${m.goal} intentos`
        : `Sumá ${m.goal} puntos o más`;
  const link = document.querySelector("#featured");
  const path = new URL(tiles.get(id).a.href);
  if (duel) path.searchParams.set("marca", mark);
  link.href = path.href;
  link.textContent = duel
    ? "Aceptar desafío"
    : m.done
      ? "Jugar de nuevo"
      : "Jugar";
  document.querySelector("#back-daily").hidden = !duel;
  const recent = document.querySelector("#recent"),
    ids = list("rem-recent");
  recent.hidden = !ids.length;
  recent.replaceChildren("Seguí jugando");
  for (const key of ids.slice(0, 4)) {
    const a = document.createElement("a");
    a.href = tiles.get(key).a.href;
    a.textContent = tiles.get(key).a.querySelector("strong").textContent;
    recent.append(a);
  }
}
render();
refresh();
ArcadeScores.ready.then(refresh);
ArcadeScores.watchDay(refresh);
window.addEventListener("pageshow", refresh);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
window.addEventListener("storage", refresh);
