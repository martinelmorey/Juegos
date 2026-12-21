(() => {
  const q = new URLSearchParams(location.search),
    key = q.get("game") || "snake";
  const stage = document.querySelector("#stage"),
    score = document.querySelector("#score"),
    status = document.querySelector("#status"),
    hint = document.querySelector("#hint"),
    restart = document.querySelector("#restart"),
    mobile = document.querySelector("#mobile-controls"),
    recordsToggle = document.querySelector("#records-toggle");
  const info = {
    snake: [
      "02",
      "Snake",
      "Crecé, juntá energía y evitá las paredes y tu propia cola.",
      "Usá las flechas para girar.",
    ],
    pong: [
      "03",
      "Pong",
      "Ganale a la CPU: el primero en llegar a 7 puntos gana.",
      "Mantené ↑ o ↓ para mover la paleta.",
    ],
    breakout: [
      "04",
      "Breakout",
      "Destruí todos los bloques antes de que la pelota caiga.",
      "Arrastrá la paleta o mantené ← y →.",
    ],
    memory: [
      "05",
      "Memory",
      "Descubrí las ocho parejas usando la menor cantidad de turnos.",
      "Tocá dos cartas para compararlas.",
    ],
    merge: [
      "06",
      "2048",
      "Deslizá las fichas y combiná números iguales.",
      "Deslizá sobre el tablero para mover.",
    ],
    dodge: [
      "07",
      "Astro Dodge",
      "Pilotá entre los meteoritos el mayor tiempo posible.",
      "Arrastrá la nave o mantené ← y →.",
    ],
    connect: [
      "08",
      "Connect 4",
      "Formá cuatro fichas seguidas antes que la CPU.",
      "Elegí una columna para soltar una ficha.",
    ],
    whack: [
      "09",
      "Whack-a-Pixel",
      "Atrapá los píxeles brillantes antes de que se acabe el tiempo.",
      "Tocá el píxel verde antes de que desaparezca.",
    ],
    reaction: [
      "10",
      "Color Rush",
      "Esperá verde y reaccioná lo más rápido posible.",
      "Tocá el cuadro solamente cuando cambie a verde.",
    ],
    tic: [
      "11",
      "3 en raya",
      "Formá una línea de tres antes que la CPU.",
      "Tocá una casilla para jugar.",
    ],
    simon: [
      "12",
      "Simon Pulse",
      "Memorizá la secuencia que se enciende y repetila sin errores.",
      "Tocá Jugar y repetí cada pulso.",
    ],
    rps: [
      "13",
      "Piedra Papel",
      "Elegí tu jugada y vencé a la CPU en rondas rápidas.",
      "Tocá una de las tres opciones.",
    ],
    math: [
      "14",
      "Math Sprint",
      "Resolvé operaciones rápidas y encadená respuestas correctas.",
      "Sumás si acertás al primer intento.",
    ],
    maze: [
      "15",
      "Cofre Rush",
      "Superá tres laberintos y llegá al cofre antes de que se agote tu mejor descuento.",
      "Usá las flechas táctiles para encontrar el cofre.",
    ],
    platformer: [
      "16",
      "Rem Runner",
      "Juntá monedas y alcanzá la bandera.",
      "Usá las flechas para correr y saltar.",
    ],
  };
  if (!Object.hasOwn(info, key)) {
    location.replace("./");
    return;
  }
  document.body.dataset.game = key;
  const meta = info[key],
    number = document.querySelector("#number"),
    title = document.querySelector("#title"),
    description = document.querySelector("#description");
  if (number) number.textContent = "JUEGO " + meta[0];
  if (title) title.textContent = meta[1];
  if (description) description.textContent = meta[2];
  hint.textContent = meta[3];
  document.querySelector(".game-first-score small").textContent =
    {
      memory: "Intentos",
      tic: "Turno",
      connect: "Turno",
      reaction: "Tiempo",
      pong: "Marcador",
      simon: "Ronda",
      rps: "Victorias",
    }[key] || "Puntos";
  let clean = () => {};
  const set = (n, s, terminal = false, result = n, victory = false) => {
    if (terminal) ArcadeScores.finish(result, victory);
    else ArcadeScores.resume();
    score.textContent = n;
    status.textContent = s;
    document.body.classList.toggle("game-over", terminal);
    if (recordsToggle) recordsToggle.hidden = !terminal;
    if (!terminal) document.body.classList.remove("records-open");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (score.animate)
      score.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.18)" },
          { transform: "scale(1)" },
        ],
        { duration: 220, easing: "ease-out" },
      );
    if (status.animate)
      status.animate(
        [
          { opacity: 0.35, transform: "translateY(3px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 180, easing: "ease-out" },
      );
  };
  const buttonMap = {
    snake: [
      ["↑", "ArrowUp"],
      ["←", "ArrowLeft"],
      ["↓", "ArrowDown"],
      ["→", "ArrowRight"],
    ],
    pong: [
      ["↑", "ArrowUp"],
      ["↓", "ArrowDown"],
    ],
    breakout: [
      ["←", "ArrowLeft"],
      ["→", "ArrowRight"],
    ],
    merge: [
      ["↑", "ArrowUp"],
      ["←", "ArrowLeft"],
      ["↓", "ArrowDown"],
      ["→", "ArrowRight"],
    ],
    dodge: [
      ["←", "ArrowLeft"],
      ["→", "ArrowRight"],
    ],
    maze: [
      ["↑", "ArrowUp", "Mover arriba"],
      ["←", "ArrowLeft", "Mover izquierda"],
      ["↓", "ArrowDown", "Mover abajo"],
      ["→", "ArrowRight", "Mover derecha"],
    ],
    platformer: [
      ["←", "ArrowLeft"],
      ["↑", "ArrowUp"],
      ["→", "ArrowRight"],
    ],
  };
  const controlLabels = {
    ArrowUp: "Mover arriba",
    ArrowDown: "Mover abajo",
    ArrowLeft: "Mover izquierda",
    ArrowRight: "Mover derecha",
  };
  function setButtons() {
    mobile.innerHTML = "";
    let keys = buttonMap[key] || [];
    keys.forEach((v) => {
      let b = document.createElement("button");
      b.type = "button";
      b.textContent = v[0];
      b.dataset.key = v[1];
      b.setAttribute("aria-label", v[2] || controlLabels[v[1]] || v[0]);
      const press = () =>
          document.dispatchEvent(
            new KeyboardEvent("keydown", { key: v[1], bubbles: true }),
          ),
        release = () =>
          document.dispatchEvent(
            new KeyboardEvent("keyup", { key: v[1], bubbles: true }),
          );
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        press();
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) =>
        b.addEventListener(type, release),
      );
      mobile.append(b);
    });
    mobile.hidden = !keys.length;
  }
  restart.onclick = () => {
    document.body.classList.remove("records-open");
    if (recordsToggle) recordsToggle.hidden = true;
    clean();
    start();
  };
  function canvas(w, h) {
    stage.innerHTML = "";
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.className = "game-canvas";
    stage.append(c);
    return c.getContext("2d");
  }
  function roundRect(g, x, y, w, h, r, fill) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
    g.fillStyle = fill;
    g.fill();
  }
  function cloud(g, x, y, s = 1) {
    g.save();
    g.fillStyle = "rgba(255,255,255,.88)";
    g.beginPath();
    g.arc(x, y, 16 * s, 0, 7);
    g.arc(x + 20 * s, y - 8 * s, 21 * s, 0, 7);
    g.arc(x + 43 * s, y, 16 * s, 0, 7);
    g.fill();
    g.restore();
  }
  function paintArena(g, w, h) {
    g.save();
    if (key === "dodge") {
      let bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#17133c");
      bg.addColorStop(1, "#513a83");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 38; i++) {
        g.globalAlpha = 0.42 + (i % 4) * 0.14;
        g.fillStyle = i % 6 ? "#fff" : "#8cddff";
        g.beginPath();
        g.arc((i * 83) % w, (i * 137) % h, 1 + (i % 3), 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = "rgba(255,255,255,.14)";
      g.beginPath();
      g.arc(w * 0.8, h * 0.18, 48, 0, 7);
      g.fill();
      g.restore();
      return;
    }
    if (key === "pong") {
      let bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#6759b5");
      bg.addColorStop(0.62, "#33285f");
      bg.addColorStop(1, "#ff947b");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,224,138,.82)";
      g.beginPath();
      g.arc(w * 0.5, h * 0.18, 38, 0, 7);
      g.fill();
      g.fillStyle = "#201a46";
      g.fillRect(0, h * 0.15, w, h * 0.2);
      for (let i = 0; i < 32; i++) {
        g.fillStyle =
          i % 3 === 0 ? "#ffcf78" : i % 3 === 1 ? "#7bd594" : "#fff";
        g.beginPath();
        g.arc(8 + i * 19, h * 0.23 + (i % 2) * 11, 3, 0, 7);
        g.fill();
      }
      g.fillStyle = "rgba(255,255,255,.08)";
      g.fillRect(0, h * 0.7, w, h * 0.3);
      g.restore();
      return;
    }
    if (key === "breakout") {
      let bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#ffc1d2");
      bg.addColorStop(1, "#7960b8");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,.48)";
      cloud(g, w * 0.1, h * 0.17, 0.65);
      cloud(g, w * 0.7, h * 0.27, 0.5);
      g.fillStyle = "#604698";
      for (let i = 0; i < 5; i++) {
        let x = (i * w) / 4 - 28;
        g.fillRect(x, h * 0.63, 82, h * 0.37);
        g.beginPath();
        g.moveTo(x, h * 0.63);
        g.lineTo(x + 41, h * 0.48);
        g.lineTo(x + 82, h * 0.63);
        g.fill();
      }
      g.restore();
      return;
    }
    if (key === "snake") {
      let bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#10112d");
      bg.addColorStop(1, "#19143b");
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < 20; y++)
        for (let x = 0; x < 20; x++) {
          if ((x + y) % 2 === 0) {
            g.fillStyle = "rgba(83,226,212,.055)";
            g.fillRect(x * 20, y * 20, 20, 20);
          }
        }
      g.strokeStyle = "rgba(83,226,212,.18)";
      g.lineWidth = 1;
      for (let i = 0; i <= 20; i++) {
        g.beginPath();
        g.moveTo(i * 20, 0);
        g.lineTo(i * 20, h);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i * 20);
        g.lineTo(w, i * 20);
        g.stroke();
      }
      g.strokeStyle = "#374375";
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.strokeStyle = "#59f6cb";
      g.lineWidth = 3;
      [
        [18, 18],
        [w - 18, 18],
        [18, h - 18],
        [w - 18, h - 18],
      ].forEach(([x, y], i) => {
        g.beginPath();
        g.arc(x, y, 5 + (i % 2), 0, 7);
        g.stroke();
      });
      g.fillStyle = "rgba(255,255,255,.24)";
      for (let i = 0; i < 12; i++) {
        let x = 30 + ((i * 67) % 340),
          y = 32 + ((i * 113) % 336);
        g.fillRect(x, y, 2, 2);
      }
      g.restore();
      return;
    }
    if (key === "maze") {
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#59f6cb";
      g.lineWidth = 4;
      g.strokeRect(2, 2, w - 4, h - 4);
      g.restore();
      return;
    }
    let sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, key === "platformer" ? "#0a2416" : "#0b2515");
    sky.addColorStop(0.67, "#215437");
    sky.addColorStop(0.68, "#65ce79");
    sky.addColorStop(1, "#082211");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    cloud(g, w * 0.12, h * 0.14, 0.72);
    cloud(g, w * 0.7, h * 0.22, 0.55);
    g.fillStyle = "rgba(45,151,78,.45)";
    g.beginPath();
    g.ellipse(w * 0.22, h * 0.72, w * 0.34, h * 0.22, 0, 0, 7);
    g.ellipse(w * 0.78, h * 0.72, w * 0.4, h * 0.27, 0, 0, 7);
    g.fill();
    g.restore();
  }
  function start() {
    ArcadeScores.begin(key);
    clean = window.ArcadeGames[key]({
      stage,
      score,
      status,
      hint,
      set,
      canvas,
      roundRect,
      cloud,
      paintArena,
      snakeHitsBody,
      nextSnakeFood,
      ticWinningLine,
      connectWinningLine,
      resolveDodgeFrame,
    });
  }
  function snakeHitsBody(body, head, grows) {
    let limit = body.length - (grows ? 0 : 1);
    return body
      .slice(0, Math.max(0, limit))
      .some((v) => v.x === head.x && v.y === head.y);
  }
  function nextSnakeFood(body, random = Math.random) {
    if (body.length >= 400) return null;
    let occupied = new Set(body.map((v) => v.x + "," + v.y)),
      free = [];
    for (let y = 0; y < 20; y++)
      for (let x = 0; x < 20; x++)
        if (!occupied.has(x + "," + y)) free.push({ x, y });
    return free[Math.min(free.length - 1, Math.floor(random() * free.length))];
  }
  window.snakeRules = Object.freeze({
    hitsBody: snakeHitsBody,
    nextFood: nextSnakeFood,
  });
  function ticWinningLine(board, player) {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
    return lines.find((line) => line.every((i) => board[i] === player)) || null;
  }
  function connectWinningLine(board, player) {
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 7; x++)
        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
          [1, 1],
          [1, -1],
        ]) {
          const line = [0, 1, 2, 3].map((n) => (y + n * dy) * 7 + x + n * dx);
          if (
            line.every(
              (i, n) =>
                x + n * dx >= 0 &&
                x + n * dx < 7 &&
                y + n * dy >= 0 &&
                y + n * dy < 6 &&
                board[i] === player,
            )
          )
            return line;
        }
    return null;
  }
  window.arcadeBoardRules = Object.freeze({
    ticWinningLine,
    connectWinningLine,
  });
  function resolveDodgeFrame(ship, rocks, height) {
    const collision = rocks.some(
      (r) =>
        r.y + r.s > height - 90 &&
        r.y < height - 20 &&
        r.x < ship + 48 &&
        r.x + r.s > ship,
    );
    if (collision) return { collision: true, nearMiss: false };
    const nearMiss = rocks.some(
      (r) => r.y >= height + 50 && Math.abs(r.x + r.s / 2 - (ship + 24)) < 74,
    );
    return { collision: false, nearMiss };
  }
  window.arcadeMotionRules = Object.freeze({ resolveDodgeFrame });

  setButtons();
  start();
})();
