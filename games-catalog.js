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
function list(key) {
  try {
    const value = JSON.parse(ArcadeScores.read(key));
    if (Array.isArray(value))
      return value.filter((id) => games.some(([k]) => k === id));
  } catch {}
  return [];
}
function gamePath(key) {
  if (key === "tetris") return "/tetris/";
  if (key === "rem_runner") return "/rem-runner/";
  return "/game.html?game=" + key;
}

const avatarKeys = [
  "snake",
  "rem_runner",
  "dodge",
  "maze",
  "whack",
  "tetris",
  "pong",
  "simon",
];

// Friendly links are not submissions. Only accept game-specific numeric goals.
function challengeMark(
  id,
  raw = new URLSearchParams(location.search).get("marca"),
) {
  if (!/^\d{1,7}$/.test(raw)) return null;
  const n = Number(raw);
  const limits = new Map([
    ["memory", [8, 5000]],
    ["reaction", [80, 60000]],
    ["math", [0, 10]],
    ["pong", [0, 7]],
    ["tic", [0, 3]],
    ["connect", [0, 3]],
    ["rps", [0, 3]],
    ["maze", [0, 3000]],
    ["snake", [0, 397]],
    ["breakout", [0, 450]],
    ["merge", [0, 50000]],
    ["rem_runner", [0, 50000]],
    ["simon", [0, 200]],
    ["whack", [0, 500000]],
  ]);
  const [min, max] = limits.get(id) || [0, 1000000];
  if (["tic", "connect"].includes(id) && n === 2) return null;
  if ((id === "breakout" && n % 10) || (id === "merge" && n % 4)) return null;
  return n >= min && n <= max ? n : null;
}
function challengeText(game, mark) {
  return (
    ArcadeScores.format(game, mark) +
    (["memory", "reaction"].includes(game) ? " o menos" : " o más")
  );
}
