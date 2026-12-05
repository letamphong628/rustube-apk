window.ThemeManager = (function () {
  const mediaDark = window.matchMedia("(prefers-color-scheme: dark)");

  function applyTheme(mode) {
    let resolved = mode || "system";
    if (resolved === "system") {
      resolved = mediaDark.matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", resolved);
  }

  function applyWallpaperVisual(dataUrl, blurPx, opacityPct) {
    const layer = document.getElementById("wallpaper-layer");
    document.documentElement.style.setProperty("--wallpaper-blur", `${blurPx}px`);
    document.documentElement.style.setProperty("--wallpaper-opacity", `${opacityPct / 100}`);

    if (dataUrl) {
      layer.style.backgroundImage = `url("${dataUrl}")`;
      document.body.classList.add("has-wallpaper");
    } else {
      layer.style.backgroundImage = "none";
      document.body.classList.remove("has-wallpaper");
    }
  }

  function applyLayoutFilters(settings) {
    const navShorts = document.getElementById("nav-shorts");
    const navCreate = document.getElementById("nav-create");
    const btnCast = document.getElementById("btn-cast");
    if (navShorts) navShorts.classList.toggle("hidden", !!settings.hide_shorts);
    if (navCreate) navCreate.classList.toggle("hidden", !!settings.hide_create_button);
    if (btnCast) btnCast.classList.toggle("hidden", !!settings.hide_cast_button);
  }

  mediaDark.addEventListener("change", () => {
    if (window.AppState && window.AppState.settings.theme === "system") {
      applyTheme("system");
    }
  });

  return {
    applyTheme,
    applyWallpaperVisual,
    applyLayoutFilters,
  };
})();
