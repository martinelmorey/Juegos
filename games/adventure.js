window.ArcadeGames ??= {};
window.ArcadeGames.maze = function ({
  stage,
  score,
  status,
  set,
  canvas,
  paintArena,
}) {
  let clean = () => {};
  let level = 1,
    grid,
    player,
    goal,
    startTime = playClock.now(),
    lastTime = 0,
    live = true,
    frameId;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = canvas(380, 380),
    progress = document.createElement("div");
  const skin = ArcadeClub.paint("maze", ctx.canvas);
  score.setAttribute("aria-label", "Puntaje restante");
  ctx.canvas.setAttribute("aria-label", "Mapa del Cofre Rush, nivel 1 de 3");
  progress.className = "maze-progress";
  progress.setAttribute("aria-label", "Progreso: nivel 1 de 3");
  progress.innerHTML =
    '<strong>Nivel 1 de 3</strong><span data-level="1">01</span><span data-level="2">02</span><span data-level="3">03</span>';
  stage.prepend(progress);
  function updateProgress() {
    progress.querySelectorAll("[data-level]").forEach((step, index) => {
      if (index + 1 === level) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    });
    progress.setAttribute("aria-label", "Progreso: nivel " + level + " de 3");
    progress.querySelector("strong").textContent = "Nivel " + level + " de 3";
    ctx.canvas.setAttribute(
      "aria-label",
      "Mapa del Cofre Rush, nivel " + level + " de 3",
    );
  }
  function build(size) {
    let cells = Array.from({ length: size }, () => Array(size).fill(1)),
      dirs = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
      ];
    function carve(x, y) {
      cells[y][x] = 0;
      dirs.slice()
        .sort(() => Math.random() - 0.5)
        .forEach((d) => {
          let nx = x + d[0],
            ny = y + d[1];
          if (
            nx > 0 &&
            ny > 0 &&
            nx < size - 1 &&
            ny < size - 1 &&
            cells[ny][nx]
          ) {
            cells[y + d[1] / 2][x + d[0] / 2] = 0;
            carve(nx, ny);
          }
        });
    }
    carve(1, 1);
    return cells;
  }
  let keyCell, vault, gems = 0;
  const id = (x, y) => y * grid.length + x;
  function placeVault(size) {
    // The carved maze is a tree. The key stays on the main route; only
    // treasure hunters need to visit the locked cul-de-sac.
    const start = id(1, 1), queue = [start], parents = new Map([[start, null]]);
    const leaves = [];
    for (const cell of queue) {
      let children = 0;
      for (const next of [cell - 1, cell + 1, cell - size, cell + size]) {
        if (parents.has(next) || grid[Math.floor(next / size)][next % size] === 1) continue;
        parents.set(next, cell);
        queue.push(next);
        children++;
      }
      if (!children) leaves.push(cell);
    }
    const path = [];
    for (let cell = id(goal.x, goal.y); cell !== null; cell = parents.get(cell)) path.push(cell);
    keyCell = path[Math.floor(path.length * .65)];
    // Ignore branches beyond the exit: touching the chest ends this level.
    vault = leaves.reverse().find(leaf => {
      for (let cell = leaf; cell !== null; cell = parents.get(cell)) {
        if (cell === path[0]) return false;
      }
      return true;
    }) ?? path[2];
    progress.dataset.vault = "locked";
  }
  function drawLoot(time, unit) {
    function sprite(cell, rows, color) {
      ctx.save();
      ctx.translate(cell % grid.length * unit, Math.floor(cell / grid.length) * unit);
      ctx.scale(unit / 11, unit / 11);
      if (!reduced.matches) ctx.translate(0, Math.sin(time / 240) * .55);
      ctx.fillStyle = color;
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) if (row[x] === "1") ctx.fillRect(x + 1, y + 2, 1.08, 1.08);
      });
      ctx.restore();
    }
    if (keyCell !== null) sprite(keyCell, ["01110","10001","100011111","100010101","01110","000000001"], "#ffe46e");
    if (vault !== null) {
      if (keyCell !== null) sprite(vault, ["0011111","0010001","01111111","01110111","01110111","01111111","01111111"], "#ff82be");
      else sprite(vault, ["0011111","01111111","111111111","01111111","0011111","000111","00001"], "#54f6dc");
    }
  }
  function load() {
    let size = 9 + level * 4;
    grid = build(size);
    player = { x: 1, y: 1 };
    goal = { x: size - 2, y: size - 2 };
    grid[goal.y][goal.x] = 2;
    placeVault(size);
    updateProgress();
    set(
      Math.max(0, 3000 - Math.round((playClock.now() - startTime) / 10)),
      "Nivel " + level + " de 3 · Encontrá el cofre",
    );
  }
  function updateTelemetry(elapsed) {
    score.textContent = Math.max(0, 3000 - Math.round(elapsed * 10));
    status.textContent =
      (keyCell !== null ? "Buscá la llave" : vault !== null ? "Gema libre" : `Gemas ${gems}/3`) + " · " + elapsed.toFixed(1) + " s";
  }
  function move(dx, dy) {
    if (!live) return;
    let nx = player.x + dx,
      ny = player.y + dy;
    if (grid[ny] && grid[ny][nx] !== 1) {
      const cell = id(nx, ny);
      if (cell === vault && keyCell !== null) return;
      if (cell === keyCell || cell === vault) {
        if (cell === keyCell) {
          keyCell = null;
          progress.dataset.vault = "open";
        } else {
          vault = null;
          gems++;
          progress.dataset.vault = "collected";
        }
        window.ArcadeFX?.reward();
      }
      player = { x: nx, y: ny };
      window.ArcadeFX?.hit((nx + ny) % 2);
      if (player.x === goal.x && player.y === goal.y) {
        if (level === 3) finish();
        else {
          window.ArcadeFX?.reward();
          level++;
          load();
        }
      }
    }
  }
  function draw(time) {
    if (!live) return;
    let elapsed = (time - startTime) / 1000,
      size = grid.length,
      unit = 380 / size;
    paintArena(ctx, 380, 380);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        if (grid[y][x] === 1) {
          ctx.fillStyle = (x + y) % 2 ? "#40308e" : "#4d38a4";
          ctx.fillRect(x * unit, y * unit, unit, unit);
          ctx.strokeStyle = skin?.[1] ?? "#9679ff";
          ctx.lineWidth = Math.max(1, unit * 0.055);
          ctx.strokeRect(
            x * unit + unit * 0.08,
            y * unit + unit * 0.08,
            unit * 0.84,
            unit * 0.84,
          );
        }
        if (grid[y][x] === 2) {
          const shine = reduced.matches ? 0 : Math.max(0, Math.cos(time / 260));
          ctx.fillStyle = "#ffe46e";
          ctx.fillRect(
            x * unit + unit * 0.14,
            y * unit + unit * 0.22,
            unit * 0.72,
            unit * 0.6,
          );
          ctx.fillStyle = "#fff9ce";
          ctx.fillRect((x + .18) * unit, (y + .24) * unit, (.21 + shine * .4) * unit, .09 * unit);
          ctx.fillStyle = "#ff824d";
          ctx.fillRect(
            x * unit + unit * 0.14,
            y * unit + unit * 0.42,
            unit * 0.72,
            unit * 0.13,
          );
          ctx.fillStyle = "#000";
          ctx.fillRect(
            x * unit + unit * 0.44,
            y * unit + unit * 0.4,
            unit * 0.12,
            unit * 0.22,
          );
        }
      }
    drawLoot(time, unit);
    if (skin.length) {
      // Pixel explorer, aligned to the same cell as the classic marker.
      const pixels = ["0011100", "0111110", "1111111", "1200021", "1222221", "0111110", "0100010"];
      const step = unit / 9;
      pixels.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === "0") continue;
          ctx.fillStyle = row[x] === "1" ? skin[0] : skin[2];
          ctx.fillRect(player.x * unit + (x + 1) * step, player.y * unit + (y + 1) * step, step + 0.25, step + 0.25);
        }
      });
    } else {
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#4affc2";
      ctx.lineWidth = Math.max(2, unit * 0.12);
      ctx.beginPath();
      ctx.arc(
        player.x * unit + unit / 2,
        player.y * unit + unit / 2,
        unit * 0.27,
        0,
        7,
      );
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#000";
      ctx.fillRect(
        player.x * unit + unit * 0.43,
        player.y * unit + unit * 0.3,
        unit * 0.14,
        unit * 0.4,
      );
    }
    if (time - lastTime > 150) {
      lastTime = time;
      updateTelemetry(elapsed);
    }
    frameId = playClock.frame(draw);
  }
  function finish() {
    live = false;
    let seconds = (playClock.now() - startTime) / 1000,
      coupon =
        seconds <= 30 ? "REM20OFF" : seconds <= 60 ? "REM15OFF" : "REM10OHH",
      box = document.createElement("div");
    box.className = "coupon-win";
    box.innerHTML =
      "<small>COFRE ABIERTO EN " +
      seconds.toFixed(1) +
      " SEGUNDOS</small><strong>" +
      coupon +
      "</strong><span>Copiá tu cupón de descuento · Gemas " + gems + "/3</span>";
    stage.append(box);
    set(
      Math.max(0, 3000 - Math.round(seconds * 10)),
      "¡Completaste los 3 niveles!",
      true,
    );
  }
  const keydown = (e) => {
    if (!live) return;
    let map = {
      ArrowUp: [0, -1],
      w: [0, -1],
      ArrowDown: [0, 1],
      s: [0, 1],
      ArrowLeft: [-1, 0],
      a: [-1, 0],
      ArrowRight: [1, 0],
      d: [1, 0],
    }[e.key];
    if (map) {
      e.preventDefault();
      move(map[0], map[1]);
    }
  };
  document.addEventListener("keydown", keydown);
  clean = () => {
    live = false;
    playClock.cancelFrame(frameId);
    document.removeEventListener("keydown", keydown);
  };
  load();
  frameId = playClock.frame(draw);
  return clean;
};

// Legacy deep link; the catalog opens the full Rem Runner game instead.
window.ArcadeGames.platformer = function ({ canvas, paintArena, set }) {
  let clean;
  const ctx = canvas(640, 360);
  let player,
    coins,
    won = false,
    live = true,
    left = false,
    right = false,
    jump = false;
  const platforms = [
    { x: 0, y: 332, w: 640, h: 28 },
    { x: 86, y: 270, w: 100, h: 14 },
    { x: 234, y: 214, w: 104, h: 14 },
    { x: 392, y: 260, w: 90, h: 14 },
    { x: 510, y: 192, w: 86, h: 14 },
  ];
  function reset() {
    player = { x: 24, y: 290, w: 22, h: 30, vx: 0, vy: 0, ground: false };
    coins = [
      { x: 135, y: 238 },
      { x: 282, y: 181 },
      { x: 438, y: 228 },
      { x: 550, y: 160 },
    ];
    won = false;
    set(0, "Monedas 0 de 4 · Llegá a la bandera");
  }
  function tick(time) {
    if (!live) return;
    const dt = 1000 / 60;
    if (!won) {
      player.vx = (left ? -1 : right ? 1 : 0) * 0.22 * dt;
      player.x = Math.max(0, Math.min(618, player.x + player.vx));
      if (jump && player.ground) {
        player.vy = -0.52 * dt;
        player.ground = false;
      }
      jump = false;
      let oldY = player.y;
      player.vy += 0.0015 * dt * dt;
      player.y += player.vy;
      player.ground = false;
      platforms.forEach((p) => {
        if (
          player.vy >= 0 &&
          oldY + player.h <= p.y + 2 &&
          player.y + player.h >= p.y &&
          player.x + player.w > p.x &&
          player.x < p.x + p.w
        ) {
          player.y = p.y - player.h;
          player.vy = 0;
          player.ground = true;
        }
      });
      coins = coins.filter((c) => {
        let hit =
          Math.abs(player.x + 11 - c.x) < 19 &&
          Math.abs(player.y + 15 - c.y) < 22;
        if (hit)
          set(
            (4 - coins.length + 1) * 100,
            "Monedas " + (4 - coins.length + 1) + " de 4",
          );
        return !hit;
      });
      if (player.x > 596 && player.y + player.h >= 300) {
        won = true;
        set(
          (4 - coins.length) * 100 + 500,
          "¡Meta alcanzada! Puntaje final guardable",
          true,
        );
      }
      if (player.y > 390) reset();
    }
    paintArena(ctx, 640, 360);
    ctx.strokeStyle = "rgba(15,143,56,.24)";
    for (let x = 0; x < 640; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 360);
      ctx.stroke();
    }
    platforms.forEach((p) => {
      ctx.fillStyle = "#0f8f38";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#fff";
      ctx.fillRect(p.x, p.y, p.w, 3);
    });
    coins.forEach((c, i) => {
      let r = 7 + Math.sin(time * 0.008 + i) * 2;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#0f8f38";
      ctx.fillRect(c.x - 2, c.y - 2, 4, 4);
    });
    ctx.fillStyle = "#fff";
    ctx.fillRect(602, 252, 4, 80);
    ctx.fillStyle = "#0f8f38";
    ctx.beginPath();
    ctx.moveTo(606, 252);
    ctx.lineTo(632, 261);
    ctx.lineTo(606, 270);
    ctx.fill();
    ctx.fillStyle = "#0f8f38";
    ctx.fillRect(player.x, player.y, player.w, player.h);
    ctx.fillStyle = "#fff";
    ctx.fillRect(player.x + 5, player.y + 6, 12, 8);
    if (won) {
      ctx.fillStyle = "rgba(0,0,0,.82)";
      ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = "#fff";
      ctx.font = "700 30px Arial";
      ctx.textAlign = "center";
      ctx.fillText("META ALCANZADA", 320, 160);
      ctx.fillStyle = "#0f8f38";
      ctx.font = "700 17px Arial";
      ctx.fillText("REINICIÁ PARA OTRA CARRERA", 320, 195);
    }
  }
  const kd = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a") left = true;
      if (e.key === "ArrowRight" || e.key === "d") right = true;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === " ") jump = true;
    },
    ku = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a") left = false;
      if (e.key === "ArrowRight" || e.key === "d") right = false;
    };
  document.addEventListener("keydown", kd);
  document.addEventListener("keyup", ku);
  clean = () => {
    live = false;
    document.removeEventListener("keydown", kd);
    document.removeEventListener("keyup", ku);
  };
  reset();
  fixedLoop(tick, () => live && !won);
  return clean;
};
