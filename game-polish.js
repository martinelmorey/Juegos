(() => {
  const $ = (selector) => document.querySelector(selector);
  const stage = $("#stage"),
    game = document.body.dataset.game?.replace("-", "_");
  if (!game) return;
  const muted = $("#mute"),
    pause = $("#pause-button,#pause");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const store = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  };
  function remember() {
    let old = [];
    try {
      const saved = JSON.parse(ArcadeScores.read("rem-recent"));
      if (Array.isArray(saved)) old = saved;
    } catch {}
    store(
      "rem-recent",
      JSON.stringify([game, ...old.filter((id) => id !== game)].slice(0, 4)),
    );
  }
  if (ArcadeScores.current) remember();
  window.addEventListener("runstart", remember);

  // A native modal keeps pointer and keyboard input off the paused board.
  const menu = document.createElement("dialog");
  menu.id = "neo-options";
  menu.setAttribute("aria-labelledby", "neo-title");
  menu.innerHTML = `<h2 id="neo-title">Opciones</h2><button id="neo-sound"></button><button id="neo-haptic"></button><button id="neo-full"></button><p role="status"></p><button id="neo-continue" autofocus>Volver al juego</button>`;
  document.body.append(menu);
  const open = document.createElement("button");
  open.id = "neo-open";
  open.title = "Pausa y opciones";
  open.setAttribute("aria-label", open.title);
  open.setAttribute("aria-haspopup", "dialog");
  $(".game-first-identity").append(open);
  // Narrow Runner headers keep the audio action in this menu only.
  if (game === "rem_runner" && muted) {
    const compact = matchMedia("(max-width: 379px)");
    const syncMute = () => {
      muted.hidden = compact.matches;
    };
    compact.addEventListener("change", syncMute);
    syncMute();
  }
  const audio = $("#neo-sound"),
    vibration = $("#neo-haptic"),
    full = $("#neo-full");
  let sound = muted
    ? muted.textContent !== "Audio off"
    : ArcadeScores.read("rem-sound") !== "off";
  let haptic = ArcadeScores.read("rem-haptic") !== "off",
    context;
  function sync() {
    for (const [button, label, on] of [
      [audio, "Sonido", sound],
      [vibration, "Vibración", haptic],
    ]) {
      button.textContent = label + " · " + (on ? "Sí" : "No");
      button.setAttribute("aria-pressed", on);
    }
    vibration.hidden = !navigator.vibrate;
    full.hidden = !document.fullscreenEnabled;
    full.textContent = document.fullscreenElement
      ? "Salir de pantalla completa"
      : "Pantalla completa";
  }
  function unlock() {
    if (!sound || !window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state === "suspended") context.resume().catch(() => {});
    } catch {}
  }
  // Timbre, home pitch, interval and note length. One audio context per page.
  const voices = {
    snake: ["triangle", 523, 1.5, 0.09],
    pong: ["sine", 294, 2, 0.07],
    breakout: ["square", 392, 1.5, 0.055],
    dodge: ["sawtooth", 147, 2, 0.08],
    merge: ["sine", 330, 1.25, 0.15],
    connect: ["triangle", 196, 1.5, 0.12],
    tic: ["square", 440, 1.33, 0.06],
    memory: ["sine", 659, 1.5, 0.19],
    simon: ["triangle", 262, 1.5, 0.22],
    reaction: ["square", 587, 2, 0.08],
    whack: ["triangle", 247, 2, 0.07],
    math: ["sine", 494, 1.5, 0.12],
    maze: ["triangle", 370, 1.33, 0.16],
    rps: ["square", 220, 1.5, 0.08],
    tetris: ["square", 349, 1.25, 0.065],
    rem_runner: ["triangle", 311, 2, 0.095],
  };
  const [wave, root, interval, length] = voices[game] || voices.snake;
  document.body.dataset.voice = `${wave}-${root}`;
  const panorama = new Image();
  if (Object.hasOwn(voices, game)) {
    const nested = game === "tetris" || game === "rem_runner";
    panorama.src = `${nested ? "../" : ""}assets/worlds/${game}.png`;
    document.body.dataset.scene = panorama.src;
    document.body.style.setProperty("--panorama", `url("${panorama.src}")`);
  }
  const active = new Set();
  function play(notes, duration = length) {
    if (!sound || context?.state !== "running" || document.hidden) return;
    notes.forEach((freq, i) => {
      if (active.size >= 12) return;
      const t = context.currentTime + i * Math.min(0.082, duration * 0.8);
      const osc = context.createOscillator(),
        gain = context.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(
        wave === "sine" ? 0.052 : 0.025,
        t + 0.004,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain).connect(context.destination);
      active.add(osc);
      osc.onended = () => {
        active.delete(osc);
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(t);
      osc.stop(t + duration + 0.005);
    });
  }
  function silence() {
    for (const osc of active) osc.stop();
    active.clear();
  }
  window.ArcadeFX = {
    pad(index) {
      play([[262, 330, 392, 523][index]]);
    },
    tone(freq, duration) {
      play([freq], duration);
    },
    hit(high = false) {
      play([high ? root * interval : root]);
    },
    reward() {
      play([root, root * interval, root * 2]);
    },
    miss() {
      play([root, root * 0.67]);
    },
    backdrop(ctx, x, y, width, height, alpha) {
      if (!panorama.naturalWidth) return;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = alpha;
      ctx.drawImage(panorama, x, y, width, height);
      ctx.restore();
    },
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) silence();
  });
  function buzz() {
    if (haptic && navigator.userActivation?.hasBeenActive)
      navigator.vibrate?.(9);
  }
  document.addEventListener(
    "pointerdown",
    (e) => {
      unlock();
      if (menu.open) return;
      if (
        e.target.closest(
          ".controls button,.mobile-controls button,#stage button,canvas",
        )
      ) {
        buzz();
        if (
          ![
            "simon",
            "tic",
            "connect",
            "rem_runner",
            "whack",
            "math",
            "rps",
            "maze",
          ].includes(game)
        )
          play([root * 0.75], 0.052);
      }
    },
    true,
  );
  function setSound(on) {
    sound = on;
    if (!on) silence();
    store("rem-sound", on ? "on" : "off");
    sync();
    if (on) unlock();
  }
  muted?.addEventListener("click", () =>
    setSound(muted.textContent !== "Audio off"),
  );
  audio.onclick = () => {
    if (muted) muted.click();
    else setSound(!sound);
    play([660, 880]);
  };
  vibration.onclick = () => {
    haptic = !haptic;
    store("rem-haptic", haptic ? "on" : "off");
    sync();
    buzz();
  };
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $("#neo-options p").textContent = "Pantalla completa no disponible.";
    }
  };
  document.addEventListener("fullscreenchange", sync);
  let resumeNative = false;
  function options() {
    if (menu.open) return;
    silence();
    if (stage) playClock.pause();
    else if (pause.textContent !== "Continuar") {
      pause.click();
      resumeNative = pause.textContent === "Continuar";
    }
    $("#neo-title").textContent =
      ArcadeScores.current && !ArcadeScores.current.done ? "Pausa" : "Opciones";
    sync();
    menu.showModal();
  }
  open.onclick = options;
  $("#neo-continue").onclick = () => menu.close();
  menu.onclose = () => {
    if (stage) playClock.resume();
    if (resumeNative && pause.textContent === "Continuar") pause.click();
    resumeNative = false;
  };
  document.addEventListener(
    "keydown",
    (e) => {
      if (menu.open) {
        e.stopPropagation();
        return;
      }
      unlock();
      if (
        stage &&
        e.key.toLowerCase() === "p" &&
        !e.repeat &&
        !e.target.closest?.("input")
      )
        options();
    },
    true,
  );
  document.addEventListener("visibilitychange", () => {
    if (
      !document.hidden ||
      menu.open ||
      !ArcadeScores.current ||
      ArcadeScores.current.done
    )
      return;
    if (stage) options();
    else if (pause.textContent !== "Continuar") pause.click();
  });

  if (game === "snake") {
    const marquee = document.createElement("div"),
      horizon = document.createElement("div");
    marquee.className = "neo-marquee";
    horizon.className = "neo-horizon";
    function decorate() {
      const best = ArcadeScores.personal(game);
      marquee.textContent =
        best === null ? "Comé y crecé" : "Mejor marca · " + best;
      stage.append(marquee, horizon);
    }
    decorate();
    window.addEventListener("runstart", () => queueMicrotask(decorate));
  }
  if (["maze", "snake"].includes(game)) {
    let origin;
    stage.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary) return;
      stage.setPointerCapture(e.pointerId);
      origin = e;
    });
    stage.addEventListener("pointermove", (e) => {
      if (!origin || e.pointerId !== origin.pointerId || menu.open) return;
      const x = e.clientX - origin.clientX,
        y = e.clientY - origin.clientY;
      if (Math.max(Math.abs(x), Math.abs(y)) < 25) return;
      const key =
        "Arrow" +
        (Math.abs(x) > Math.abs(y)
          ? x > 0
            ? "Right"
            : "Left"
          : y > 0
            ? "Down"
            : "Up");
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true }),
      );
      document.dispatchEvent(
        new KeyboardEvent("keyup", { key, bubbles: true }),
      );
      origin = e;
    });
    stage.addEventListener("lostpointercapture", () => (origin = null));
    $("#hint").textContent =
      game === "snake"
        ? "Deslizá · dorada = cruzar un borde"
        : "Deslizá · la llave libera la gema.";
  }
  if (game === "pong")
    $("#hint").textContent = "Mantené las flechas o arrastrá la paleta.";

  const score = $("#score"),
    banner = document.createElement("div");
  banner.id = "neo-result";
  banner.setAttribute("role", "status");
  document.body.append(banner);
  let last = 0,
    previousLabel = score.textContent,
    prev = parseInt(previousLabel) || 0,
    hide;
  function burst(count) {
    if (motion.matches || !Element.prototype.animate) return;
    const rect = score.getBoundingClientRect();
    for (let i = 0; i < count; i++) {
      const pixel = document.createElement("i"),
        angle = (i * 2 * Math.PI) / count;
      pixel.className = "neo-pixel";
      pixel.style.left = rect.left + rect.width / 2 + "px";
      pixel.style.top = rect.bottom + "px";
      pixel.style.background = ["#53ffbf", "#ff67bd", "#ffdf78"][i % 3];
      document.body.append(pixel);
      const anim = pixel.animate(
        [
          { transform: "none" },
          {
            transform: `translate(${Math.cos(angle) * 52}px,${Math.sin(angle) * 52 + 30}px)`,
            opacity: 0,
          },
        ],
        { duration: 460, easing: "ease-out" },
      );
      anim.onfinish = anim.oncancel = () => pixel.remove();
    }
  }
  new MutationObserver(() => {
    const label = score.textContent;
    if (label === previousLabel) return;
    previousLabel = label;
    const next = parseInt(label) || 0;
    // Turn labels, elapsed time and attempts are not achievements.
    if (
      !motion.matches &&
      next > prev &&
      !["maze", "dodge", "memory", "reaction"].includes(game)
    )
      score.animate?.([{ scale: "1" }, { scale: "1.09" }, { scale: "1" }], {
        duration: 180,
        easing: "ease-out",
      });
    if (
      next > prev &&
      (game !== "dodge" || Math.floor(next / 100) > Math.floor(prev / 100)) &&
      ["snake", "merge", "tetris", "breakout", "dodge", "pong"].includes(
        game,
      ) &&
      !ArcadeScores.current?.done &&
      performance.now() - last > 400
    ) {
      last = performance.now();
      play([root, root * interval]);
    }
    prev = next;
  }).observe(score, { childList: true, characterData: true, subtree: true });
  window.addEventListener("runstart", () => {
    silence();
    clearTimeout(hide);
    document.querySelectorAll(".neo-pixel").forEach((pixel) => pixel.remove());
    banner.hidden = true;
    prev = 0;
  });
  window.addEventListener("runend", () => {
    const n = ArcadeScores.current.score,
      best = ArcadeScores.personal(game);
    const record =
      best !== null &&
      (["memory", "reaction"].includes(game) ? n < best : n > best);
    const duel = ["tic", "connect", "pong", "rps"].includes(game);
    const tie = ["tic", "connect"].includes(game) && n === 1;
    const win = duel
      ? n === (game === "pong" ? 7 : 3)
      : ["maze", "memory", "reaction", "rem_runner"].includes(game) ||
        (game === "math" && n === 10) ||
        ArcadeScores.current.victory;
    const title = record
      ? "Nuevo récord"
      : tie
        ? "Empate"
        : win
          ? "¡Victoria!"
          : duel
            ? "Ganó la CPU"
            : "Fin de partida";
    banner.dataset.kind = record ? "best" : win ? "win" : "end";
    banner.textContent = (ArcadeScores.current.daily ? "★ Reto diario" : title) + " · " + ArcadeScores.format(game, n);
    banner.hidden = false;
    clearTimeout(hide);
    hide = setTimeout(() => (banner.hidden = true), 2600);
    if (record || win) {
      burst(record ? 18 : 10);
      buzz();
    }
    play(
      (record
        ? [523, 659, 784, 1047, 1319]
        : win
          ? [523, 659, 784, 1047]
          : [392, 294, 196]
      ).map((note) => note * (root / 392)),
    );
  });
})();
