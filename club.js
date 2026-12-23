window.ArcadeClub = (() => {
  const scores = ArcadeScores;
  const styles = [
    [
      "Clásica",
      [
        "#56ffcc",
        "#60baff",
        "#ffac60",
        "#ffe570",
        "#a5f477",
        "#bf89ff",
        "#ff6798",
      ],
    ],
    [
      "Glaciar",
      [
        "#54dfff",
        "#819bff",
        "#e0ffff",
        "#98effa",
        "#8afad7",
        "#c6a4ff",
        "#639bdb",
      ],
    ],
    [
      "Solar",
      [
        "#ff9142",
        "#ff5775",
        "#fff195",
        "#f8af66",
        "#e893dc",
        "#ffcb30",
        "#ff7474",
      ],
    ],
    [
      "Prisma",
      [
        "#ff70dc",
        "#57ebff",
        "#fcff87",
        "#ff947e",
        "#9ff873",
        "#bb94ff",
        "#fffadf",
      ],
    ],
  ];
  const requirements = ["Disponible", "Nivel 2", "Nivel 3", "Ganá una copa"];
  function unlocked(i, m) {
    return (
      i === 0 || (i === 3 ? m.cup.medals.length > 0 : scores.xp() >= i * 100)
    );
  }
  function key(game, m) {
    return `rem-skin:${m.key}:${game}`;
  }
  function equipped(game, m) {
    const i = Number(scores.read(key(game, m)));
    return Number.isInteger(i) && i > 0 && i < styles.length && unlocked(i, m)
      ? i
      : 0;
  }
  function paint(game, canvas, onApply) {
    const palette = [];
    const apply = () => {
      const index = equipped(game, scores.missions());
      canvas.dataset.skin = styles[index][0];
      if (index) {
        palette.push(...styles[index][1]);
        onApply?.(palette);
      }
    };
    if (scores.cloud)
      scores.ready.then((ok) => {
        if (ok) apply();
      });
    else apply();
    return palette;
  }
  return { styles, requirements, unlocked, key, equipped, paint };
})();

(() => {
  const $ = (id) => document.getElementById(id);
  const link = $("cup-link"),
    club = $("club");
  if ((!link && !club) || new URLSearchParams(location.search).has("perfil"))
    return;
  const scores = ArcadeScores;
  const { styles, requirements, unlocked, key, equipped } = ArcadeClub;
  const name = (id) => games.find(([k]) => k === id)[1];
  let selected = "snake";
  function node(tag, text) {
    const n = document.createElement(tag);
    n.textContent = text;
    return n;
  }
  function gameIcon(id) {
    const img = new Image(36, 36);
    img.alt = "";
    img.src = `/assets/neo/${id}.png`;
    return img;
  }
  function render() {
    const m = scores.missions();
    const { cup } = m;
    const total = cup.completed.length;
    const won = total === cup.games.length;
    if (link) {
      link.hidden = false;
      link.replaceChildren(
        node("b", cup.name + " · " + (won ? "★" : `${total}/3`)),
        node("small", "Mis skins →"),
      );
      return;
    }
    club.hidden = false;
    $("cup-title").textContent = cup.name + " · " + total + "/3";
    $("cup-note").textContent = won
      ? "¡Insignia ganada! Nueva copa el lunes."
      : `Terminá una partida en cada juego. ${cup.daysLeft === 1 ? "Último día" : `Quedan ${cup.daysLeft} días, incluido hoy`}.`;
    $("cup-games").replaceChildren(
      ...cup.games.map((id) => {
        const a = node("a", name(id));
        a.href = gamePath(id);
        a.prepend(gameIcon(id));
        const done = cup.completed.includes(id);
        a.dataset.done = done;
        a.append(node("b", done ? "✓ Listo" : "Jugar →"));
        return a;
      }),
    );
    $("cup-prize").textContent = cup.medals.length
      ? `★ ${cup.medals.length} ${cup.medals.length === 1 ? "insignia" : "insignias"} · Prisma disponible`
      : "Premio: insignia de la copa y skin Prisma para los cuatro juegos.";
    $("medals").replaceChildren(
      ...cup.trophies.map(({ title, count }) => {
        const badge = node("div", title.slice(5));
        badge.dataset.won = count > 0;
        badge.setAttribute("aria-label", `${title}: ${count} ganadas`);
        const shield = node("b", count ? String(count) : "–");
        badge.prepend(shield);
        return badge;
      }),
    );
    for (const b of $("skin-games").children)
      b.setAttribute("aria-pressed", b.dataset.id === selected);
    const active = equipped(selected, m);
    const choices = $("skins");
    styles.forEach((_, i) => {
      const b = choices.children[i];
      b.disabled = !unlocked(i, m);
      b.setAttribute("aria-pressed", active === i);
      b.lastChild.textContent =
        active === i ? "✓ Equipada" : b.disabled ? requirements[i] : "Equipar";
    });
    $("skin-play").href = gamePath(selected);
    $("skin-play").textContent = "Jugar " + name(selected) + " →";
  }
  if (club) {
    for (const id of ["snake", "tetris", "pong", "maze"]) {
      const b = node("button", name(id));
      b.type = "button";
      b.dataset.id = id;
      b.prepend(gameIcon(id));
      b.onclick = () => {
        selected = id;
        $("skin-status").textContent = "";
        render();
      };
      $("skin-games").append(b);
    }
    styles.forEach(([label, colors], i) => {
      const b = node("button", label);
      b.type = "button";
      const swatch = node("div", "");
      swatch.className = "swatch";
      for (const color of colors) {
        const chip = node("i", "");
        chip.style.backgroundColor = color;
        swatch.append(chip);
      }
      b.prepend(swatch);
      b.append(node("small", ""));
      b.onclick = () => {
        const m = scores.missions();
        if (!unlocked(i, m)) return;
        try {
          localStorage.setItem(key(selected, m), String(i));
          render();
          $("skin-status").textContent =
            `${label} equipada en ${name(selected)}.`;
        } catch {
          $("skin-status").textContent =
            "No se pudo guardar en este navegador.";
        }
      };
      $("skins").append(b);
    });
  }
  scores.ready.then((ok) => {
    if (!ok) return;
    render();
    scores.watchDay(render);
    window.addEventListener("pageshow", render);
    window.addEventListener("storage", render);
    if (club && location.hash === "#club") club.scrollIntoView();
  });
})();
