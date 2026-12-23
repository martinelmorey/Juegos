(() => {
  const $ = (selector) => document.querySelector(selector);
  if (new URLSearchParams(location.search).has("perfil")) return;
  const form = $("#profile-form");
  function sprite(id) {
    const image = new Image();
    image.alt = "";
    image.src = `/assets/neo/${id}.png`;
    return image;
  }
  for (const key of avatarKeys) {
    const label = document.createElement("label"),
      radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "avatar";
    radio.value = key;
    radio.setAttribute("aria-label", games.find(([id]) => key === id)[1]);
    label.append(radio, sprite(key));
    $("#avatars").append(label);
  }
  function collection(selector, keys, empty) {
    const root = $(selector);
    root.replaceChildren();
    if (!keys.length) {
      const p = document.createElement("p");
      p.textContent = empty;
      root.append(p);
    }
    for (const key of new Set(keys)) {
      const link = document.createElement("a"),
        title = document.createElement("b"),
        action = document.createElement("span");
      link.href = gamePath(key);
      title.textContent = games.find(([id]) => id === key)[1];
      action.textContent =
        selector === "#bests"
          ? ArcadeScores.format(key, ArcadeScores.personal(key))
          : "Jugar →";
      link.append(sprite(key), title, action);
      root.append(link);
    }
  }
  function showMissions() {
    const { game, goal, played, days, done, streak, best } =
      ArcadeScores.missions();
    $("#streak").textContent =
      `Racha: ${streak} ${streak === 1 ? "día" : "días"} · Mejor: ${best}`;
    const remaining = 3 - (streak % 3);
    $("#streak-goal").textContent = ArcadeScores.cloud
      ? ""
      : `+30 XP en ${remaining} ${remaining === 1 ? "día más" : "días más"} de racha`;
    const daily = $("#daily");
    daily.href = gamePath(game);
    const label = document.createElement("span");
    const target =
      game === "memory" ? `${goal} intentos o menos` : `${goal} puntos o más`;
    label.textContent = games.find(([id]) => id === game)[1] + " · " + target;
    const action = document.createElement("b");
    action.textContent = done ? "✓ Listo" : "Jugar →";
    daily.replaceChildren(sprite(game), label, action);
    const badges = $("#badges");
    badges.replaceChildren();
    for (const [name, count, target] of [
      ["Explorá 5 juegos", played.length, 5],
      ["Probá los 16", played.length, games.length],
      ["Ganá 7 retos", days, 7],
    ]) {
      const badge = document.createElement("span");
      badge.dataset.won = count >= target;
      badge.textContent = `${name} · ${count >= target ? "★" : `${count}/${target}`}`;
      badges.append(badge);
    }
    $("#missions").hidden = false;
  }
  function refresh() {
    showMissions();
    const data = ArcadeScores.progress(),
      xp = ArcadeScores.xp();
    const name = ArcadeScores.read("arcade-player-name");
    renderProgress(
      {
        played: data.played,
        alias: name,
        avatar: ArcadeScores.read("rem-avatar"),
      },
      xp,
    );
    for (const [i, input] of [...form.elements.avatar].entries()) {
      const required = (i - 4) * 100;
      input.disabled = xp < required;
      input.parentElement.dataset.locked = input.disabled
        ? "Nv. " + (i - 3)
        : "";
      input.parentElement.title = input.disabled
        ? `Se desbloquea en el nivel ${i - 3}`
        : input.getAttribute("aria-label");
    }
    $("#history").replaceChildren();
    for (const item of data.history) {
      const game = games.find(([id]) => id === item?.game);
      if (
        !game ||
        !Number.isSafeInteger(item.score) ||
        !Number.isFinite(Date.parse(item.at))
      )
        continue;
      const link = document.createElement("a"),
        label = document.createElement("div"),
        date = document.createElement("small"),
        score = document.createElement("span");
      link.href = gamePath(item.game);
      label.textContent = game[1];
      date.textContent = new Date(item.at).toLocaleString("es-UY", {
        dateStyle: "short",
        timeStyle: "short",
      });
      label.append(date);
      score.textContent = ArcadeScores.format(item.game, item.score);
      link.append(sprite(item.game), label, score);
      $("#history").append(link);
    }
    if (!$("#history").children.length)
      $("#history").textContent = "Tus últimas 20 partidas van a aparecer acá.";
    if (ArcadeScores.account) {
      $("#sharing").hidden = false;
      $("#shared").checked = data.shared;
      $("#card-link").hidden = !data.shared;
      $("#card-link").href =
        "/mi-arcade/?perfil=" + encodeURIComponent(data.ref);
      $("#feedback").textContent =
        "Guardá los cambios para actualizar tu perfil. Tus marcas del ranking siguen siendo públicas.";
    }
    $("#alias").value = ArcadeScores.read("arcade-player-name") || "";
    const chosen = ArcadeScores.read("rem-avatar");
    form.elements.avatar.value =
      avatarKeys.includes(chosen) &&
      !form.elements.avatar[avatarKeys.indexOf(chosen)].disabled
        ? chosen
        : avatarKeys[0];
    collection(
      "#stars",
      list("rem-stars"),
      "Tocá la estrella de un juego en Inicio para guardarlo acá.",
    );
    collection(
      "#recent-games",
      list("rem-recent").slice(0, 4),
      "Acá vas a encontrar tus últimos juegos.",
    );
    collection(
      "#bests",
      games
        .map(([id]) => id)
        .filter((id) => ArcadeScores.personal(id) !== null),
      "Al terminar una partida, guardá el puntaje para ver tu mejor marca.",
    );
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    const name = $("#alias").value.trim().toUpperCase();
    if (name.length < 2 || name.length > 16 || /[\x00-\x1f]/.test(name)) {
      $("#feedback").textContent = "Usá entre 2 y 16 caracteres.";
      return;
    }
    if (ArcadeScores.cloud) {
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        await ArcadeScores.sync({
          nickname: name,
          sprite: form.elements.avatar.value,
          visible: $("#shared").checked,
        });
        refresh();
        $("#feedback").textContent = "Perfil sincronizado.";
      } catch {
        $("#feedback").textContent =
          "No se pudo sincronizar. Volvé a intentar.";
      } finally {
        button.disabled = false;
      }
      return;
    }
    try {
      localStorage.setItem("arcade-player-name", name);
      localStorage.setItem("rem-avatar", form.elements.avatar.value);
      $("#alias").value = name;
      window.dispatchEvent(new Event("profilechange"));
      refresh();
      $("#feedback").textContent =
        "Perfil guardado en este navegador. Los récords anteriores no cambian de alias.";
    } catch {
      $("#feedback").textContent =
        "No se pudo guardar. Revisá los permisos de almacenamiento.";
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !$("#missions").hidden) showMissions();
  });
  ArcadeScores.ready.then((ok) => {
    if (ok) {
      refresh();
      ArcadeScores.watchDay(showMissions);
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
})();
