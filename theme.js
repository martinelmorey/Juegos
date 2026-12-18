(() => {
  const key = "arcade-theme";
  const apply = (theme) => {
    document.documentElement.dataset.theme = theme;
    const b = document.querySelector("#theme-toggle");
    if (b) {
      const light = theme === "light";
      b.textContent = light ? "☾" : "☀";
      b.setAttribute(
        "aria-label",
        light ? "Activar modo oscuro" : "Activar modo claro",
      );
      b.title = light ? "Modo oscuro" : "Modo claro";
    }
  };
  try {
    apply(localStorage.getItem(key) || "dark");
  } catch {
    apply("dark");
  }
  document.addEventListener("DOMContentLoaded", () => {
    let b = document.createElement("button");
    b.id = "theme-toggle";
    b.type = "button";
    b.className = "theme-toggle";
    b.onclick = () => {
      let next =
        document.documentElement.dataset.theme === "light" ? "dark" : "light";
      try {
        localStorage.setItem(key, next);
      } catch {}
      apply(next);
    };
    (
      document.querySelector("[data-ui=game-first] .game-first-bar") ||
      document.body
    ).append(b);
    apply(document.documentElement.dataset.theme || "dark");
  });
})();
