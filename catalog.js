const games = [
  ["tetris", "Tetris", 1, "Completá líneas"],
  ["snake", "Snake", 0, "Comé y crecé"],
  ["rem_runner", "Rem Runner", 0, "Repará el taller"],
  ["memory", "Memory", 1, "Encontrá las parejas"],
  ["pong", "Pong", 0, "Llegá a siete"],
  ["breakout", "Breakout", 0, "Rompé el muro"],
  ["merge", "2048", 1, "Uní fichas iguales"],
  ["dodge", "Astro Dodge", 0, "Esquivá meteoritos"],
  ["connect", "Connect 4", 1, "Alineá cuatro"],
  ["whack", "Whack-a-Pixel", 2, "Encadená golpes"],
  ["reaction", "Color Rush", 2, "Tocá al cambiar"],
  ["tic", "Tic Tac Toe", 1, "Tres en línea"],
  ["simon", "Simon Pulse", 2, "Repetí la secuencia"],
  ["rps", "Piedra, papel o tijera", 1, "Ganale a la CPU"],
  ["math", "Math Sprint", 2, "Resolvé diez cuentas"],
  ["maze", "Cofre Rush", 1, "Salí del laberinto"],
];
const grid = document.querySelector(".cards"),
  filters = [...document.querySelectorAll("nav button")];
function list(key) {
  try {
    const value = JSON.parse(ArcadeScores.read(key));
    if (Array.isArray(value))
      return value.filter((id) => games.some(([k]) => k === id));
  } catch {}
  return [];
}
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
  a.href =
    key === "tetris"
      ? "tetris/"
      : key === "rem_runner"
        ? "rem-runner/"
        : "game.html?game=" + key;
  a.innerHTML = `<div class="scene"><img alt="" src="assets/neo/${key}.png"></div><strong>${title}</strong><small>${copy}</small>`;
  const best = ArcadeScores.personal(key);
  if (best !== null)
    a.lastChild.textContent = "Mejor: " + ArcadeScores.format(key, best);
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
  const now = new Date();
  const day =
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  const [id, title] = games[day % games.length];
  document.querySelector("h1").textContent = title;
  document.querySelector("#featured").href = tiles.get(id).a.href;
  const recent = document.querySelector("#recent"),
    ids = list("rem-recent");
  recent.hidden = !ids.length;
  recent.replaceChildren("Recientes");
  for (const key of ids.slice(0, 4)) {
    const a = document.createElement("a");
    a.href = tiles.get(key).a.href;
    a.textContent = tiles.get(key).a.querySelector("strong").textContent;
    recent.append(a);
  }
}
render();
refresh();
window.addEventListener("pageshow", refresh);
