window.ArcadeGames ??= {};
const arcadeMotion = matchMedia("(prefers-reduced-motion: reduce)");
function drawComet(c, ball, color) {
  if (arcadeMotion.matches) return;
  c.save();
  c.shadowBlur = 0;
  c.fillStyle = color;
  for (let i = 1; i <= 5; i++) {
    c.globalAlpha = .72 - i * .12;
    c.beginPath();
    c.arc(ball.x - ball.dx * i * 1.5, ball.y - ball.dy * i * 1.5, 10 - i * 1.45, 0, 7);
    c.fill();
  }
  c.restore();
}
window.ArcadeGames.snake = function ({
  set,
  canvas,
  roundRect,
  paintArena,
  snakeHitsBody,
  nextSnakeFood,
}) {
  let clean = () => {};
  const showHorizon = matchMedia("(max-aspect-ratio: 2/3) and (min-height: 640px)");
  const c = canvas(400, 400),
    S = 20;
  c.canvas.setAttribute("aria-label", "Serpentario de energía REM");
  c.canvas.dataset.head = "10,10";
  c.canvas.dataset.direction = "1,0";
  let body = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
      { x: 7, y: 10 },
    ],
    food = { x: 15, y: 10 },
    dir = { x: 1, y: 0 },
    next = dir,
    pts = 0,
    live = true,
    last = 0,
    burst = null;
  set(0, "Serpentario activo");
  const keydown = (e) => {
    let d = e.key;
    if ((d === "ArrowUp" || d === "w" || d === "W") && dir.y !== 1)
      next = { x: 0, y: -1 };
    if ((d === "ArrowDown" || d === "s" || d === "S") && dir.y !== -1)
      next = { x: 0, y: 1 };
    if ((d === "ArrowLeft" || d === "a" || d === "A") && dir.x !== 1)
      next = { x: -1, y: 0 };
    if ((d === "ArrowRight" || d === "d" || d === "D") && dir.x !== -1)
      next = { x: 1, y: 0 };
  };
  document.addEventListener("keydown", keydown);
  clean = () => {
    live = false;
    document.removeEventListener("keydown", keydown);
  };
  function tick(t) {
    if (!live) return;
    const interval = Math.max(75, 105 - pts * 1.5);
    if (t - last >= interval) {
      last = t - last > 2 * interval ? t : last + interval;
      dir = next;
      let h = { x: body[0].x + dir.x, y: body[0].y + dir.y },
        grows = food && h.x === food.x && h.y === food.y,
        wall = h.x < 0 || h.y < 0 || h.x >= 20 || h.y >= 20,
        self = snakeHitsBody(body, h, grows);
      if (wall || self) {
        live = false;
        c.canvas.dataset.collision = wall ? "wall" : "tail";
        set(
          pts,
          wall ? "Fin — choque con borde" : "Fin — choque con cola",
          true,
        );
        return;
      }
      body.unshift(h);
      if (grows) {
        pts++;
        burst = { x: h.x, y: h.y, at: t };
        set(pts, "¡Energía capturada!");
        food = nextSnakeFood(body);
        if (!food) {
          live = false;
          set(pts, "¡Serpentario completo!", true, pts, true);
        }
      } else body.pop();
      c.canvas.dataset.head = h.x + "," + h.y;
      c.canvas.dataset.direction = dir.x + "," + dir.y;
    }
    paintArena(c, 400, 400);
    if (!showHorizon.matches) window.ArcadeFX?.backdrop(c, 9, 250, 382, 141, .28);
    if (food) {
      c.save();
      c.shadowColor = "#ff719f";
      c.shadowBlur = 16;
      c.fillStyle = "#ff719f";
      c.beginPath();
      c.arc(food.x * S + 10, food.y * S + 11, 8, 0, 7);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(food.x * S + 7, food.y * S + 8, 2, 0, 7);
      c.fill();
      c.strokeStyle = "#4deec7";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(food.x * S + 10, food.y * S + 4);
      c.quadraticCurveTo(
        food.x * S + 15,
        food.y * S,
        food.x * S + 17,
        food.y * S + 5,
      );
      c.stroke();
      c.restore();
    }
    if (body.length > 1) {
      c.save();
      c.strokeStyle = "#4deec7";
      c.lineWidth = 14;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(body[0].x * S + 10, body[0].y * S + 10);
      for (let i = 1; i < body.length; i++)
        c.lineTo(body[i].x * S + 10, body[i].y * S + 10);
      c.stroke();
      c.restore();
    }
    for (let i = body.length - 1; i >= 1; i--) {
      let v = body[i];
      roundRect(
        c,
        v.x * S + 2,
        v.y * S + 2,
        16,
        16,
        6,
        i % 2 ? "#24cfbc" : "#51ffb8",
      );
      if (!arcadeMotion.matches && burst && Math.abs(t - burst.at - i * 45) < 55) {
        c.strokeStyle = "#fff9bc";
        c.lineWidth = 2;
        c.strokeRect(v.x * S + 1, v.y * S + 1, 18, 18);
      }
      if (i % 2 === 0) {
        c.fillStyle = "rgba(255,255,255,.65)";
        c.beginPath();
        c.arc(v.x * S + 10, v.y * S + 10, 2, 0, 7);
        c.fill();
      }
    }
    let h = body[0],
      hx = h.x * S + 1,
      hy = h.y * S + 1;
    roundRect(c, hx, hy, 18, 18, 7, "#fff");
    c.strokeStyle = "#4deec7";
    c.lineWidth = 2;
    c.strokeRect(hx + 1, hy + 1, 16, 16);
    let px = -dir.y,
      py = dir.x,
      fx = h.x * S + 10 + dir.x * 4,
      fy = h.y * S + 10 + dir.y * 4;
    c.fillStyle = "#020604";
    for (let side of [-1, 1]) {
      c.beginPath();
      const excited = !arcadeMotion.matches && burst && t - burst.at < 240;
      c.arc(fx + px * side * 4, fy + py * side * 4, excited ? 3 : 2, 0, 7);
      c.fill();
    }
    c.strokeStyle = "#ff719f";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(h.x * S + 10 + dir.x * 9, h.y * S + 10 + dir.y * 9);
    c.lineTo(h.x * S + 10 + dir.x * 13, h.y * S + 10 + dir.y * 13);
    c.stroke();
    if (!arcadeMotion.matches && burst && t - burst.at < 320) {
      let progress = (t - burst.at) / 320;
      c.strokeStyle = `rgba(255,255,255,${1 - progress})`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(burst.x * S + 10, burst.y * S + 10, 8 + progress * 18, 0, 7);
      c.stroke();
    }
    if (live) playClock.frame(tick);
  }
  playClock.frame(tick);
  return clean;
};
window.ArcadeGames.pong = function ({ set, canvas, roundRect }) {
  let clean = () => {};
  const W = 540,
    H = 1100,
    paddleH = 160;
  const c = canvas(W, H);
  const court = c.canvas;
  court.dataset.world = "pong";
  court.setAttribute("aria-label", "Mesa de Pong neón");
  let me = (H - paddleH) / 2,
    ai = me,
    ball = { x: W / 2, y: H / 2, dx: 5.2, dy: 3.5 },
    player = 0,
    cpu = 0,
    live = true,
    up = false,
    down = false,
    flash = null;
  const sync = () => {
    court.dataset.playerY = Math.round(me);
    court.dataset.ballX = Math.round(ball.x);
    court.dataset.event = flash?.type || "serve";
  };
  const follow = (event) => {
    if (!live) return;
    const r = court.getBoundingClientRect();
    me = Math.max(10, Math.min(H - paddleH - 10, (event.clientY - r.top) * H / r.height - paddleH / 2));
    sync();
  };
  court.addEventListener("pointerdown", (e) => {
    court.setPointerCapture(e.pointerId);
    follow(e);
  });
  court.addEventListener("pointermove", (e) => {
    if (court.hasPointerCapture(e.pointerId)) follow(e);
  });
  set("0 — 0", "Saque · a 7");
  sync();
  const kd = (e) => {
      if (!live) return;
      if (e.key === "ArrowUp" || e.key === "w") {
        up = true;
        set(player + " — " + cpu, "Golpeá arriba");
      }
      if (e.key === "ArrowDown" || e.key === "s") {
        down = true;
        set(player + " — " + cpu, "Golpeá abajo");
      }
    },
    ku = (e) => {
      if (e.key === "ArrowUp" || e.key === "w") up = false;
      if (e.key === "ArrowDown" || e.key === "s") down = false;
    };
  document.addEventListener("keydown", kd);
  document.addEventListener("keyup", ku);
  clean = () => {
    live = false;
    document.removeEventListener("keydown", kd);
    document.removeEventListener("keyup", ku);
  };
  function serve(direction, label) {
    ball = {
      x: W / 2,
      y: H / 2,
      dx: direction * 5.2,
      dy: (Math.random() - 0.5) * 6.5,
    };
    flash = { type: "point", at: playClock.now() };
    set(player + " — " + cpu, label + " · saque");
  }
  function loop(time) {
    if (!live) return;
    me += up ? -8.4 : down ? 8.4 : 0;
    me = Math.max(10, Math.min(H - paddleH - 10, me));
    ai += Math.sign(ball.y - ai - paddleH / 2) * 4;
    ai = Math.max(10, Math.min(H - paddleH - 10, ai));
    ball.x += ball.dx;
    ball.y += ball.dy;
    if (ball.y < 14 || ball.y > H - 14) {
      ball.y = Math.max(14, Math.min(H - 14, ball.y));
      ball.dy *= -1;
    }
    if (
      ball.x < 48 &&
      ball.x > 24 &&
      ball.y > me - 14 &&
      ball.y < me + paddleH + 14 &&
      ball.dx < 0
    ) {
      ball.dx = Math.min(11, Math.abs(ball.dx) * 1.045);
      ball.dy = Math.max(
        -10,
        Math.min(10, ball.dy + (ball.y - (me + paddleH / 2)) * 0.03),
      );
      flash = { type: "hit", at: time, x: ball.x, y: ball.y };
      window.ArcadeFX?.hit(true);
      set(player + " — " + cpu, "¡Golpe!");
    }
    if (
      ball.x > W - 48 &&
      ball.x < W - 24 &&
      ball.y > ai - 14 &&
      ball.y < ai + paddleH + 14 &&
      ball.dx > 0
    ) {
      ball.dx = -Math.min(11, Math.abs(ball.dx) * 1.045);
      ball.dy += (ball.y - (ai + paddleH / 2)) * 0.03;
      flash = { type: "hit", at: time, x: ball.x, y: ball.y };
      window.ArcadeFX?.hit();
      set(player + " — " + cpu, "CPU devuelve");
    }
    if (ball.x < 0) {
      cpu++;
      serve(1, "Punto CPU");
    }
    if (ball.x > W) {
      player++;
      serve(-1, "¡Punto tuyo!");
    }
    if (player === 7 || cpu === 7) {
      live = false;
      set(
        player + " — " + cpu,
        player === 7 ? "¡Ganaste la mesa!" : "La CPU gana",
        true,
        player,
      );
    }
    sync();
    let bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#110d29");
    bg.addColorStop(1, "#271043");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    window.ArcadeFX?.backdrop(c, 0, H - 205, W, 205, .48);
    c.strokeStyle = "rgba(152,92,247,.3)";
    c.lineWidth = 2;
    for (let y = 74; y < H; y += 74) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }
    c.setLineDash([14, 14]);
    c.strokeStyle = "rgba(255,255,255,.62)";
    c.beginPath();
    c.moveTo(W / 2, 0);
    c.lineTo(W / 2, H);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = "#4deec7";
    c.lineWidth = 5;
    c.strokeRect(3, 3, W - 6, H - 6);
    c.fillStyle = "rgba(0,0,0,.76)";
    c.fillRect(196, 14, 148, 42);
    c.font = "800 25px Arial";
    c.textAlign = "center";
    c.fillStyle = "#fff";
    c.fillText(player + "  :  " + cpu, W / 2, 44);
    c.shadowBlur = 20;
    c.shadowColor = "#4deec7";
    roundRect(c, 24, me, 20, paddleH, 4, "#56ffcc");
    c.shadowColor = "#ff659c";
    roundRect(c, W - 44, ai, 20, paddleH, 4, "#ff659c");
    drawComet(c, ball, ball.dx > 0 ? "#56ffcc" : "#ff659c");
    c.shadowColor = "#fff";
    c.beginPath();
    c.arc(ball.x, ball.y, 13, 0, 7);
    c.fillStyle = "#fff";
    c.fill();
    c.shadowBlur = 0;
    if (!arcadeMotion.matches && flash && time - flash.at < 260) {
      c.strokeStyle = flash.type === "hit" ? "#fff" : "#4deec7";
      c.lineWidth = 7;
      c.globalAlpha = 1 - (time - flash.at) / 260;
      if (flash.type === "hit") {
        c.beginPath();
        c.arc(flash.x, flash.y, 12 + (time - flash.at) * .14, 0, 7);
        c.stroke();
      } else c.strokeRect(7, 7, W - 14, H - 14);
      c.globalAlpha = 1;
    }
  }
  fixedLoop(loop, () => live);
  return clean;
};
window.ArcadeGames.breakout = function ({ set, canvas, roundRect }) {
  let clean = () => {};
  const W = 420,
    H = 860,
    paddleY = H - 52;
  const c = canvas(W, H);
  const board = c.canvas,
    br = [];
  board.dataset.world = "breakout";
  board.setAttribute("aria-label", "Tablero Breakout táctil");
  for (let r = 0; r < 5; r++)
    for (let x = 0; x < 9; x++)
      br.push({
        x: 13 + x * 44,
        y: 64 + r * 36,
        on: 1,
        color: ["#ff608a", "#ffab60", "#ffe873", "#5bffbf", "#66ceff"][r],
      });
  let pad = 165,
    ball = { x: 210, y: H - 76, dx: 4, dy: -5.4 },
    live = true,
    running = false,
    pts = 0,
    lives = 3,
    left = false,
    right = false,
    burst = null;
  const sync = () => {
    board.dataset.paddleX = Math.round(pad);
    board.dataset.ballState = running ? "live" : "ready";
    board.dataset.lives = lives;
    board.dataset.remaining = br.filter((v) => v.on).length;
  };
  function ready(message = "Tocá para lanzar") {
    running = false;
    burst = null;
    ball = {
      x: pad + 45,
      y: H - 76,
      dx: (Math.random() > 0.5 ? 1 : -1) * 4,
      dy: -5.4,
    };
    set(pts, lives + (lives === 1 ? " vida · " : " vidas · ") + message);
    sync();
  }
  function pointer(e) {
    const r = board.getBoundingClientRect();
    pad = Math.max(4, Math.min(326, ((e.clientX - r.left) * W) / r.width - 45));
    if (!running && live) {
      ball.x = pad + 45;
      running = true;
      set(
        pts,
        "Pelota en juego · " + br.filter((v) => v.on).length + " bloques",
      );
    }
    sync();
  }
  const kd = (e) => {
      if (!live) return;
      if (e.key === "ArrowLeft" || e.key === "a") left = true;
      if (e.key === "ArrowRight" || e.key === "d") right = true;
      if ((e.key === " " || e.key === "ArrowUp") && !running) {
        running = true;
        set(pts, "Pelota en juego");
      }
    },
    ku = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a") left = false;
      if (e.key === "ArrowRight" || e.key === "d") right = false;
    };
  document.addEventListener("keydown", kd);
  document.addEventListener("keyup", ku);
  board.addEventListener("pointerdown", pointer);
  board.addEventListener("pointermove", (e) => {
    if (e.buttons || e.pointerType === "touch") pointer(e);
  });
  clean = () => {
    live = false;
    document.removeEventListener("keydown", kd);
    document.removeEventListener("keyup", ku);
  };
  ready();
  function loop(time) {
    if (!live) return;
    pad += left ? -7.2 : right ? 7.2 : 0;
    pad = Math.max(4, Math.min(326, pad));
    if (!running) ball.x = pad + 45;
    else {
      ball.x += ball.dx;
      ball.y += ball.dy;
      if (ball.x < 10 || ball.x > W - 10) {
        ball.x = Math.max(10, Math.min(W - 10, ball.x));
        ball.dx *= -1;
      }
      if (ball.y < 10) ball.dy = Math.abs(ball.dy);
      if (
        ball.y > paddleY - 12 &&
        ball.y < paddleY + 28 &&
        ball.x > pad - 8 &&
        ball.x < pad + 98 &&
        ball.dy > 0
      ) {
        ball.dy = -Math.abs(ball.dy);
        ball.dx = Math.max(
          -8,
          Math.min(8, ball.dx + (ball.x - (pad + 45)) * 0.035),
        );
        if (Math.abs(ball.dx) < 1) ball.dx = ball.dx < 0 ? -1 : 1;
        window.ArcadeFX?.hit();
        burst = { x: ball.x, y: paddleY, at: time, type: "paddle" };
      }
      for (const brick of br) {
        if (
          brick.on &&
          ball.x > brick.x &&
          ball.x < brick.x + 40 &&
          ball.y > brick.y &&
          ball.y < brick.y + 26
        ) {
          brick.on = 0;
          ball.dy *= -1;
          pts += 10;
          burst = { x: brick.x + 20, y: brick.y + 13, at: time, type: "brick", color: brick.color };
          set(
            pts,
            "¡Bloque fuera! · " + br.filter((v) => v.on).length + " restantes",
          );
          break;
        }
      }
      if (ball.y > H + 20) {
        lives--;
        if (lives <= 0) {
          live = false;
          running = false;
          set(pts, "Sin vidas · reiniciá", true);
        } else ready("Nuevo saque");
      }
      if (!br.some((v) => v.on)) {
        live = false;
        running = false;
        set(pts, "¡Muro destruido!", true, pts, true);
      }
    }
    sync();
    let bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#271441");
    bg.addColorStop(1, "#0a0a21");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    window.ArcadeFX?.backdrop(c, 0, H - 280, W, 160, .42);
    c.fillStyle = "rgba(152,92,247,.08)";
    for (let y = 0; y < H; y += 34) c.fillRect(0, y, W, 1);
    c.strokeStyle = "#4deec7";
    c.lineWidth = 4;
    c.strokeRect(3, 3, W - 6, H - 6);
    br.forEach((z) => {
      if (z.on) {
        roundRect(c, z.x, z.y, 40, 26, 3, z.color);
        c.fillStyle = "#210e4755";
        c.fillRect(z.x + 2, z.y + 20, 36, 5);
        c.fillStyle = "#ffffffb5";
        c.fillRect(z.x + 5, z.y + 5, 17, 3);
        c.fillRect(z.x + 25, z.y + 5, 4, 3);
        c.strokeStyle = "#ffffff85";
        c.lineWidth = 2;
        c.strokeRect(z.x + 2, z.y + 2, 36, 22);
      }
    });
    roundRect(c, pad, paddleY, 90, 18, 8, "#4deec7");
    c.fillStyle = "#fff";
    c.fillRect(pad + 12, paddleY + 4, 66, 3);
    if (running) drawComet(c, ball, "#65ffe0");
    if (!arcadeMotion.matches && burst && time - burst.at < 280) {
      const t = (time - burst.at) / 280;
      c.globalAlpha = 1 - t;
      for (let i = 0; i < 9; i++) {
        const angle = i * Math.PI * 2 / 9;
        const radius = (i % 2 ? 49 : 33) * t + 8;
        c.fillStyle = i % 3 ? burst.color || "#4deec7" : "#fff";
        c.fillRect(burst.x + Math.cos(angle) * radius,
          burst.y + Math.sin(angle) * radius + 22 * t * t, 7, 5);
      }
      c.globalAlpha = 1;
    }
    c.shadowColor = "#fff";
    c.shadowBlur = 16;
    c.beginPath();
    c.arc(ball.x, ball.y, 10, 0, 7);
    c.fillStyle = "#fff";
    c.fill();
    c.shadowBlur = 0;
    if (!running && live) {
      c.fillStyle = "rgba(0,0,0,.78)";
      c.fillRect(75, H * 0.48, 270, 58);
      c.fillStyle = "#fff";
      c.font = "800 15px Arial";
      c.textAlign = "center";
      c.fillText("TOCÁ EL CAMPO PARA LANZAR", 210, H * 0.48 + 35);
    }

  }
  fixedLoop(loop, () => live);
  return clean;
};
window.ArcadeGames.dodge = function ({
  score,
  set,
  canvas,
  resolveDodgeFrame,
}) {
  let clean = () => {};
  const W = 420,
    H = 860,
    shipY = H - 56;
  const c = canvas(W, H);
  const field = c.canvas;
  field.dataset.world = "astro-dodge";
  field.setAttribute("aria-label", "Corredor espacial Astro Dodge");
  let ship = 186,
    rocks = [
      { x: 38, y: 84, s: 34, v: 3.2 },
      { x: 286, y: 210, s: 42, v: 3.7 },
      { x: 152, y: 340, s: 30, v: 4.1 },
      { x: 338, y: 18, s: 28, v: 3.4 },
    ],
    distance = 0,
    live = true,
    left = false,
    right = false,
    last = playClock.now(),
    spawn = last,
    feedback = "Corredor despejado";
  const sync = () => {
    field.dataset.shipX = Math.round(ship);
    field.dataset.hazards = rocks.length;
    field.dataset.feedback = feedback;
  };
  set(0, feedback);
  sync();
  function steer(clientX) {
    if (!live) return;
    const r = field.getBoundingClientRect();
    ship = Math.max(4, Math.min(368, ((clientX - r.left) * W) / r.width - 24));
    feedback = "Virando con control directo";
    set(Math.floor(distance), feedback);
    sync();
  }
  const kd = (e) => {
      if (!live) return;
      if (e.key === "ArrowLeft" || e.key === "a") {
        left = true;
        feedback = "Virando a babor";
        set(Math.floor(distance), feedback);
      }
      if (e.key === "ArrowRight" || e.key === "d") {
        right = true;
        feedback = "Virando a estribor";
        set(Math.floor(distance), feedback);
      }
    },
    ku = (e) => {
      if (e.key === "ArrowLeft" || e.key === "a") left = false;
      if (e.key === "ArrowRight" || e.key === "d") right = false;
    };
  document.addEventListener("keydown", kd);
  document.addEventListener("keyup", ku);
  field.addEventListener("pointerdown", (e) => steer(e.clientX));
  field.addEventListener("pointermove", (e) => {
    if (e.buttons || e.pointerType === "touch") steer(e.clientX);
  });
  clean = () => {
    live = false;
    document.removeEventListener("keydown", kd);
    document.removeEventListener("keyup", ku);
  };
  function loop(time) {
    if (!live) return;
    const dt = Math.min(32, time - last || 16);
    last = time;
    if (time - spawn > Math.max(380, 700 - distance * 0.55)) {
      spawn = time;
      rocks.push({
        x: Math.random() * 374,
        y: -46,
        s: 28 + Math.random() * 22,
        v: 3.2 + Math.random() * 2.5,
      });
    }
    ship += (left ? -0.42 : right ? 0.42 : 0) * dt;
    ship = Math.max(4, Math.min(368, ship));
    for (const r of rocks) r.y += (r.v * dt) / 16;
    const event = resolveDodgeFrame(ship, rocks, H);
    if (event.collision) {
      live = false;
      feedback = "Impacto";
      field.dataset.collision = "meteorito";
      sync();
      set(Math.floor(distance), "Impacto · reiniciá", true);
      return;
    }
    rocks = rocks.filter((r) => r.y < H + 50);
    if (event.nearMiss) {
      if (feedback !== "¡Casi!") window.ArcadeFX?.hit(true);
      feedback = "¡Casi!";
      set(Math.floor(distance), "¡Casi! Esquivaste por poco");
    }
    distance += dt * 0.018;
    if (Math.floor(distance) % 5 === 0)
      score.textContent = Math.floor(distance);
    sync();
    let bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0b0824");
    bg.addColorStop(1, "#30134c");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    window.ArcadeFX?.backdrop(c, 0, H * .48, W, 160, .52);
    for (let i = 0; i < 60; i++) {
      c.globalAlpha = 0.45 + (i % 4) * 0.15;
      c.fillStyle = i % 7 ? "#fff" : "#4deec7";
      c.fillRect(
        (i * 97) % W,
        (i * 149 + time * 0.04 * (1 + (i % 3))) % H,
        1 + (i % 3),
        2 + (i % 2),
      );
    }
    c.globalAlpha = 1;
    c.fillStyle = "rgba(233,86,173,.42)";
    c.beginPath();
    c.arc(350, H * 0.16, 72, 0, 7);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,.35)";
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(350, H * 0.16, 104, 24, -0.25, 0, 7);
    c.stroke();
    c.fillStyle = "rgba(255,255,255,.08)";
    c.beginPath();
    c.arc(55, H * 0.55, 38, 0, 7);
    c.fill();
    rocks.forEach((r) => {
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(r.x + r.s / 2, r.y + r.s / 2, r.s / 2, 0, 7);
      c.fill();
      c.fillStyle = "#4deec7";
      c.beginPath();
      c.arc(r.x + r.s * 0.34, r.y + r.s * 0.37, r.s * 0.12, 0, 7);
      c.arc(r.x + r.s * 0.66, r.y + r.s * 0.6, r.s * 0.17, 0, 7);
      c.fill();
    });
    c.save();
    c.translate(ship + 24, shipY);
    if (left) c.rotate(-0.16);
    if (right) c.rotate(0.16);
    c.fillStyle = "#4deec7";
    c.beginPath();
    c.moveTo(-10, 17);
    const thrust = 42 + (left || right ? 8 : 0) + (arcadeMotion.matches ? 0 : 5 * Math.sin(time / 48));
    c.lineTo(0, thrust);
    c.lineTo(10, 17);
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(-6, 18);
    c.lineTo(0, thrust - 10);
    c.lineTo(6, 18);
    c.fill();
    c.beginPath();
    c.moveTo(0, -31);
    c.lineTo(24, 23);
    c.lineTo(0, 14);
    c.lineTo(-24, 23);
    c.closePath();
    c.fill();
    c.strokeStyle = "#4deec7";
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = "#4deec7";
    c.beginPath();
    c.arc(0, -2, 7, 0, 7);
    c.fill();
    c.restore();
    c.fillStyle = "rgba(0,0,0,.68)";
    c.fillRect(12, 12, 144, 38);
    c.fillStyle = "#fff";
    c.font = "800 13px Arial";
    c.fillText("DISTANCIA " + Math.floor(distance) + " KM", 24, 36);
    if (live) playClock.frame(loop);
  }
  playClock.frame(loop);
  return clean;
};
