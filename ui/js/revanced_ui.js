window.AppState = {
  settings: {},
  wallpaperDataUrl: null,
};

window.ReVancedUI = (function () {
  const modal = document.getElementById("revanced-sheet");
  const fileInput = document.getElementById("wallpaper-file-input");

  function syncFormFromSettings(s) {
    document.getElementById("set-theme").value = s.theme || "system";
    document.getElementById("set-blur").value = s.wallpaper_blur ?? 8;
    document.getElementById("val-blur").textContent = `${s.wallpaper_blur ?? 8}px`;
    document.getElementById("set-opacity").value = s.wallpaper_opacity ?? 45;
    document.getElementById("val-opacity").textContent = `${s.wallpaper_opacity ?? 45}%`;

    document.getElementById("set-block-video-ads").checked = !!s.block_video_ads;
    document.getElementById("set-block-feed-ads").checked = !!s.block_feed_ads;
    document.getElementById("set-block-premium").checked = !!s.block_premium_popups;

    document.getElementById("set-sb-enabled").checked = !!s.sponsorblock_enabled;
    document.getElementById("set-sb-sponsor").checked = !!s.sb_skip_sponsor;
    document.getElementById("set-sb-intro").checked = !!s.sb_skip_intro;
    document.getElementById("set-sb-selfpromo").checked = !!s.sb_skip_selfpromo;
    document.getElementById("set-ryd-enabled").checked = !!s.ryd_enabled;

    document.getElementById("set-bg-play").checked = !!s.background_play;
    document.getElementById("set-default-quality").value = s.default_quality || "auto";
    document.getElementById("set-default-speed").value = String(s.default_speed || 1);

    document.getElementById("set-hide-shorts").checked = !!s.hide_shorts;
    document.getElementById("set-hide-create").checked = !!s.hide_create_button;
    document.getElementById("set-hide-cast").checked = !!s.hide_cast_button;
    document.getElementById("set-hide-mixes").checked = !!s.hide_mixes;
  }

  function collectSettingsFromForm() {
    return {
      ...window.AppState.settings,
      theme: document.getElementById("set-theme").value,
      wallpaper_blur: parseInt(document.getElementById("set-blur").value, 10),
      wallpaper_opacity: parseInt(document.getElementById("set-opacity").value, 10),
      block_video_ads: document.getElementById("set-block-video-ads").checked,
      block_feed_ads: document.getElementById("set-block-feed-ads").checked,
      block_premium_popups: document.getElementById("set-block-premium").checked,
      sponsorblock_enabled: document.getElementById("set-sb-enabled").checked,
      sb_skip_sponsor: document.getElementById("set-sb-sponsor").checked,
      sb_skip_intro: document.getElementById("set-sb-intro").checked,
      sb_skip_outro: document.getElementById("set-sb-intro").checked,
      sb_skip_selfpromo: document.getElementById("set-sb-selfpromo").checked,
      ryd_enabled: document.getElementById("set-ryd-enabled").checked,
      background_play: document.getElementById("set-bg-play").checked,
      default_quality: document.getElementById("set-default-quality").value,
      default_speed: parseFloat(document.getElementById("set-default-speed").value),
      hide_shorts: document.getElementById("set-hide-shorts").checked,
      hide_create_button: document.getElementById("set-hide-create").checked,
      hide_cast_button: document.getElementById("set-hide-cast").checked,
      hide_mixes: document.getElementById("set-hide-mixes").checked,
    };
  }

  async function saveCurrentSettings() {
    const next = collectSettingsFromForm();
    window.AppState.settings = next;
    window.ThemeManager.applyTheme(next.theme);
    window.ThemeManager.applyWallpaperVisual(
      window.AppState.wallpaperDataUrl,
      next.wallpaper_blur,
      next.wallpaper_opacity
    );
    window.ThemeManager.applyLayoutFilters(next);

    try {
      await window.RustTubeAPI.updateSettings(next);
    } catch (err) {
      window.RustTubeAPI.showToast(`Lỗi lưu cài đặt: ${err}`);
    }
  }

  function openModal() {
    modal.classList.remove("hidden");
    modal.classList.add("sheet-enter");
  }

  document.getElementById("btn-open-revanced").addEventListener("click", openModal);
  document.getElementById("btn-close-revanced").addEventListener("click", () => {
    modal.classList.add("hidden");
  });

  // Lắng nghe thay đổi trên toàn bộ input/select trong modal
  modal.addEventListener("change", (e) => {
    if (e.target.id === "wallpaper-file-input") return;
    saveCurrentSettings();
  });

  document.getElementById("set-blur").addEventListener("input", (e) => {
    document.getElementById("val-blur").textContent = `${e.target.value}px`;
    window.ThemeManager.applyWallpaperVisual(
      window.AppState.wallpaperDataUrl,
      parseInt(e.target.value, 10),
      parseInt(document.getElementById("set-opacity").value, 10)
    );
  });

  document.getElementById("set-opacity").addEventListener("input", (e) => {
    document.getElementById("val-opacity").textContent = `${e.target.value}%`;
    window.ThemeManager.applyWallpaperVisual(
      window.AppState.wallpaperDataUrl,
      parseInt(document.getElementById("set-blur").value, 10),
      parseInt(e.target.value, 10)
    );
  });

  // Chọn ảnh nền từ bộ nhớ điện thoại
  document.getElementById("btn-pick-wallpaper").addEventListener("click", () => {
    fileInput.click();
  });

  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = await window.RustTubeAPI.saveWallpaperBase64(reader.result, ext);
        window.AppState.wallpaperDataUrl = dataUrl;
        window.ThemeManager.applyWallpaperVisual(
          dataUrl,
          window.AppState.settings.wallpaper_blur ?? 8,
          window.AppState.settings.wallpaper_opacity ?? 45
        );
        window.RustTubeAPI.showToast("Đã cập nhật ảnh nền tùy chỉnh");
      } catch (err) {
        window.RustTubeAPI.showToast(`Lỗi lưu ảnh nền: ${err}`);
      }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("btn-clear-wallpaper").addEventListener("click", async () => {
    try {
      await window.RustTubeAPI.clearWallpaper();
      window.AppState.wallpaperDataUrl = null;
      window.AppState.settings.wallpaper_path = null;
      window.ThemeManager.applyWallpaperVisual(null, 0, 0);
      window.RustTubeAPI.showToast("Đã khôi phục nền đơn sắc");
    } catch (err) {
      window.RustTubeAPI.showToast(`Lỗi xóa ảnh nền: ${err}`);
    }
  });

  // Khởi chạy ứng dụng
  async function initApp() {
    try {
      const [settings, wallpaper] = await Promise.all([
        window.RustTubeAPI.getSettings(),
        window.RustTubeAPI.getWallpaperDataUrl(),
      ]);
      window.AppState.settings = settings;
      window.AppState.wallpaperDataUrl = wallpaper;
      syncFormFromSettings(settings);
      window.ThemeManager.applyTheme(settings.theme);
      window.ThemeManager.applyWallpaperVisual(
        wallpaper,
        settings.wallpaper_blur ?? 8,
        settings.wallpaper_opacity ?? 45
      );
      window.ThemeManager.applyLayoutFilters(settings);
    } catch (_) {
      window.ThemeManager.applyTheme("system");
    }
    window.FeedUI.loadHome("Tất cả");
  }

  document.addEventListener("DOMContentLoaded", initApp);

  return { openModal };
})();
