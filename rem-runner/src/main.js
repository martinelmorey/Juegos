import { LEVELS } from "./levels.js";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = document.querySelector("#game"),
  ctx = canvas.getContext("2d"),
  message = document.querySelector("#message"),
  scoreEl = document.querySelector("#score"),
  qualityEl = document.querySelector("#quality"),
  levelEl = document.querySelector("#level-label"),
  pause = document.querySelector("#pause"),
  mute = document.querySelector("#mute");
const rewardPanel = document.querySelector("#reward-panel"),
  gradeEl = document.querySelector("#grade"),
  nameEl = document.querySelector("#runner-name"),
  saveRunner = document.querySelector("#save-runner");
const saveKey = "rem-runner-v3",
  defaultSave = { unlocked: 1, best: [0, 0, 0], muted: false },
  save = (() => {
    try {
      const data = JSON.parse(ArcadeScores.read(saveKey));
      if (Array.isArray(data?.best) && data.unlocked >= 1 && data.unlocked <= 3)
        return data;
    } catch {}
    return defaultSave;
  })();
const keys = {},
  W = 960,
  H = 540;
let scene = "workshop",
  levelIndex = 0,
  level,
  player,
  score = 0,
  quality = 100,
  paused = false,
  particles = [],
  projectiles = [],
  camera = 0,
  worldW = 1600,
  ink = 0,
  bossHP = 6,
  checkpoint = 35;
const inks = [
  { name: "CONDUCTIVA", color: "#50ffbd" },
  { name: "REVELADORA", color: "#fff" },
  { name: "FIJADORA", color: "#111" },
];
function persist() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(save));
  } catch {}
}
function sound(freq = 220, duration = 0.06) {
  if (!save.muted) window.ArcadeFX?.tone(freq, duration);
}
function setMessage(text) {
  message.textContent = text;
}
function updateHud() {
  // Avoid waking layout and score observers on every physics tick.
  const points = score + " PTS";
  const grade = "CALIDAD REM " + Math.max(0, Math.round(quality)) + "%";
  const label =
    scene === "workshop"
      ? "Taller central"
      : level.name + " · " + inks[ink].name;
  if (scoreEl.textContent !== points) scoreEl.textContent = points;
  if (qualityEl.textContent !== grade) qualityEl.textContent = grade;
  if (levelEl.textContent !== label) levelEl.textContent = label;
}
window.addEventListener("runner-retry", () => {
  if (scene === "reward") startLevel(levelIndex);
});
function startLevel(i) {
  particles.length = 0;
  document.body.classList.remove("game-over");
  if (i >= save.unlocked) {
    setMessage("NIVEL BLOQUEADO · Completá el anterior");
    return;
  }
  paused = false;
  pause.textContent = "Pausa";
  ArcadeScores.begin("rem_runner");
  rankingLink.hidden = true;
  saveRunner.disabled = false;
  saveRunner.textContent = "Guardar récord";
  rewardPanel.hidden = true;
  levelIndex = i;
  level = structuredClone(LEVELS[i]);
  canvas.dataset.level = i + 1;
  canvas.dataset.shield = "empty";
  canvas.dataset.boost = "empty";
  canvas.dataset.stamps = "0";
  canvas.dataset.jump = "ground";
  level.items.push(
    [135, 445, "shield"],
    [460, 445, "boost"],
    [970, 445, "shield"],
  );
  level.stamps = 0;
  level.platforms.push(
    [960, 470, 640, 70],
    [1010, 390, 130, 24],
    [1190, 320, 150, 24],
    [1400, 390, 120, 24],
  );
  level.items.push(
    [1060, 350, "design"],
    [1250, 280, "package"],
    [1440, 350, "label"],
  );
  level.enemies.push([1100, 442, "roller"], [1320, 442, "pixel"]);
  level.goal = 1510;
  projectiles = [];
  camera = 0;
  checkpoint = 35;
  player = {
    x: 35,
    y: 420,
    w: 30,
    h: 42,
    vx: 0,
    vy: 0,
    ground: false,
    face: 1,
    protectedMs: 0,
    shield: false,
    wings: false,
    extraJump: false,
    refill: 0,
    ink: 30,
  };
  ((bossHP = 6), (checkpoint = 35));
  scene = "level";
  setMessage(
    level.boss
      ? "Jefe · dispará tinta reveladora en el aire"
      : "Juntá 3 piezas · recargá tinta y calidad",
  );
  updateHud();
}
function resetLevel() {
  quality = Math.max(0, quality - 10);
  startLevel(levelIndex);
}
function rect(a, b) {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  );
}
function addParticles(x, y, color, n = 10, dust = false) {
  if (reduced.matches) return;
  n = Math.min(n, 64 - particles.length);
  for (let i = 0; i < n; i++)
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * (dust ? 7 : 4),
      vy: -Math.random() * (dust ? 1.5 : 4),
      dust,
      life: 1,
      color,
    });
}
function repair(hit, color, kind) {
  let type = hit[2],
    required = type === "roller" ? 0 : type === "pixel" ? 1 : 2;
  if (required === kind) {
    level.enemies.splice(level.enemies.indexOf(hit), 1);
    score += 150;
    quality = Math.min(100, quality + 4);
    setMessage("REPARACIÓN PERFECTA +150");
    window.ArcadeFX?.reward();
    addParticles(hit[0], hit[1], color, 18);
  } else {
    quality = Math.max(0, quality - 8);
    setMessage("TINTA INCORRECTA · Calidad REM -8");
  }
}
function fire() {
  if (scene !== "level" || paused || player.ink < 1) return;
  player.ink--;
  sound(215 + ink * 90, 0.055);
  let color = inks[ink].color;
  projectiles.push({
    x: player.x + player.w / 2,
    y: player.y + 20,
    vx: player.face * 10,
    life: 95,
    color,
    kind: ink,
  });
  addParticles(player.x + player.w / 2, player.y + 18, color, 7);
}
function collect() {
  for (let i = level.items.length - 1; i >= 0; i--) {
    let item = level.items[i],
      box = { x: item[0] - 12, y: item[1] - 12, w: 24, h: 24 };
    if (rect(player, box)) {
      if (item[2] === "shield" || item[2] === "boost") {
        const shield = item[2] === "shield";
        canvas.dataset[item[2]] = "ready";
        if (shield) player.shield = true;
        else player.wings = player.extraJump = true;
        setMessage(
          shield
            ? "Escudo · absorbe un choque"
            : "Alas · tocá salto otra vez en el aire",
        );
        window.ArcadeFX?.reward();
        level.items.splice(i, 1);
        addParticles(item[0], item[1], shield ? "#ffdd67" : "#62eeff", 10);
        continue;
      }
      level.stamps++;
      canvas.dataset.stamps = level.stamps;
      if (level.stamps === 3) {
        quality = Math.min(100, quality + 15);
        player.ink = 30;
        setMessage("3 piezas · tinta llena y +15 calidad");
        window.ArcadeFX?.reward();
      }
      let points =
        item[2] === "package"
          ? 200
          : item[2] === "design"
            ? 100
            : item[2] === "label"
              ? 10
              : 30;
      score += points;
      quality = Math.min(100, quality + 2);
      player.ink = Math.min(30, player.ink + 3);
      level.items.splice(i, 1);
      addParticles(item[0], item[1], "#fff", 12);
      sound(500, 0.05);
    }
  }
}
function finish() {
  document.body.classList.add("game-over");
  scene = "reward";
  let grade =
    quality >= 90
      ? "EXCESO DE CALIDAD"
      : quality >= 65
        ? "CALIDAD PREMIUM"
        : quality >= 35
          ? "CALIDAD ESTÁNDAR"
          : "ESTAMPADO FALLIDO";
  score += Math.round(Math.max(0, quality) * 5);
  rewardPanel.dataset.next = levelIndex < 2 ? "Siguiente nivel" : "Volver al taller";
  ArcadeScores.finish(score);
  save.unlocked = Math.max(save.unlocked, Math.min(3, levelIndex + 2));
  save.best[levelIndex] = Math.max(save.best[levelIndex] || 0, quality);
  persist();
  gradeEl.textContent =
    grade +
    " · " +
    score +
    " PTS" +
    (levelIndex === 2 ? " · CUPÓN REM20OFF" : "");
  rewardPanel.hidden = false;
  rewardPanel.scrollTop = 0;
  setMessage(grade + " · Pedido completado");
  updateHud();
}
function update(dt) {
  if (scene !== "level" || paused) return;
  player.protectedMs = Math.max(0, player.protectedMs - dt);
  // Never leave the last level unwinnable after running out of ink.
  if (level.boss && bossHP > 0 && !player.ink) {
    player.refill += dt;
    if (player.refill >= 1800) {
      player.ink = 6;
      player.refill = 0;
      setMessage("Recarga · usá tinta reveladora");
    }
  } else player.refill = 0;
  let run = keys.Shift ? 1.55 : 1,
    dir =
      (keys.ArrowLeft || keys.KeyA ? -1 : 0) +
      (keys.ArrowRight || keys.KeyD ? 1 : 0);
  player.vx += dir * 0.045 * dt * run;
  player.vx *= 0.82;
  player.vx = Math.max(-5.2 * run, Math.min(5.2 * run, player.vx));
  if (dir) player.face = dir;
  if ((keys.ArrowUp || keys.KeyW || keys.Space) && player.ground) {
    canvas.dataset.jump = "single";
    player.vy = -10.5;
    player.ground = false;
    window.ArcadeFX?.hit(true);
    addParticles(player.x + 15, player.y + 42, "#50ffbd", 6);
  }
  player.x = Math.max(0, Math.min(worldW - player.w, player.x + player.vx));
  let oldY = player.y;
  player.vy += 0.0008 * dt * dt;
  player.y += player.vy;
  player.ground = false;
  level.platforms.forEach((p) => {
    let platform = { x: p[0], y: p[1], w: p[2], h: p[3] };
    if (
      player.vy >= 0 &&
      oldY + player.h <= platform.y + 3 &&
      player.y + player.h >= platform.y &&
      player.x + player.w > platform.x &&
      player.x < platform.x + platform.w
    ) {
      if (player.vy > 2)
        addParticles(
          player.x + player.w / 2,
          platform.y - 4,
          "#fbdcaa",
          8,
          true,
        );
      player.y = platform.y - player.h;
      player.vy = 0;
      player.ground = true;
      if (canvas.dataset.jump !== "ground") canvas.dataset.jump = "ground";
      player.extraJump = player.wings;
    }
  });
  if (player.x > 820) checkpoint = Math.max(checkpoint, 820);
  if (player.y > 560) {
    player.x = checkpoint;
    player.y = 250;
    player.vy = 0;
    quality = Math.max(0, quality - 8);
    setMessage("CHECKPOINT REM · Calidad -8");
    sound(120, 0.12);
  }
  collect();
  level.enemies.forEach((e) => {
    e[0] += Math.sin(performance.now() * 0.002 + e[0]) * 0.6;
    if (
      !player.protectedMs &&
      rect(player, { x: e[0], y: e[1], w: 34, h: 30 })
    ) {
      if (player.shield) {
        player.shield = false;
        canvas.dataset.shield = "spent";
        player.protectedMs = 700;
        setMessage("Escudo consumido · seguí corriendo");
        window.ArcadeFX?.miss();
        addParticles(player.x + 15, player.y + 18, "#ffdd67", 9);
        return;
      }
      player.protectedMs = 600;
      quality = Math.max(0, quality - 12);
      window.ArcadeFX?.miss();
      setMessage("Choque · calidad -12");
      player.x -= player.face * 2;
    }
  });
  projectiles = projectiles.filter((p) => {
    p.x += p.vx;
    p.life--;
    let hit = level.enemies.find(
      (e) => Math.abs(e[0] + 17 - p.x) < 24 && Math.abs(e[1] + 15 - p.y) < 25,
    );
    if (hit) {
      repair(hit, p.color, p.kind);
      return false;
    }
    if (level.boss && bossHP > 0 && p.x > 760 && p.x < 870 && p.y < 235) {
      if (p.kind === 1) {
        bossHP--;
        score += 100;
        addParticles(800, 170, p.color, 20);
        setMessage(
          bossHP
            ? "DISEÑO PIXELADO REPARADO: " + bossHP
            : "JEFE REPARADO · PORTAL ABIERTO",
        );
      }
      return false;
    }
    return p.life > 0 && p.x > 0 && p.x < worldW;
  });
  camera = Math.max(
    0,
    Math.min(
      worldW - canvas.width / 1.35,
      player.x - (canvas.width / 1.35) * 0.42,
    ),
  );
  particles = particles.filter((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.15;
    p.life -= p.dust ? 0.068 : 0.025;
    return p.life > 0;
  });
  if (player.x > level.goal) {
    if (!level.boss || bossHP <= 0) finish();
    else if (!level.warned) {
      level.warned = true;
      setMessage("Volvé al jefe · dispará tinta reveladora en el aire");
    }
  }
  updateHud();
}
function drawWorkshop() {
  let sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#130c36");
  sky.addColorStop(0.7, "#a84093");
  sky.addColorStop(0.71, "#502573");
  sky.addColorStop(1, "#160e32");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  window.ArcadeFX?.backdrop(ctx, 0, 180, W, 360, 0.85);
  ctx.fillStyle = "rgba(255,161,204,.62)";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(90 + i * 205, 95 + (i % 2) * 30, 34, 0, 7);
    ctx.arc(125 + i * 205, 85 + (i % 2) * 30, 42, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = "#50ffbd";
  ctx.fillRect(70, 80, 820, 300);
  ctx.fillStyle = "#1a1039";
  ctx.fillRect(86, 96, 788, 268);
  ctx.fillStyle = "#fff5ff";
  ctx.font = "54px Neo, monospace";
  ctx.textAlign = "center";
  ctx.fillText("TALLER REM", 480, 190);
  ctx.fillStyle = "#50ffbd";
  ctx.font = "700 21px monospace";
  ctx.fillText("PRODUCCIÓN NOCTURNA", 480, 230);
  ctx.fillStyle = "#fff5ff";
  ctx.font = "34px Neo, monospace";
  ctx.fillText("TOCÁ PARA JUGAR", 480, 300);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = "#50ffbd";
    ctx.strokeRect(190 + i * 195, 410, 150, 62);
    ctx.fillStyle = "#fff";
    ctx.font = "700 20px monospace";
    ctx.fillText(
      i < save.unlocked ? "NIVEL " + (i + 1) : "BLOQUEADO",
      265 + i * 195,
      447,
    );
  }
}
function glow(color, blur = 10) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}
function drawCollectible(item) {
  let [x, y, type] = item;
  ctx.save();
  let color = type === "ink" ? "#50ffbd" : "#fff";
  glow(color, 12);
  ctx.fillStyle = color;
  if (type === "shield" || type === "boost") {
    const shield = type === "shield";
    ctx.fillStyle = shield ? "#ffdd67" : "#62eeff";
    ctx.fillRect(x - 12, y - 12, 24, 24);
    ctx.fillStyle = "#191332";
    if (shield) {
      ctx.fillRect(x - 8, y - 2, 16, 4);
      ctx.fillRect(x - 2, y - 8, 4, 16);
    } else {
      for (let i = 0; i < 3; i++)
        ctx.fillRect(x - 8 + i * 3, y + 2 - i * 4, 16 - i * 6, 4);
    }
  } else if (type === "package") {
    ctx.fillRect(x - 11, y - 9, 22, 18);
    ctx.fillStyle = "#50ffbd";
    ctx.fillRect(x - 2, y - 9, 4, 18);
  } else if (type === "design") {
    ctx.fillRect(x - 9, y - 12, 18, 24);
    ctx.fillStyle = "#50ffbd";
    ctx.fillRect(x - 5, y - 7, 10, 4);
    ctx.fillRect(x - 5, y, 7, 4);
  } else {
    ctx.beginPath();
    ctx.arc(x, y, 10 + Math.sin(performance.now() * 0.006 + x) * 2, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.fillRect(x - 3, y - 3, 6, 6);
  }
  ctx.restore();
}
function drawEnemy(e) {
  let [x, y, type] = e;
  ctx.save();
  let color =
    type === "pixel" ? "#fff" : type === "roller" ? "#ff719f" : "#111";
  glow(color, 8);
  ctx.fillStyle = "#1a1039";
  ctx.beginPath();
  ctx.ellipse(x + 17, y + 19, 21, 16, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x + 17, y + 14, 15, 0, 7);
  ctx.fill();
  ctx.fillStyle = color === "#111" ? "#fff" : "#000";
  ctx.fillRect(x + 9, y + 10, 5, 5);
  ctx.fillRect(x + 21, y + 10, 5, 5);
  ctx.fillRect(x + 7, y + 7, 5, 2);
  ctx.fillRect(x + 22, y + 7, 5, 2);
  ctx.fillRect(x + 13, y + 20, 9, 2);
  ctx.fillRect(x + 11, y + 22, 2, 2);
  ctx.fillRect(x + 22, y + 22, 2, 2);
  ctx.fillStyle = color;
  ctx.fillRect(x + 5, y + 29, 24, 4);
  ctx.restore();
}
function drawRunner() {
  let x = player.x,
    y = player.y,
    stride = !player.ground
      ? 3
      : Math.abs(player.vx) > 0.15 && !paused && !reduced.matches
        ? Math.sin(performance.now() * 0.018) * 3
        : 0;
  ctx.save();
  if (player.ground) {
    ctx.fillStyle = "#100c36aa";
    ctx.beginPath();
    ctx.ellipse(x + 17, y + player.h, 19, 4, 0, 0, 7);
    ctx.fill();
  }
  glow("#50ffbd", 10);
  ctx.fillStyle = "#07160c";
  ctx.fillRect(x, y + 13, 8, 23);
  ctx.fillStyle = "#50ffbd";
  ctx.beginPath();
  ctx.arc(x + 17, y + 11, 12, 0, 7);
  ctx.fill();
  ctx.fillRect(x + 6, y + 21, 22, 16);
  ctx.fillStyle = "#171341";
  ctx.fillRect(x + 8, y + 7, 19, 9);
  ctx.fillStyle = "#fff";
  const blink =
    !paused &&
    !reduced.matches &&
    player.ground &&
    performance.now() % 3300 < 100;
  const eye = x + (player.face > 0 ? 17 : 11);
  ctx.fillRect(eye, y + 10, 7, blink ? 1 : 4);
  if (!player.ground) ctx.fillRect(eye + 2, y + 8, 3, 2);
  ctx.fillStyle = "#171341";
  if (!player.ground) ctx.fillRect(x + 16, y + 17, 3, 3);
  else {
    ctx.fillRect(x + 14, y + 18, 7, 2);
    ctx.fillRect(x + 20, y + 16, 2, 2);
  }
  ctx.fillStyle = "#fff";
  ctx.fillRect(x + 10, y + 23, 8, 3);
  ctx.fillStyle = "#50ffbd";
  ctx.fillRect(x + 8, y + 37, 7, 7 + stride);
  ctx.fillRect(x + 21, y + 37, 7, 7 - stride);
  ctx.fillStyle = inks[ink].color;
  ctx.fillRect(x + (player.face > 0 ? 26 : -10), y + 24, 16, 7);
  ctx.fillStyle = "#fff";
  ctx.fillRect(x + (player.face > 0 ? 37 : -13), y + 25, 5, 5);
  ctx.restore();
}
function drawLevel() {
  let sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#120f38");
  sky.addColorStop(0.62, ["#933396", "#136069", "#63299a"][levelIndex]);
  sky.addColorStop(0.63, ["#ff896d", "#6de8df", "#ff6189"][levelIndex]);
  sky.addColorStop(1, "#392061");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,161,204,.58)";
  for (let i = 0; i < 5; i++) {
    let x = ((i * 230 - (reduced.matches ? 0 : camera * 0.1)) % 1200) - 80,
      y = 65 + (i % 2) * 55;
    ctx.beginPath();
    ctx.arc(x, y, 27, 0, 7);
    ctx.arc(x + 28, y - 12, 36, 0, 7);
    ctx.arc(x + 62, y, 25, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(69,32,125,.28)";
  for (let i = 0; i < 6; i++) {
    let x = ((i * 250 - (reduced.matches ? 0 : camera * 0.16)) % 1300) - 120;
    ctx.beginPath();
    ctx.ellipse(x, 430, 170, 110, 0, 0, 7);
    ctx.fill();
  }
  ctx.save();
  // The factory moves more slowly than the platforms.
  window.ArcadeFX?.backdrop(
    ctx,
    reduced.matches ? 0 : -camera * 0.15,
    135,
    1080,
    405,
    0.64,
  );
  ctx.scale(1.35, 1.35);
  ctx.translate(-camera, -80);
  level.platforms.forEach((p) => {
    ctx.fillStyle = "#231535";
    ctx.fillRect(...p);
    ctx.fillStyle = "#48bd68";
    ctx.fillRect(p[0], p[1], p[2], 10);
    ctx.fillStyle = "#b5ec9c";
    ctx.fillRect(p[0], p[1], p[2], 3);
    for (let pebble = p[0] + 18; pebble < p[0] + p[2]; pebble += 34) {
      ctx.fillStyle = "#092414";
      ctx.beginPath();
      ctx.arc(pebble, p[1] + 18, 4, 0, 7);
      ctx.fill();
    }
  });
  level.items.forEach(drawCollectible);
  level.enemies.forEach(drawEnemy);
  ctx.fillStyle = "#fff";
  ctx.fillRect(level.goal, 310, 5, 160);
  ctx.fillStyle = "#50ffbd";
  ctx.beginPath();
  ctx.moveTo(level.goal + 5, 310);
  ctx.lineTo(level.goal + 45, 326);
  ctx.lineTo(level.goal + 5, 342);
  ctx.fill();
  if (level.boss) {
    ctx.fillStyle = bossHP ? "#ff719f" : "#111";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(780, 150, 76, 76, 18);
    else ctx.rect(780, 150, 76, 76);
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.fillRect(800, 172, 12, 12);
    ctx.fillRect(830, 172, 12, 12);
    ctx.fillStyle = "#fff";
    ctx.font = "700 12px monospace";
    ctx.textAlign = "center";
    ctx.fillText("PIXEL " + bossHP, 818, 142);
  }
  if (player.shield || player.protectedMs) {
    ctx.strokeStyle = player.protectedMs ? "#fff" : "#ffdd67";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x + 15, player.y + 21, 30, 0, 7);
    ctx.stroke();
  }
  drawRunner();
  projectiles.forEach((p) => {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
  });
  particles.forEach((p) => {
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 5, 5);
  });
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.font = "700 19px monospace";
  ctx.textAlign = "left";
  ctx.fillText("TINTA " + inks[ink].name + " " + player.ink, 18, 28);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffdf80";
  ctx.fillText(
    `${player.extraJump ? "ALAS · " : ""}PIEZAS ${Math.min(level.stamps, 3)}/3`,
    canvas.width - 16,
    28,
  );
  ctx.textAlign = "left";
  if (paused) {
    ctx.fillStyle = "rgba(0,0,0,.8)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "700 38px Arial";
    ctx.fillText("PAUSA", canvas.width / 2, 250);
  }
}
function drawReward() {
  drawLevel();
  ctx.fillStyle = "rgba(0,0,0,.86)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#50ffbd";
  ctx.font = "700 42px Arial";
  ctx.textAlign = "center";
  ctx.fillText("PEDIDO COMPLETADO", 480, 200);
  ctx.fillStyle = "#fff";
  ctx.font = "700 19px monospace";
  ctx.fillText(
    levelIndex === 2
      ? "TOCÁ PARA VOLVER AL TALLER"
      : "TOCÁ PARA EL SIGUIENTE NIVEL",
    480,
    245,
  );
  ctx.fillStyle = "#ffdd67";
  ctx.fillText(
    level.stamps >= 3 ? "★ COLECCIÓN COMPLETA" : `PIEZAS ${level.stamps}/3`,
    480,
    285,
  );
}
const advance = fixedClock(update);
function loop(time) {
  advance(time);
  const targetWidth = scene === "level" && innerHeight > innerWidth ? 540 : W;
  if (canvas.width !== targetWidth) {
    canvas.width = targetWidth;
    canvas.style.aspectRatio = targetWidth + "/" + H;
  }
  if (scene === "workshop") drawWorkshop();
  else if (scene === "reward") drawReward();
  else drawLevel();
  requestAnimationFrame(loop);
}
function down(e) {
  if (e.target === nameEl) return;
  const key = e.code || e.key;
  if (
    scene === "level" &&
    !paused &&
    !keys[key] &&
    !e.repeat &&
    ["ArrowUp", "KeyW", "Space"].includes(key) &&
    !player.ground &&
    player.extraJump
  ) {
    player.extraJump = false;
    canvas.dataset.jump = "double";
    player.vy = -8;
    window.ArcadeFX?.hit(true);
    addParticles(player.x + 15, player.y + 42, "#62eeff", 9);
  }
  keys[key] = true;
  if (e.code === "KeyZ") ink = (ink + 1) % 3;
  if (e.code === "KeyX") fire();
  if (e.code === "KeyE") fire();
  if (e.code === "KeyP" && !e.repeat) pause.click();
}
function up(e) {
  keys[e.code || e.key] = false;
}
window.addEventListener("blur", () => {
  for (const k of Object.keys(keys)) keys[k] = false;
  if (scene === "level" && !paused) pause.click();
});
document.addEventListener("keydown", down);
document.addEventListener("keyup", up);
document.querySelectorAll("[data-key]").forEach((b) => {
  let k = b.dataset.key;
  b.addEventListener("pointerdown", (event) => {
    b.setPointerCapture?.(event.pointerId);
    down({ code: k });
  });
  b.addEventListener("lostpointercapture", () => up({ code: k }));
  b.addEventListener("pointercancel", () => up({ code: k }));
  b.addEventListener("pointerup", () => up({ code: k }));
  b.addEventListener("pointerleave", () => up({ code: k }));
});
canvas.addEventListener("pointerdown", (event) => {
  if (scene === "workshop") {
    let x = event.offsetX * (W / canvas.clientWidth);
    const y = (event.offsetY * H) / canvas.clientHeight;
    startLevel(
      y >= 395 && x >= 190 && x <= 770
        ? Math.min(2, Math.floor((x - 190) / 195))
        : save.unlocked - 1,
    );
  } else if (scene === "reward") {
    advanceReward();
  }
});
function advanceReward() {
  if (scene !== "reward") return;
  if (levelIndex < 2) startLevel(levelIndex + 1);
  else {
    rewardPanel.hidden = true;
    scene = "workshop";
    score = 0;
    quality = 100;
    updateHud();
  }
}
window.addEventListener("runner-next", advanceReward);
const rankingLink = document.createElement("a");
rankingLink.className = "ranking-link";
rankingLink.href = "/ranking/?juego=rem_runner";
rankingLink.textContent = "Ver ranking del juego →";
rankingLink.hidden = true;
saveRunner.after(rankingLink);
ArcadeScores.ready.then(() => {
  if (!nameEl.value && ArcadeScores.account?.alias)
    nameEl.value = ArcadeScores.account.alias;
});
nameEl.value = ArcadeScores.read("arcade-player-name") || "";
saveRunner.onclick = async () => {
  saveRunner.disabled = true;
  const run = ArcadeScores.current;
  const result = await ArcadeScores.save(nameEl.value);
  if (run !== ArcadeScores.current) return;
  saveRunner.textContent = result.message;
  saveRunner.disabled = result.ok;
  rankingLink.hidden = !result.ok;
};
if (ArcadeScores.read("rem-sound") !== null)
  save.muted = ArcadeScores.read("rem-sound") === "off";
mute.onclick = () => {
  save.muted = !save.muted;
  mute.textContent = save.muted ? "Audio off" : "Audio";
  persist();
};
mute.textContent = save.muted ? "Audio off" : "Audio";
pause.onclick = () => {
  if (scene !== "level") return;
  paused = !paused;
  pause.textContent = paused ? "Continuar" : "Pausa";
};
updateHud();
setMessage("Tocá el Taller REM para comenzar");
requestAnimationFrame(loop);
