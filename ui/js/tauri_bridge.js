window.RustTubeAPI = (function () {
  function invokeCmd(cmd, args = {}) {
    if (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) {
      return window.__TAURI__.core.invoke(cmd, args);
    }
    return Promise.reject(new Error("Tauri runtime không khả dụng"));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast-banner");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  return {
    getHomeFeed: (category) => invokeCmd("get_home_feed", { category }),
    searchYouTube: (query) => invokeCmd("search_youtube", { query }),
    getWatchVideo: (videoId) => invokeCmd("get_watch_video", { videoId }),
    getSettings: () => invokeCmd("get_revanced_settings"),
    updateSettings: (settings) => invokeCmd("update_revanced_settings", { settings }),
    saveWallpaperBase64: (base64Data, extension) =>
      invokeCmd("save_wallpaper_base64", { base64Data, extension }),
    getWallpaperDataUrl: () => invokeCmd("get_wallpaper_data_url"),
    clearWallpaper: () => invokeCmd("clear_wallpaper"),
    showToast,
  };
})();
