window.ArcadeGames ??= {};
window.ArcadeGames.whack = function ({ stage, score, status, set }) {
  let clean = () => {};
  stage.innerHTML = "";
  let pts = 0,
    left = 30,
    live = true,
    hits = 0,
    misses = 0,
    combo = 0,
    popTimer,
    clock,
    active = -1;
  const grid = document.createElement("div");
  grid.className = "whack-grid";
  grid.dataset.hits = "0";
  grid.dataset.misses = "0";
  grid.setAttribute("role", "grid");
  stage.append(grid);
  function sync() {
    grid.dataset.hits = hits;
    grid.dataset.misses = misses;
    grid.dataset.time = left;
    score.textContent = pts;
    status.textContent = `${left} s · combo ${combo}`;
  }
  for (let i = 0; i < 9; i++) {
    let b = document.createElement("button");
    b.type = "button";
    b.className = "hole";
    b.textContent = "✦";
    b.dataset.state = "empty";
    b.setAttribute("aria-label", `Hueco ${i + 1}, vacío`);
    b.onclick = () => {
      if (!live || i !== active) return;
      hits++;
      combo++;
      pts += combo;
      window.ArcadeFX?.hit(combo >= 3);
      b.classList.remove("active");
      b.dataset.state = "hit";
      b.dataset.combo = "+" + combo;
      b.style.setProperty("--hit-color", combo >= 5 ? "#ffdd70" : "#63ffcf");
      b.setAttribute("aria-label", `Píxel golpeado en hueco ${i + 1}`);
      active = -1;
      set(pts, `¡Golpe! · combo ${combo}`);
      sync();
    };
    grid.append(b);
  }
  function pop() {
    if (!live) return;
    if (active >= 0) {
      const old = grid.children[active];
      old.classList.remove("active");
      old.dataset.state = "empty";
      old.setAttribute("aria-label", `Hueco ${active + 1}, vacío`);
      misses++;
      combo = 0;
    }
    active = Math.floor(Math.random() * 9);
    const target = grid.children[active];
    target.classList.add("active");
    target.dataset.state = "target";
    target.setAttribute("aria-label", `Golpear píxel en hueco ${active + 1}`);
    sync();
    popTimer = playClock.later(pop, 560);
  }
  clock = setInterval(() => {
    if (playClock.paused) return;
    left--;
    sync();
    if (left <= 0) {
      live = false;
      clearInterval(clock);
      playClock.cancel(popTimer);
      grid.dataset.phase = "complete";
      grid.querySelectorAll(".hole").forEach((b, i) => {
        b.classList.remove("active");
        b.dataset.state = "complete";
        b.disabled = true;
        b.setAttribute("aria-label", `Hueco ${i + 1}, partida finalizada`);
      });
      active = -1;
      set(pts, `Final · ${hits} aciertos · ${misses} fallos`, true);
    }
  }, 1000);
  clean = () => {
    live = false;
    clearInterval(clock);
    playClock.cancel(popTimer);
  };
  grid.dataset.phase = "playing";
  set(0, "30 s · combo 0");
  pop();
  return clean;
};
window.ArcadeGames.simon = function ({ stage, set }) {
  let clean = () => {};
  stage.innerHTML = "";
  let seq = [],
    input = [],
    round = 0,
    locked = true,
    timers = [];
  let wrap = document.createElement("div");
  wrap.className = "simon-wrap";
  wrap.dataset.phase = "idle";
  let phase = document.createElement("strong");
  phase.className = "simon-phase";
  phase.textContent = "LISTO";
  let pads = document.createElement("div");
  pads.className = "simon-grid";
  let start = document.createElement("button");
  start.className = "game-btn simon-start";
  start.textContent = "Jugar";
  wrap.append(phase, pads, start);
  stage.append(wrap);
  function lock(value) {
    locked = value;
    [...pads.children].forEach((b) => (b.disabled = value));
  }
  for (let i = 0; i < 4; i++) {
    let b = document.createElement("button");
    b.type = "button";
    b.className = "simon-pad";
    b.textContent = String(i + 1);
    b.setAttribute("aria-label", "Pulso " + (i + 1));
    b.onclick = () => tap(i);
    pads.append(b);
  }
  lock(true);
  function pulse(i) {
    let b = pads.children[i];
    window.ArcadeFX?.pad(i);
    b.classList.add("active");
    timers.push(playClock.later(() => b.classList.remove("active"), 280));
  }
  function show() {
    wrap.dataset.phase = "watch";
    phase.textContent = "MIRÁ";
    set(round, "MIRÁ · ronda " + round);
    lock(true);
    seq.forEach((v, i) =>
      timers.push(playClock.later(() => pulse(v), 420 + i * 500)),
    );
    timers.push(
      playClock.later(
        () => {
          wrap.dataset.phase = "input";
          phase.textContent = "TU TURNO";
          set(round, "TU TURNO · paso 1/" + seq.length);
          lock(false);
        },
        420 + seq.length * 500,
      ),
    );
  }
  function next() {
    round++;
    seq.push(Math.floor(Math.random() * 4));
    input = [];
    show();
  }
  function tap(i) {
    if (locked) return;
    pulse(i);
    if (i !== seq[input.length]) {
      lock(true);
      wrap.dataset.phase = "complete";
      phase.textContent = "FALLASTE";
      set(round - 1, "Secuencia incorrecta", true);
      start.hidden = false;
      start.disabled = false;
      start.textContent = "Reintentar";
      return;
    }
    input.push(i);
    if (input.length === seq.length) {
      lock(true);
      phase.textContent = "CORRECTO";
      set(round, "¡Correcto! · siguiente ronda");
      timers.push(playClock.later(next, 650));
    } else set(round, `TU TURNO · paso ${input.length + 1}/${seq.length}`);
  }
  start.onclick = () => {
    timers.forEach(playClock.cancel);
    timers = [];
    seq = [];
    input = [];
    round = 0;
    start.textContent = "Nueva secuencia";
    start.disabled = true;
    next();
  };
  clean = () => timers.forEach(playClock.cancel);
  set("—", "Tocá Jugar para empezar");
  return clean;
};
window.ArcadeGames.rps = function ({ stage, score, status, set }) {
  let clean = () => {};
  stage.innerHTML = "";
  let wins = 0,
    cpuWins = 0,
    draws = 0,
    timer,
    live = true;
  const words = ["PIEDRA", "PAPEL", "TIJERA"];
  let wrap = document.createElement("div");
  wrap.className = "rps-wrap";
  wrap.dataset.phase = "ready";
  let cpuSlot = document.createElement("div");
  cpuSlot.className = "rps-cpu";
  cpuSlot.textContent = "CPU · ?";
  let scoreLine = document.createElement("strong");
  scoreLine.className = "rps-score";
  let text = document.createElement("p");
  text.className = "rps-result";
  text.textContent = "VOS · elegí una jugada";
  let choices = document.createElement("div");
  choices.className = "rps-choices";
  wrap.append(cpuSlot, scoreLine, text, choices);
  stage.append(wrap);
  function sync() {
    scoreLine.textContent = `VOS ${wins} — ${cpuWins} CPU`;
    score.textContent = wins;
    status.textContent = `Primero a 3 · empates ${draws}`;
  }
  function ready() {
    if (!live) return;
    wrap.dataset.phase = "ready";
    cpuSlot.textContent = "CPU · ?";
    text.textContent = "VOS · elegí una jugada";
    delete wrap.dataset.outcome;
    [...choices.children].forEach(b => {
      b.disabled = false;
      delete b.dataset.picked;
    });
  }
  [
    ["PIEDRA", 0],
    ["PAPEL", 1],
    ["TIJERA", 2],
  ].forEach((v) => {
    let b = document.createElement("button");
    b.type = "button";
    b.className = "rps-choice";
    b.textContent = v[0];
    b.setAttribute("aria-label", "Jugar " + v[0].toLowerCase());
    b.onclick = () => {
      if (!live || wrap.dataset.phase !== "ready") return;
      wrap.dataset.phase = "reveal";
      [...choices.children].forEach((btn) => (btn.disabled = true));
      let cpu = Math.floor(Math.random() * 3),
        d = (v[1] - cpu + 3) % 3;
      cpuSlot.textContent = "CPU · " + words[cpu];
      b.dataset.picked = "true";
      wrap.dataset.outcome = ["tie", "player", "cpu"][d];
      if (d === 1) window.ArcadeFX?.reward();
      else if (d === 0) window.ArcadeFX?.hit();
      else window.ArcadeFX?.miss();
      if (d === 1) {
        wins++;
        text.textContent = `VOS · ${words[v[1]]} vence a ${words[cpu]}`;
      } else if (d === 0) {
        draws++;
        text.textContent = `EMPATE · ambos ${words[v[1]]}`;
      } else {
        cpuWins++;
        text.textContent = `CPU · ${words[cpu]} vence a ${words[v[1]]}`;
      }
      sync();
      if (wins === 3 || cpuWins === 3) {
        live = false;
        wrap.dataset.phase = "complete";
        set(
          wins,
          wins === 3
            ? "¡Ganaste el duelo 3 a " + cpuWins + "!"
            : "CPU gana el duelo " + cpuWins + " a " + wins,
          true,
        );
      } else timer = playClock.later(ready, 720);
    };
    choices.append(b);
  });
  clean = () => playClock.cancel(timer);
  set(0, "Primero a 3");
  sync();
  return clean;
};
window.ArcadeGames.math = function ({ stage, set }) {
  let clean = () => {};
  stage.innerHTML = "";
  let pts = 0,
    answer,
    timer,
    questionNo = 0,
    streak = 0,
    live = true;
  let wrap = document.createElement("div");
  wrap.className = "math-wrap";
  wrap.dataset.phase = "playing";
  let progress = document.createElement("div");
  progress.className = "math-progress";
  let question = document.createElement("strong");
  question.className = "math-question";
  let options = document.createElement("div");
  options.className = "math-options";
  wrap.append(progress, question, options);
  stage.append(wrap);
  function finish() {
    live = false;
    wrap.dataset.phase = "complete";
    set(pts, `Sprint completo · ${pts}/10 correctas`, true);
  }
  function next() {
    if (!live) return;
    questionNo++;
    if (questionNo > 10) {
      finish();
      return;
    }
    progress.textContent = `Pregunta ${questionNo}/10`;
    let a = 1 + Math.floor(Math.random() * 12),
      b = 1 + Math.floor(Math.random() * 12),
      multiply = Math.random() > 0.55;
    answer = multiply ? a * b : a + b;
    question.textContent = a + (multiply ? " × " : " + ") + b + " = ?";
    let vals = [
      answer,
      answer + (1 + Math.floor(Math.random() * 5)),
      Math.max(0, answer - (1 + Math.floor(Math.random() * 5))),
      answer + (2 + Math.floor(Math.random() * 7)),
    ];
    vals = [...new Set(vals)];
    while (vals.length < 4) vals.push(answer + vals.length + 3);
    vals.sort(() => Math.random() - 0.5);
    options.innerHTML = "";
    let firstTry = true;
    vals.forEach((v) => {
      let btn = document.createElement("button");
      btn.type = "button";
      btn.className = "math-option";
      btn.dataset.correct = String(v === answer);
      btn.textContent = v;
      btn.onclick = () => {
        if (!live) return;
        if (v === answer) {
          if (firstTry) {
            pts++;
            wrap.dataset.streak = ++streak;
          }
          window.ArcadeFX?.hit(firstTry);
          btn.dataset.state = "solved";
          [...options.children].forEach((b) => (b.disabled = true));
          const message = streak > 1 ? `¡Racha de ${streak}! +1` : "¡Correcto! +1";
          set(pts, firstTry ? message : "¡Correcto! Sin punto");
          timer = playClock.later(next, 360);
        } else {
          window.ArcadeFX?.miss();
          firstTry = false;
          streak = 0;
          wrap.dataset.streak = "0";
          btn.disabled = true;
          btn.dataset.state = "wrong";
          set(pts, "No es esa · probá otra");
        }
      };
      options.append(btn);
    });
  }
  clean = () => {
    live = false;
    playClock.cancel(timer);
  };
  set(0, "10 preguntas");
  next();
  return clean;
};
window.ArcadeGames.reaction = function ({ stage, set }) {
  let clean = () => {};
  stage.innerHTML = "";
  let b = document.createElement("button");
  b.type = "button";
  b.className = "reaction-box";
  b.setAttribute("aria-live", "polite");
  stage.append(b);
  let state = "waiting",
    startTime = 0,
    timer;
  function paint(next, label) {
    state = next;
    b.dataset.state = next;
    b.textContent = label;
    b.className = "reaction-box state-" + next;
  }
  function arm() {
    paint("waiting", "ESPERÁ…");
    set("—", "Esperá la señal");
    timer = playClock.later(
      () => {
        startTime = playClock.now();
        paint("go", "¡AHORA!");
        set("YA", "Tocá ahora");
      },
      1500 + Math.random() * 3000,
    );
  }
  b.onclick = () => {
    if (state === "waiting") {
      playClock.cancel(timer);
      window.ArcadeFX?.miss();
      paint("early", "MUY PRONTO");
      set("—", "Muy pronto · esperá la señal");
      timer = playClock.later(arm, 900);
    } else if (state === "go") {
      let ms = Math.round(playClock.now() - startTime);
      paint("result", ms + " ms");
      set(
        ms + " ms",
        ms < 250 ? "Reflejos increíbles" : "¡Buen reflejo!",
        true,
        ms,
      );
    }
  };
  clean = () => playClock.cancel(timer);
  arm();
  return clean;
};
