(() => {
  const $ = (selector) => document.querySelector(selector);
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
  function refresh() {
    $("#alias").value = ArcadeScores.read("arcade-player-name") || "";
    const chosen = ArcadeScores.read("rem-avatar");
    form.elements.avatar.value = avatarKeys.includes(chosen)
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
  form.onsubmit = (event) => {
    event.preventDefault();
    const name = $("#alias").value.trim().toUpperCase();
    if (name.length < 2 || name.length > 16 || /[\x00-\x1f]/.test(name)) {
      $("#feedback").textContent = "Usá entre 2 y 16 caracteres.";
      return;
    }
    try {
      localStorage.setItem("arcade-player-name", name);
      localStorage.setItem("rem-avatar", form.elements.avatar.value);
      $("#alias").value = name;
      window.dispatchEvent(new Event("profilechange"));
      $("#feedback").textContent =
        "Perfil guardado en este navegador. Los récords anteriores no cambian de alias.";
    } catch {
      $("#feedback").textContent =
        "No se pudo guardar. Revisá los permisos de almacenamiento.";
    }
  };
  refresh();
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) refresh();
  });
})();
