(() => {
  const nav = document.createElement("nav");
  nav.className = "app-nav";
  nav.setAttribute("aria-label", "Navegación principal");
  const current = location.pathname.replace(/index\.html$/, "");
  for (const [url, title, path] of [
    ["/", "Inicio", "M7 1h2v2h2v2h2v2h2v2h-2v6H9v-5H7v5H3V9H1V7h2V5h2V3h2z"],
    [
      "/ranking/",
      "Ranking",
      "M3 1h10v2h3v5h-2v2h-3v1H9v2h3v2H4v-2h3v-2H5v-1H2V8H0V3h3zM2 5v2h1v1h1V5zm10 0v3h1V7h1V5z",
    ],
    [
      "/mi-arcade/",
      "Mi Arcade",
      "M5 1h6v2h2v6h-2v2h3v2h2v2H0v-2h2v-2h3V9H3V3h2zM5 5v2h2V5zm4 0v2h2V5z",
    ],
  ]) {
    const a = document.createElement("a");
    a.href = url;
    if (url === current) a.setAttribute("aria-current", "page");
    a.innerHTML = `<svg aria-hidden="true" viewBox="0 0 16 16"><path fill="currentColor" fill-rule="evenodd" d="${path}"/></svg>${title}`;
    nav.append(a);
  }
  document.querySelector("header").append(nav);
  function refreshAvatar() {
    const id = ArcadeScores.read("rem-avatar");
    if (!avatarKeys.includes(id)) return;
    const image = new Image(24, 24);
    image.src = `/assets/neo/${id}.png`;
    image.alt = "";
    nav.lastElementChild.firstElementChild.replaceWith(image);
  }
  refreshAvatar();
  window.addEventListener("pageshow", refreshAvatar);
  window.addEventListener("profilechange", refreshAvatar);
})();
