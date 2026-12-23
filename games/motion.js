window.ArcadeGames ??= {};
const arcadeMotion = matchMedia("(prefers-reduced-motion: reduce)");
function drawComet(c, ball, color) {
  if (arcadeMotion.matches) return;
  c.save();
  c.shadowBlur = 0;
  c.fillStyle = color;
  for (let i = 1; i <= 5; i++) {
    c.globalAlpha = 0.72 - i * 0.12;
    c.beginPath();
    c.arc(
      ball.x - ball.dx * i * 1.5,
      ball.y - ball.dy * i * 1.5,
      10 - i * 1.45,
      0,
      7,
    );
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
  const showHorizon = matchMedia(
    "(max-aspect-ratio: 2/3) and (min-height: 640px)",
  );
  const c = canvas(400, 400),
    S = 20;
  c.canvas.setAttribute("aria-label", "Serpentario de energía REM");
  const skin = ArcadeClub.paint("snake", c.canvas);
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
  const garden = c.canvas.dataset;
  const gardens = ["Jardín", "Aurora", "Eclipse"];
  garden.level = "1";
  garden.portal = "empty";
  let zone = 0,
    portal = false,
    calmSteps = 0;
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
    const interval = calmSteps ? 135 : Math.max(75, 105 - pts * 1.5);
    if (t - last >= interval) {
      last = t - last > 2 * interval ? t : last + interval;
      if (calmSteps > 0 && --calmSteps === 0)
        set(pts, "Eclipse · ritmo normal");
      dir = next;
      const h = { x: body[0].x + dir.x, y: body[0].y + dir.y };
      let wall = h.x < 0 || h.y < 0 || h.x >= 20 || h.y >= 20;
      if (wall && portal) {
        h.x = (h.x + 20) % 20;
        h.y = (h.y + 20) % 20;
        portal = false;
        garden.portal = "spent";
        wall = false;
        window.ArcadeFX?.hit(true);
        set(pts, "Portal usado · evitá bordes");
      }
      const grows = food && h.x === food.x && h.y === food.y;
      const self = snakeHitsBody(body, h, grows);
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
        zone = Math.min(2, Math.floor(pts / 3));
        garden.level = zone + 1;
        if (pts % 3 === 0) {
          if (zone === 2) calmSteps = 18;
          portal = true;
          garden.portal = "ready";
          window.ArcadeFX?.reward();
        }
        const perk = calmSteps
          ? "Cámara lenta"
          : portal
            ? "1 cruce de borde"
            : pts % 3 === 2
              ? "Fruta dorada"
              : "¡Energía!";
        set(pts, `${gardens[zone]} · ${perk}`);
        food = nextSnakeFood(body);
        if (!food) {
          live = false;
          set(pts, "¡Serpentario completo!", true, pts, true);
        }
      } else body.pop();
      garden.calm = calmSteps;
      c.canvas.dataset.head = h.x + "," + h.y;
      c.canvas.dataset.direction = dir.x + "," + dir.y;
    }
    paintArena(c, 400, 400);
    if (!showHorizon.matches)
      window.ArcadeFX?.backdrop(c, 9, 250, 382, 141, 0.28);
    if (zone) {
      c.fillStyle = zone === 1 ? "#007a6938" : "#ad20623d";
      c.fillRect(0, 0, 400, 400);
    }
    if (calmSteps && !arcadeMotion.matches) {
      c.fillStyle = "#d0bcff";
      c.fillRect(10, 395, (380 * calmSteps) / 18, 3);
    }
    if (portal) {
      c.save();
      c.strokeStyle = "#ffe275";
      c.lineWidth = 5;
      c.setLineDash([12, 6]);
      c.strokeRect(3, 3, 394, 394);
      c.restore();
    }
    if (food) {
      const gold = pts % 3 === 2;
      c.save();
      c.shadowColor = gold ? "#ffce58" : "#ff719f";
      c.shadowBlur = 16;
      c.fillStyle = c.shadowColor;
      c.beginPath();
      c.arc(food.x * S + 10, food.y * S + 11, 8, 0, 7);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(food.x * S + 7, food.y * S + 8, 2, 0, 7);
      c.fill();
      if (gold) {
        c.strokeStyle = "#fff3aa";
        c.lineWidth = 2;
        c.strokeRect(food.x * S + 1, food.y * S + 1, 18, 18);
      }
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
      c.strokeStyle = skin?.[0] ?? "#4deec7";
      c.lineWidth = 14;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(body[0].x * S + 10, body[0].y * S + 10);
      for (let i = 1; i < body.length; i++) {
        const part = body[i],
          prev = body[i - 1];
        // Never draw a bridge across the playfield after a portal crossing.
        if (Math.abs(part.x - prev.x) + Math.abs(part.y - prev.y) > 1)
          c.moveTo(part.x * S + 10, part.y * S + 10);
        else c.lineTo(part.x * S + 10, part.y * S + 10);
      }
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
        skin.length ? skin[(i - 1) % skin.length] : i % 2 ? "#24cfbc" : "#51ffb8",
      );
      if (
        !arcadeMotion.matches &&
        burst &&
        Math.abs(t - burst.at - i * 45) < 55
      ) {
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
    roundRect(c, hx, hy, 18, 18, 7, skin?.[2] ?? "#fff");
    c.strokeStyle = skin?.[0] ?? "#4deec7";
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
  const skin = ArcadeClub.paint("pong", court);
  court.dataset.world = "pong";
  const rivals = [
    { name: "LUNA", speed: 3.4, lead: 0, color: "#ff80bc" },
    { name: "VOLT", speed: 4.1, lead: 9, color: "#ffdc6a" },
    { name: "NOVA", speed: 4.7, lead: 16, color: "#90caff" },
  ];
  let rival = rivals[0];
  court.dataset.rival = rival.name;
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
    me = Math.max(
      10,
      Math.min(
        H - paddleH - 10,
        ((event.clientY - r.top) * H) / r.height - paddleH / 2,
      ),
    );
    sync();
  };
  court.addEventListener("pointerdown", (e) => {
    court.setPointerCapture(e.pointerId);
    follow(e);
  });
  court.addEventListener("pointermove", (e) => {
    if (court.hasPointerCapture(e.pointerId)) follow(e);
  });
  set("0 — 0", "Saque · LUNA");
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
    rival = rivals[Math.min(2, Math.floor(Math.max(player, cpu) / 2))];
    court.dataset.rival = rival.name;
    set(player + " — " + cpu, label + " · " + rival.name);
  }
  function loop(time) {
    if (!live) return;
    me += up ? -8.4 : down ? 8.4 : 0;
    me = Math.max(10, Math.min(H - paddleH - 10, me));
    const lead = ball.dx > 0 ? Math.min(rival.lead, (W - ball.x) / ball.dx) : 0;
    const aim = rival === rivals[2] && ball.dx < 0 ? H / 2 : ball.y + lead * ball.dy;
    ai += Math.max(-rival.speed, Math.min(rival.speed, aim - ai - paddleH / 2));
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
    window.ArcadeFX?.backdrop(c, 0, H - 205, W, 205, 0.48);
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
    c.shadowColor = skin?.[0] ?? "#4deec7";
    roundRect(c, 24, me, 20, paddleH, 4, skin?.[0] ?? "#56ffcc");
    c.shadowColor = rival.color;
    roundRect(c, W - 44, ai, 20, paddleH, 4, rival.color);
    c.fillStyle = rival.color;
    c.fillText(rival.name, W - 107, 45);
    drawComet(c, ball, skin?.[1] ?? (ball.dx > 0 ? "#56ffcc" : "#ff659c"));
    c.shadowColor = "#fff";
    c.beginPath();
    c.arc(ball.x, ball.y, 13, 0, 7);
    c.fillStyle = skin?.[2] ?? "#fff";
    c.fill();
    c.shadowBlur = 0;
    if (!arcadeMotion.matches && flash && time - flash.at < 260) {
      c.strokeStyle = flash.type === "hit" ? "#fff" : "#4deec7";
      c.lineWidth = 7;
      c.globalAlpha = 1 - (time - flash.at) / 260;
      if (flash.type === "hit") {
        c.beginPath();
        c.arc(flash.x, flash.y, 12 + (time - flash.at) * 0.14, 0, 7);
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
        explosive: (x + r * 2) % 5 === 2,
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
  // Convert the last three bricks into three boss hits, not extra ranked points.
  let remaining = br.length,
    boss = null,
    beam = null,
    charged = false;
  const sector = () =>
    boss ? "boss" : String(1 + Math.floor((45 - remaining) / 15));
  function strike(brick, time) {
    const previous = sector();
    const targets = brick.explosive
      ? br.filter(
          (other) =>
            other.on &&
            Math.abs(brick.x - other.x) + Math.abs(brick.y - other.y) <= 44,
        )
      : [brick];
    for (const target of targets) {
      if (remaining <= 3) break;
      target.on = 0;
      remaining--;
      pts += 10;
    }
    // Each sector speeds up the ball and awards a laser for the next return.
    if (sector() !== previous) {
      charged = true;
      ball.dy = Math.sign(ball.dy) * (remaining <= 15 ? 6.6 : 6);
      window.ArcadeFX?.reward();
    }
    if (brick.explosive) charged = true;
    if (remaining === 3) {
      for (const block of br) block.on = 0;
      boss = { x: 150, at: time };
      charged = false;
      window.ArcadeFX?.reward();
    }
    burst = {
      x: brick.x + 20,
      y: brick.y + 13,
      at: time,
      type: "brick",
      color: brick.color,
    };
    set(
      pts,
      boss
        ? "Núcleo · 3 impactos"
        : charged
          ? "Láser al devolver"
          : `Zona ${sector()} · ${remaining} restantes`,
    );
  }
  const sync = () => {
    board.dataset.level = sector();
    board.dataset.ballX = Math.round(ball.x);
    board.dataset.charged = charged;
    board.dataset.paddleX = Math.round(pad);
    board.dataset.ballState = running ? "live" : "ready";
    board.dataset.lives = lives;
    board.dataset.remaining = remaining;
  };
  function ready(message = "Tocá para lanzar") {
    running = false;
    burst = null;
    beam = null;
    ball = {
      x: pad + 45,
      y: H - 76,
      dx: (Math.random() > 0.5 ? 1 : -1) * 4,
      dy: remaining <= 15 ? -6.6 : remaining <= 30 ? -6 : -5.4,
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
      set(pts, "Pelota en juego · " + remaining + " bloques");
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
    if (boss && running) boss.x = 150 + 130 * Math.sin((time - boss.at) / 780);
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
        if (charged) {
          charged = false;
          const target = br
            .filter((b) => b.on)
            .reduce((a, b) =>
              Math.abs(b.x + 20 - ball.x) < Math.abs(a.x + 20 - ball.x) ? b : a,
            );
          beam = { x: ball.x, tx: target.x + 20, ty: target.y + 13, at: time };
          strike(target, time);
        }
      }
      if (
        boss &&
        ball.dy < 0 &&
        ball.y >= 138 &&
        ball.y <= 210 &&
        ball.x >= boss.x - 10 &&
        ball.x <= boss.x + 130
      ) {
        ball.dy = Math.abs(ball.dy);
        remaining--;
        pts += 10;
        burst = { x: ball.x, y: ball.y, at: time, color: "#ff699b" };
        if (remaining) set(pts, `Núcleo · faltan ${remaining}`);
      }
      for (const brick of br) {
        if (
          brick.on &&
          ball.x > brick.x &&
          ball.x < brick.x + 40 &&
          ball.y > brick.y &&
          ball.y < brick.y + 26
        ) {
          ball.dy *= -1;
          strike(brick, time);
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
      if (remaining === 0) {
        live = false;
        running = false;
        set(pts, "¡Núcleo destruido!", true, pts, true);
      }
    }
    sync();
    let bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(
      0,
      ["#271441", "#12365b", "#472067", "#751d4c"][
        boss ? 3 : Number(sector()) - 1
      ],
    );
    bg.addColorStop(1, "#0a0a21");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    window.ArcadeFX?.backdrop(c, 0, H - 280, W, 160, 0.42);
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
        if (z.explosive) {
          c.fillStyle = "#1a1037";
          c.fillRect(z.x + 12, z.y + 11, 16, 4);
          c.fillRect(z.x + 18, z.y + 5, 4, 16);
        }
      }
    });
    c.fillStyle = "#fff";
    c.font = "bold 19px monospace";
    c.textAlign = "left";
    c.fillText(boss ? `NÚCLEO ${remaining}/3` : `ZONA ${sector()}/3`, 18, 36);
    c.textAlign = "right";
    c.fillText(`${charged ? "LÁSER · " : ""}${lives} VIDAS`, 401, 36);
    if (boss && remaining) {
      roundRect(c, boss.x, 148, 120, 52, 10, "#ff78ad");
      c.fillStyle = "#200e38";
      for (const side of [24, 75]) c.fillRect(boss.x + side, 163, 20, 12);
      c.fillStyle = "#ffdc6b";
      for (let i = 0; i < remaining; i++)
        c.fillRect(boss.x + 25 + i * 26, 186, 18, 6);
    }
    if (beam && time - beam.at < 130) {
      c.strokeStyle = "#fff3a7";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(beam.x, paddleY);
      c.lineTo(beam.tx, beam.ty);
      c.stroke();
    }
    roundRect(c, pad, paddleY, 90, 18, 8, charged ? "#ffd767" : "#4deec7");
    c.fillStyle = "#fff";
    c.fillRect(pad + 12, paddleY + 4, 66, 3);
    if (running) drawComet(c, ball, "#65ffe0");
    if (!arcadeMotion.matches && burst && time - burst.at < 280) {
      const t = (time - burst.at) / 280;
      c.globalAlpha = 1 - t;
      for (let i = 0; i < 9; i++) {
        const angle = (i * Math.PI * 2) / 9;
        const radius = (i % 2 ? 49 : 33) * t + 8;
        c.fillStyle = i % 3 ? burst.color || "#4deec7" : "#fff";
        c.fillRect(
          burst.x + Math.cos(angle) * radius,
          burst.y + Math.sin(angle) * radius + 22 * t * t,
          7,
          5,
        );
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
  roundRect,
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
  let shield = false,
    barrier = 0,
    sector = 1,
    nextDrop = 120;
  let capsule = { x: 210, y: 455 };
  field.dataset.shield = "empty";
  const sync = () => {
    field.dataset.level = sector;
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
      if (!live || playClock.paused) return;
      // A quick press can start and end between frames. Apply its first
      // step immediately; held input continues in the animation loop.
      if (e.key === "ArrowLeft" || e.key === "a") {
        if (!left) ship = Math.max(4, ship - 7);
        left = true;
        sync();
        feedback = "Virando a babor";
        set(Math.floor(distance), feedback);
      }
      if (e.key === "ArrowRight" || e.key === "d") {
        if (!right) ship = Math.min(368, ship + 7);
        right = true;
        sync();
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
    // A first animation frame can predate setup. Negative distance selects sector zero.
    const dt = Math.max(0, Math.min(32, time - last || 16));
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
    const zone = Math.min(3, 1 + Math.floor(distance / 100));
    if (zone !== sector) {
      sector = zone;
      set(
        Math.floor(distance),
        sector === 2 ? "Nebulosa · imán activo" : "Eclipse · lluvia orbital",
      );
      window.ArcadeFX?.reward();
    }
    if (!capsule && distance >= nextDrop) {
      if (!shield) capsule = { x: 60 + Math.random() * 300, y: -20 };
      nextDrop += 120;
    }
    if (capsule) {
      capsule.y += dt * 0.28;
      // The upgraded hull attracts nearby shield cells.
      if (
        sector > 1 &&
        Math.abs(capsule.x - ship - 24) < 95 &&
        shipY - capsule.y < 175
      )
        capsule.x += ((ship + 24 - capsule.x) * dt) / 125;
      if (
        Math.abs(capsule.y - shipY) < 38 &&
        Math.abs(capsule.x - ship - 24) < 38
      ) {
        capsule = null;
        shield = true;
        field.dataset.shield = "ready";
        window.ArcadeFX?.reward();
        set(Math.floor(distance), "Escudo · 1 impacto");
      } else if (capsule.y > H + 20) capsule = null;
    }
    for (const r of rocks) r.y += (r.v * dt * (1 + 0.11 * (sector - 1))) / 16;
    const event = resolveDodgeFrame(ship, rocks, H);
    if (event.collision && (shield || time < barrier)) {
      if (time >= barrier) {
        shield = false;
        field.dataset.shield = "spent";
        barrier = time + 700;
        set(Math.floor(distance), "Escudo consumido");
        window.ArcadeFX?.miss();
      }
      rocks = rocks.filter((r) => !resolveDodgeFrame(ship, [r], H).collision);
    } else if (event.collision) {
      live = false;
      feedback = "Impacto";
      field.dataset.collision = "meteorito";
      sync();
      set(Math.floor(distance), "Impacto · reiniciá", true);
      return;
    }
    rocks = rocks.filter((r) => r.y < H + 50);
    if (event.nearMiss) {
      window.ArcadeFX?.hit(true);
      feedback = "¡Casi!";
      set(Math.floor(distance), "¡Casi! Esquivaste por poco");
    }
    distance += dt * 0.018;
    if (Math.floor(distance) % 5 === 0)
      score.textContent = Math.floor(distance);
    sync();
    let bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0b0824");
    bg.addColorStop(1, ["#30134c", "#064e58", "#712047"][sector - 1]);
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    window.ArcadeFX?.backdrop(c, 0, H * 0.48, W, 160, 0.52);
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
    if (capsule) {
      roundRect(c, capsule.x - 17, capsule.y - 17, 34, 34, 8, "#ffdd67");
      c.fillStyle = "#281239";
      c.fillRect(capsule.x - 10, capsule.y - 3, 20, 6);
      c.fillRect(capsule.x - 3, capsule.y - 10, 6, 20);
    }
    c.translate(ship + 24, shipY);
    if (shield || time < barrier) {
      c.strokeStyle = shield ? "#ffdd67" : "#fff";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 0, 38, 0, 7);
      c.stroke();
    }
    for (let i = 1; i < sector; i++) {
      c.fillStyle = i === 1 ? "#55ffd3" : "#ffda80";
      for (const side of [-1, 1])
        c.fillRect(side * (17 + 5 * i) - 3, 18 - 10 * i, 6, 22);
    }
    if (left) c.rotate(-0.16);
    if (right) c.rotate(0.16);
    c.fillStyle = "#4deec7";
    c.beginPath();
    c.moveTo(-10, 17);
    const thrust =
      42 +
      (left || right ? 8 : 0) +
      (arcadeMotion.matches ? 0 : 5 * Math.sin(time / 48));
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
    c.textAlign = "right";
    c.font = "bold 17px monospace";
    c.fillText(
      `ZONA ${sector} · ${shield ? "ESCUDO" : sector > 1 ? "IMÁN" : "NAVE"}`,
      397,
      36,
    );
    c.textAlign = "left";
    if (live) playClock.frame(loop);
  }
  playClock.frame(loop);
  return clean;
};
