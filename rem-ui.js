(() => {
  const paths = {
    sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
    moon: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z",
    ArrowLeft: "M20 12H4m7-7-7 7 7 7",
    ArrowRight: "M4 12h16m-7-7 7 7-7 7",
    ArrowDown: "M12 4v16m-7-7 7 7 7-7",
    ArrowUp: "M12 20V4m-7 7 7-7 7 7",
    rotate: "M4 11a8 8 0 1 1 3 7M4 4v7h7",
    drop: "M12 3v13m-6-6 6 6 6-6M4 21h16",
    pause: "M8 5v14m8-14v14",
    play: "M6 4v16l13-8z",
    audio: "M3 9v6h4l5 4V5L7 9zM16 9q3 3 0 6m3-9q6 6 0 12",
    mute: "M3 9v6h4l5 4V5L7 9zM16 10l5 5m0-5-5 5",
    Shift: "M4 6l6 6-6 6m10-12 6 6-6 6",
    KeyZ: "M12 3Q5 12 5 15a7 7 0 0 0 14 0Q19 12 12 3Z",
    KeyX: "M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  };
  function icon(key) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("rem-symbol");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", paths[key]);
    svg.append(path);
    return svg;
  }
  for (const b of document.querySelectorAll(
    ".controls button,.mobile-controls button",
  )) {
    const key =
      b.dataset.key ||
      { left: "ArrowLeft", right: "ArrowRight", down: "ArrowDown" }[
        b.dataset.action
      ] ||
      b.dataset.action;
    if (paths[key]) {
      b.replaceChildren(
        icon(key),
        { KeyZ: "Tinta", KeyX: "Fuego", Shift: "Correr" }[key] || "",
      );
    }
    b.addEventListener("pointerdown", () => b.classList.add("rem-held"));
    window.addEventListener("blur", () => b.classList.remove("rem-held"));
    for (const type of [
      "pointerup",
      "pointercancel",
      "lostpointercapture",
      "pointerleave",
    ])
      b.addEventListener(type, () => b.classList.remove("rem-held"));
  }
  document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.querySelector("#theme-toggle");
    if (!toggle) return;
    function update() {
      toggle.replaceChildren(
        icon(
          document.documentElement.dataset.theme === "light" ? "moon" : "sun",
        ),
      );
    }
    update();
    toggle.addEventListener("click", update);
  });
  for (const b of document.querySelectorAll(".game-first-utility")) {
    function sync() {
      if (b.querySelector("svg")) return;
      const text = b.textContent;
      const muted = text === "Audio off";
      b.setAttribute(
        "aria-label",
        b.id === "mute" ? (muted ? "Activar audio" : "Silenciar") : text,
      );
      b.title = b.getAttribute("aria-label");
      b.append(
        icon(
          b.id === "mute"
            ? muted
              ? "mute"
              : "audio"
            : text === "Continuar"
              ? "play"
              : "pause",
        ),
      );
    }
    sync();
    new MutationObserver(sync).observe(b, { childList: true });
  }
})();
