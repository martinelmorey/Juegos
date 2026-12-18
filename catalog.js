const games = [
  [
    "tetris",
    "Tetris",
    1,
    "Completá líneas",
    "M4 8h24v8H4zM12 16h8v8h-8zM12 8v8m8-8v8",
  ],
  ["snake", "Snake", 0, "Comé y crecé", "M3 24h18v-8H9V8h15m3 15h1"],
  [
    "rem_runner",
    "Rem Runner",
    0,
    "Repará el taller",
    "M3 25h10v-7h9v-7h7M7 5h6v6H7z",
  ],
  [
    "memory",
    "Memory",
    1,
    "Encontrá las parejas",
    "M3 6h11v20H3zM18 6h11v20H18zM8 15v2m15-2v2",
  ],
  ["pong", "Pong", 0, "Llegá a siete", "M4 4v13m24-2v13M13 12h4v4h-4z"],
  [
    "breakout",
    "Breakout",
    0,
    "Rompé el muro",
    "M3 5h7m3 0h7m3 0h6M3 10h7m3 0h7M9 27h14m-7-9h1",
  ],
  [
    "merge",
    "2048",
    1,
    "Uní fichas iguales",
    "M3 10V7h10v8H3v9h10M19 6v10h10M26 6v20",
  ],
  [
    "dodge",
    "Astro Dodge",
    0,
    "Esquivá meteoritos",
    "M16 7 5 27l11-5 11 5zM4 6v2m22-4v4",
  ],
  [
    "connect",
    "Connect 4",
    1,
    "Alineá cuatro",
    "M4 4h24v24H4zM9 23h.5m4-5h.5m4-5h.5m4-5h.5",
  ],
  [
    "whack",
    "Whack-a-Pixel",
    2,
    "Encadená golpes",
    "M4 16h7m10 0h7M16 4v7m0 10v7M8 8l2 2m12 12 2 2M8 24l2-2M22 10l2-2",
  ],
  [
    "reaction",
    "Color Rush",
    2,
    "Tocá al cambiar",
    "M18 3 6 18h9l-1 11 12-16h-9z",
  ],
  [
    "tic",
    "Tic Tac Toe",
    1,
    "Tres en línea",
    "M4 4l10 10m0-10L4 14m14 4h10v10H18z",
  ],
  [
    "simon",
    "Simon Pulse",
    2,
    "Repetí la secuencia",
    "M4 4h9v9H4zM19 4h9v9h-9zM4 19h9v9H4zM19 19h9v9h-9z",
  ],
  [
    "rps",
    "Piedra, papel o tijera",
    1,
    "Ganale a la CPU",
    "M4 5l24 21M4 26 28 5M4 5h6v6H4zm0 16h6v6H4z",
  ],
  [
    "math",
    "Math Sprint",
    2,
    "Resolvé diez cuentas",
    "M3 9h11M8 4v10m11-5h10M4 20l9 9m0-9-9 9m15-7h10m-10 5h10",
  ],
  [
    "maze",
    "Cofre Rush",
    1,
    "Salí del laberinto",
    "M4 28V4h24v24H10V10h12v12h-6v-6",
  ],
];
const grid = document.querySelector(".cards"),
  filters = [...document.querySelectorAll("nav button")];
for (const [key, title, group, copy, path] of games) {
  const a = document.createElement("a");
  a.href =
    key === "tetris"
      ? "tetris/"
      : key === "rem_runner"
        ? "rem-runner/"
        : "game.html?game=" + key;
  a.dataset.group = group;
  a.innerHTML = `<svg aria-hidden="true" viewBox="0 0 32 32"><path d="${path}"/></svg><strong>${title}</strong><small>${copy}</small>`;
  const best = ArcadeScores.personal(key);
  if (best !== null)
    a.lastChild.textContent = "Mejor: " + ArcadeScores.format(key, best);
  grid.append(a);
}
filters.forEach((button, i) => {
  button.setAttribute("aria-pressed", i === 0);
  button.onclick = () => {
    for (const b of filters) b.setAttribute("aria-pressed", button === b);
    for (const a of grid.children)
      a.hidden = i !== 0 && Number(a.dataset.group) !== i - 1;
  };
});
document.querySelector("#random").onclick = () => {
  const pool = grid.querySelectorAll("a:not([hidden])");
  pool[Math.floor(Math.random() * pool.length)].click();
};
