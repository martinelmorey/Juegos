window.ArcadeGames ??= {};
window.ArcadeGames.memory = function ({ stage, set }) {
  let clean = () => {};
  stage.innerHTML = "";
  let icons = ["A", "B", "C", "D", "E", "F", "G", "H"],
    deck = [...icons, ...icons].sort(() => Math.random() - 0.5),
    open = [],
    done = [],
    turns = 0,
    lock = false,
    timer;
  const grid = document.createElement("div");
  grid.className = "memory-grid";
  grid.setAttribute("role", "grid");
  grid.dataset.phase = "choose";
  stage.append(grid);
  const worlds = ["Bosque", "Océano", "Órbita"];
  const world = () => Math.min(2, Math.floor(done.length / 6));
  grid.dataset.world = worlds[0];
  set(0, "Bosque · elegí una carta");
  clean = () => playClock.cancel(timer);
  function syncCard(i, state) {
    const b = grid.children[i];
    b.dataset.state = state;
    if (state === "hidden") b.style.removeProperty("--pal");
    else b.style.setProperty("--pal", `${icons.indexOf(deck[i]) * 100 / 7}%`);
    b.textContent = state === "hidden" ? "" : deck[i];
    b.setAttribute(
      "aria-label",
      state === "hidden"
        ? `Carta ${i + 1}, oculta`
        : `Carta ${i + 1}, ${deck[i]}${state === "matched" ? ", pareja encontrada" : ""}`,
    );
  }
  deck.forEach((v, i) => {
    let b = document.createElement("button");
    b.type = "button";
    b.className = "memory-card";
    b.onclick = () => {
      if (lock || open.includes(i) || done.includes(i)) return;
      b.classList.add("open");
      syncCard(i, "selected");
      open.push(i);
      if (open.length === 1) {
        grid.dataset.phase = "pair";
        set(turns, "Elegí otra carta");
        return;
      }
      turns++;
      lock = true;
      grid.dataset.phase = "checking";
      set(turns, "Comparando…");
      timer = playClock.later(() => {
        if (deck[open[0]] === deck[open[1]]) {
          open.forEach((n) => {
            grid.children[n].classList.remove("open");
            grid.children[n].classList.add("done");
            done.push(n);
            syncCard(n, "matched");
          });
          window.ArcadeFX?.reward();
          const name = worlds[world()];
          if (grid.dataset.world !== name) {
            grid.dataset.world = name;
            if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
              grid.querySelectorAll('[data-state="hidden"]').forEach((card, i) =>
                card.animate([{ transform: "translateY(-4%)" }, { transform: "none" }],
                  { duration: 220, delay: i * 28 }));
          }
          set(turns, `${name} · ${done.length / 2}/8 parejas`);
          if (done.length === 16) {
            grid.dataset.phase = "complete";
            set(turns, "¡Memoria completa!", true);
          }
        } else {
          open.forEach((n) => {
            grid.children[n].classList.remove("open");
            syncCard(n, "hidden");
          });
          window.ArcadeFX?.miss();
          set(turns, "No coinciden · probá otra vez");
        }
        open = [];
        lock = false;
        if (done.length < 16) grid.dataset.phase = "choose";
      }, [650, 510, 390][world()]);
    };
    grid.append(b);
    syncCard(i, "hidden");
  });
  return clean;
};
window.ArcadeGames.merge = function ({ stage, set }) {
  let clean = () => {};
  stage.innerHTML = "";
  let a = Array(16).fill(0),
    pts = 0,
    live = true,
    startPoint = null,
    grid = document.createElement("div");
  grid.className = "merge-grid";
  grid.dataset.phase = "playing";
  grid.setAttribute("role", "grid");
  stage.append(grid);
  let spawned, streak = 0, target = 16, chainWon = false;
  grid.dataset.target = target;
  function add() {
    let empty = a.map((v, i) => (v ? null : i)).filter((v) => v !== null);
    spawned = empty[Math.floor(Math.random() * empty.length)];
    if (spawned !== undefined) a[spawned] = Math.random() < 0.9 ? 2 : 4;
  }
  function canMove() {
    if (a.includes(0)) return true;
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const i = y * 4 + x;
        if (x < 3 && a[i] === a[i + 1]) return true;
        if (y < 3 && a[i] === a[i + 4]) return true;
      }
    return false;
  }
  add();
  add();
  spawned = undefined;
  function draw(message = "Meta 16 · Racha 0/3") {
    grid.innerHTML = "";
    a.forEach((v, i) => {
      let d = document.createElement("div");
      d.className = "tile";
      d.dataset.v = v;
      if (i === spawned) d.classList.add("new-tile");
      d.setAttribute("role", "gridcell");
      d.setAttribute("aria-label", v ? `Ficha ${v}` : "Casilla vacía");
      d.textContent = v || "";
      grid.append(d);
    });
    set(pts, message);
  }
  // Purely visual: a new gesture replaces this grid, including any in-flight pieces.
  function animateTurn(moves) {
    const cells = [...grid.children];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const positions = reduced
      ? []
      : cells.map((c) => [c.offsetLeft, c.offsetTop]);
    for (const { from, other, to, merged } of moves) {
      const tile = cells[to];
      if (merged) tile.classList.add("merged-tile");
      if (reduced) continue;
      const origin = (i) => ({
        transform: `translate(${positions[i][0] - positions[to][0]}px,${positions[i][1] - positions[to][1]}px)`,
      });
      if (!merged) {
        tile.animate([origin(from), { transform: "none" }], {
          duration: 125,
          easing: "ease-out",
        });
        continue;
      }
      // Keep the actual result and accessibility tree current during the slide.
      for (const i of [from, other]) {
        const ghost = tile.cloneNode(false);
        ghost.className = "tile merge-source";
        ghost.removeAttribute("role");
        ghost.setAttribute("aria-hidden", "true");
        ghost.textContent = ghost.dataset.v = a[to] / 2;
        ghost.style.left = positions[to][0] + "px";
        ghost.style.top = positions[to][1] + "px";
        grid.append(ghost);
        const slide = ghost.animate([origin(i), { transform: "none" }], {
          duration: 110,
          easing: "ease-out",
        });
        slide.onfinish = slide.oncancel = () => ghost.remove();
      }
      tile.animate(
        [
          { opacity: 0 },
          { opacity: 1, scale: "1.09", offset: 0.25 },
          { scale: "1" },
        ],
        { delay: 105, duration: 130, fill: "backwards", easing: "ease-out" },
      );
    }
  }
  function turn(dir, input = "keyboard") {
    if (!live) return false;
    const beforeBoard = a.join();
    const moves = [];
    const horizontal = dir === "left" || dir === "right";
    for (let y = 0; y < 4; y++) {
      const row = [0, 1, 2, 3].map((i) => (horizontal ? y * 4 + i : i * 4 + y));
      if (dir === "right" || dir === "down") row.reverse();
      const sources = row.filter((i) => a[i]);
      const values = sources.map((i) => a[i]);
      row.forEach((i) => (a[i] = 0));
      let dest = 0;
      for (let i = 0; i < sources.length; i++) {
        const to = row[dest++];
        const merged = values[i] === values[i + 1];
        a[to] = values[i] * (merged ? 2 : 1);
        const from = sources[i];
        if (merged) {
          pts += a[to];
          i++;
        }
        if (merged || from !== to)
          moves.push({ from, other: sources[i], to, merged });
      }
    }
    const changed = beforeBoard !== a.join();
    grid.dataset.lastInput = input;
    if (changed) {
      add();
      streak = moves.some((move) => move.merged) ? streak + 1 : 0;
      const reached = a.includes(target);
      const won = !chainWon && streak >= 3;
      if (won) chainWon = true;
      if (reached) target = Math.min(2048, target * 2);
      grid.dataset.target = target;
      grid.dataset.streak = streak;
      grid.dataset.chainWon = chainWon;
      draw(`Meta ${target} · ${chainWon ? "Racha ✓" : `Racha ${streak}/3`}`);
      if (won || reached) {
        window.ArcadeFX?.reward();
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
          grid.animate([{ boxShadow: "inset 0 0 24px #60ffcd" }, { boxShadow: "none" }], 460);
      }
      animateTurn(moves);
      if (a.includes(2048)) {
        live = false;
        grid.dataset.phase = "complete";
        set(pts, "¡Llegaste a 2048!", true, pts, true);
      } else if (!canMove()) {
        live = false;
        grid.dataset.phase = "complete";
        set(pts, "Sin movimientos · reiniciá", true);
      }
    } else if (!canMove()) {
      live = false;
      grid.dataset.phase = "complete";
      set(pts, "Sin movimientos · reiniciá", true);
    }
    return changed;
  }
  let kd = (e) => {
    let m = {
      ArrowLeft: "left",
      a: "left",
      ArrowRight: "right",
      d: "right",
      ArrowUp: "up",
      w: "up",
      ArrowDown: "down",
      s: "down",
    }[e.key];
    if (m) {
      e.preventDefault();
      turn(m);
    }
  };
  const point = (e) => ({ x: e.clientX, y: e.clientY });
  const down = (e) => {
    if (!e.isPrimary) return;
    startPoint = { ...point(e), id: e.pointerId };
    grid.setPointerCapture?.(e.pointerId);
  };
  const up = (e) => {
    if (startPoint?.id !== e.pointerId) return;
    const end = point(e),
      dx = end.x - startPoint.x,
      dy = end.y - startPoint.y;
    startPoint = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    turn(
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "down"
          : "up",
      "swipe",
    );
  };
  document.addEventListener("keydown", kd);
  grid.addEventListener("pointerdown", down);
  grid.addEventListener("pointerup", up);
  const cancelSwipe = (e) => {
    if (startPoint?.id === e.pointerId) startPoint = null;
  };
  grid.addEventListener("pointercancel", cancelSwipe);
  grid.addEventListener("lostpointercapture", cancelSwipe);
  clean = () => document.removeEventListener("keydown", kd);
  draw();
  return clean;
};
window.ArcadeGames.tic = function ({ stage, set, ticWinningLine }) {
  let clean = () => {};
  stage.innerHTML = "";
  let board = Array(9).fill(0),
    over = false,
    pending,
    turn = 1,
    winning = [];
  let grid = document.createElement("div");
  grid.className = "tic-grid";
  grid.setAttribute("role", "grid");
  let lastMove;
  stage.append(grid);
  set("VOS", "Turno X");
  function draw() {
    grid.innerHTML = "";
    grid.dataset.player = over ? "done" : turn === 1 ? "x" : "cpu";
    board.forEach((v, i) => {
      let b = document.createElement("button");
      b.type = "button";
      b.className =
        "tic-cell " +
        (v === 1 ? "p1" : v === 2 ? "p2" : "") +
        (winning.includes(i) ? " winner" : "");
      b.textContent = v === 1 ? "×" : v === 2 ? "○" : "";
      b.setAttribute(
        "aria-label",
        `Casilla ${i + 1}, ${v === 1 ? "X" : v === 2 ? "O" : "vacía"}`,
      );
      if (i === lastMove) b.classList.add("last-move");
      if (winning[1] === i) {
        const step = i - winning[0];
        b.classList.add("line-center");
        b.style.setProperty(
          "--angle",
          { 1: 0, 2: -45, 3: 90, 4: 45 }[step] + "deg",
        );
        b.style.setProperty("--length", step % 2 ? "280%" : "390%");
      }
      b.disabled = over || turn !== 1 || Boolean(v);
      b.onclick = () => play(i);
      grid.append(b);
    });
  }
  function end(p) {
    over = true;
    winning = p ? ticWinningLine(board, p) || [] : [];
    set(
      "FIN",
      p === 1
        ? "¡Ganaste! · línea de X"
        : p === 2
          ? "La CPU gana · línea de O"
          : "Empate · tablero completo",
      true,
      p === 1 ? 3 : p === 2 ? 0 : 1,
    );
    draw();
  }
  function findWin(p) {
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = p;
        let win = ticWinningLine(board, p);
        board[i] = 0;
        if (win) return i;
      }
    }
    return -1;
  }
  function cpu() {
    if (over) return;
    let empty = board.map((v, i) => (v ? null : i)).filter((v) => v !== null);
    let i = findWin(2);
    if (i < 0) i = findWin(1);
    if (i < 0) i = empty[Math.floor(Math.random() * empty.length)];
    lastMove = i;
    window.ArcadeFX?.hit();
    board[i] = 2;
    after(2);
  }
  function after(p) {
    const line = ticWinningLine(board, p);
    if (line) {
      winning = line;
      end(p);
    } else if (!board.includes(0)) end(0);
    else if (p === 1) {
      turn = 2;
      set("CPU", "CPU pensando…");
      draw();
    } else {
      turn = 1;
      set("VOS", "Turno X");
      draw();
    }
  }
  function play(i) {
    if (over || turn !== 1 || board[i]) return;
    lastMove = i;
    window.ArcadeFX?.hit(true);
    board[i] = 1;
    after(1);
    if (!over) pending = playClock.later(cpu, 300);
  }
  clean = () => playClock.cancel(pending);
  draw();
  return clean;
};
window.ArcadeGames.connect = function ({ stage, set, connectWinningLine }) {
  let clean = () => {};
  stage.innerHTML = "";
  let a = Array(42).fill(0),
    turn = 1,
    over = false,
    pending,
    winning = [];
  const wrap = document.createElement("div");
  wrap.className = "connect-wrap";
  const drops = document.createElement("div");
  drops.className = "connect-drops";
  const g = document.createElement("div");
  g.className = "connect-grid";
  g.setAttribute("role", "grid");
  wrap.append(drops, g);
  let lastMove;
  stage.append(wrap);
  set("VOS", "Turno verde");
  function place(col, p) {
    for (let y = 5; y >= 0; y--) {
      let i = y * 7 + col;
      if (!a[i]) {
        lastMove = i;
        a[i] = p;
        window.ArcadeFX?.hit(p === 1);
        return true;
      }
    }
    return false;
  }
  function available() {
    return [0, 1, 2, 3, 4, 5, 6].filter((col) => !a[col]);
  }
  function draw() {
    drops.innerHTML = "";
    for (let col = 0; col < 7; col++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "connect-drop";
      b.textContent = "↓";
      b.setAttribute("aria-label", `Soltar ficha en columna ${col + 1}`);
      b.disabled = over || turn !== 1 || a[col] !== 0;
      b.onclick = () => go(col);
      drops.append(b);
    }
    g.innerHTML = "";
    g.dataset.player = over ? "done" : turn === 1 ? "green" : "cpu";
    a.forEach((v, i) => {
      let cell = document.createElement("div");
      cell.className =
        "connect-cell " +
        (v === 1 ? "p1" : v === 2 ? "p2" : "") +
        (winning.includes(i) ? " winner" : "");
      if (i === lastMove) {
        const row = Math.floor(i / 7);
        cell.classList.add("last-move");
        cell.style.setProperty("--fall", `${-100 * row}%`);
        cell.style.setProperty("--duration", `${130 + 19 * row}ms`);
      }
      cell.setAttribute("role", "gridcell");
      cell.setAttribute(
        "aria-label",
        v === 1 ? "Ficha verde" : v === 2 ? "Ficha blanca" : "Casilla vacía",
      );
      g.append(cell);
    });
  }
  function go(col) {
    if (over || turn !== 1 || !place(col, 1)) return;
    after(1);
    if (!over)
      pending = playClock.later(() => {
        const options = available();
        if (!options.length) {
          over = true;
          set("FIN", "Empate · tablero completo", true, 1);
          draw();
          return;
        }
        // Take a win before blocking a threat. Otherwise vary the opening.
        function tactical(player) {
          return options.find((col) => {
            let i = 35 + col;
            while (a[i]) i -= 7;
            a[i] = player;
            const line = connectWinningLine(a, player);
            a[i] = 0;
            return !!line;
          });
        }
        place(
          tactical(2) ??
            tactical(1) ??
            options[Math.floor(Math.random() * options.length)],
          2,
        );
        after(2);
      }, 350);
  }
  function after(p) {
    winning = connectWinningLine(a, p) || [];
    if (winning.length) {
      over = true;
      set(
        "FIN",
        p === 1
          ? "¡Ganaste! · cuatro verdes en línea"
          : "La CPU conectó 4 · revancha disponible",
        true,
        p === 1 ? 3 : 0,
      );
    } else if (!available().length) {
      over = true;
      set("FIN", "Empate · tablero completo", true, 1);
    } else {
      turn = p === 1 ? 2 : 1;
      set(
        turn === 1 ? "VOS" : "CPU",
        turn === 1 ? "Turno verde" : "CPU pensando…",
      );
    }
    draw();
  }
  clean = () => playClock.cancel(pending);
  draw();
  return clean;
};
