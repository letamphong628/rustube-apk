window.PlayerControls = (function () {
  const videoEl = document.getElementById("video-player");
  const sbBar = document.getElementById("sb-bar");
  const qualitySelect = document.getElementById("player-quality-select");
  const speedSelect = document.getElementById("player-speed-select");

  let activeSegments = [];
  let skippedUuids = new Set();
  let lastTapLeft = 0;
  let lastTapRight = 0;

  function formatCompact(num) {
    if (num === null || num === undefined) return "--";
    const n = Number(num);
    if (Number.isNaN(n)) return String(num);
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
  }

  function setupMediaSession(watchData) {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: watchData.title,
      artist: watchData.channel.name,
      artwork: [
        { src: `https://i.ytimg.com/vi/${watchData.video_id}/hqdefault.jpg`, sizes: "480x360", type: "image/jpeg" },
      ],
    });
    navigator.mediaSession.setActionHandler("play", () => videoEl.play());
    navigator.mediaSession.setActionHandler("pause", () => videoEl.pause());
    navigator.mediaSession.setActionHandler("seekbackward", () => {
      videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
    });
    navigator.mediaSession.setActionHandler("seekforward", () => {
      videoEl.currentTime = Math.min(videoEl.duration || 0, videoEl.currentTime + 10);
    });
  }

  function renderSponsorBar() {
    sbBar.innerHTML = "";
    const duration = videoEl.duration;
    if (!duration || !Number.isFinite(duration) || activeSegments.length === 0) return;

    activeSegments.forEach((seg) => {
      const div = document.createElement("div");
      div.className = `sb-segment ${seg.category}`;
      const left = Math.max(0, (seg.start_time / duration) * 100);
      const width = Math.max(0.5, ((seg.end_time - seg.start_time) / duration) * 100);
      div.style.left = `${left}%`;
      div.style.width = `${width}%`;
      sbBar.appendChild(div);
    });
  }

  function loadWatchData(watchData, settings) {
    activeSegments = watchData.sponsor_segments || [];
    skippedUuids = new Set();

    document.getElementById("watch-title").textContent = watchData.title;
    const miniTitle = document.getElementById("mini-title");
    const miniChannel = document.getElementById("mini-channel");
    if (miniTitle) miniTitle.textContent = watchData.title;
    if (miniChannel) miniChannel.textContent = watchData.channel.name;
    document.getElementById("watch-stats").textContent =
      `${formatCompact(watchData.views)} lượt xem • ${watchData.published_date || "YouTube"}`;
    document.getElementById("watch-channel-name").textContent = watchData.channel.name;
    document.getElementById("watch-channel-subs").textContent = watchData.channel.subscriber_count || "";
    const avatar = document.getElementById("watch-channel-avatar");
    avatar.src = watchData.channel.avatar || "icons/youtube-logo.svg";

    document.getElementById("watch-likes").textContent = watchData.likes || "Like";
    document.getElementById("watch-dislikes").textContent =
      settings.ryd_enabled && watchData.dislikes !== null ? formatCompact(watchData.dislikes) : "Dislike";

    // Chọn danh sách stream (ưu tiên combined_streams có sẵn cả hình + tiếng)
    const streams = watchData.combined_streams.length > 0
      ? watchData.combined_streams
      : watchData.video_streams;

    if (qualitySelect) qualitySelect.innerHTML = "";
    streams.forEach((s, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = s.quality_label || `Stream ${idx + 1}`;
      opt.dataset.url = s.url;
      if (qualitySelect) qualitySelect.appendChild(opt);
    });

    // Khóa chất lượng mặc định theo cài đặt ReVanced
    let chosenIdx = 0;
    if (settings.default_quality && settings.default_quality !== "auto") {
      const match = streams.findIndex((s) =>
        (s.quality_label || "").includes(settings.default_quality)
      );
      if (match >= 0) chosenIdx = match;
    }

    const embedEl = document.getElementById("youtube-embed-player");
    const gestureL = document.getElementById("gesture-left");
    const gestureR = document.getElementById("gesture-right");

    const useEmbedFallback = () => {
      videoEl.pause();
      videoEl.removeAttribute("src");
      videoEl.classList.add("hidden");
      if (gestureL) gestureL.classList.add("hidden");
      if (gestureR) gestureR.classList.add("hidden");
      if (embedEl) {
        embedEl.src = watchData.embed_url || `https://www.youtube-nocookie.com/embed/${watchData.video_id}?autoplay=1&playsinline=1&rel=0&enablejsapi=1`;
        embedEl.classList.remove("hidden");
      }
    };

    if (streams[chosenIdx]) {
      if (embedEl) { embedEl.src = ""; embedEl.classList.add("hidden"); }
      videoEl.classList.remove("hidden");
      if (gestureL) gestureL.classList.remove("hidden");
      if (gestureR) gestureR.classList.remove("hidden");
      if (qualitySelect) qualitySelect.value = String(chosenIdx);
      videoEl.src = streams[chosenIdx].url;
      videoEl.onerror = useEmbedFallback;
    } else if (watchData.hls_url) {
      if (embedEl) { embedEl.src = ""; embedEl.classList.add("hidden"); }
      videoEl.classList.remove("hidden");
      videoEl.src = watchData.hls_url;
      videoEl.onerror = useEmbedFallback;
    } else {
      useEmbedFallback();
    }

    window.RustTubeAPI.addWatchHistory(
      watchData.video_id,
      watchData.title || "YouTube Video",
      watchData.channel.name || "YouTube",
      `https://i.ytimg.com/vi/${watchData.video_id}/hqdefault.jpg`
    ).catch(() => {});

    const defaultSpeed = settings.default_speed || 1.0;
    videoEl.playbackRate = defaultSpeed;
    if (speedSelect) speedSelect.value = String(defaultSpeed);

    setupMediaSession(watchData);
    notifyAndroidVideoState(true);
    videoEl.play().catch(() => {});
  }

  // Tự động tua SponsorBlock
  videoEl.addEventListener("timeupdate", () => {
    if (!activeSegments.length) return;
    const t = videoEl.currentTime;
    for (const seg of activeSegments) {
      if (!skippedUuids.has(seg.uuid) && t >= seg.start_time && t < seg.end_time - 0.5) {
        skippedUuids.add(seg.uuid);
        videoEl.currentTime = seg.end_time;
        window.RustTubeAPI.showToast(`SponsorBlock: Đã tua qua đoạn ${seg.category}`);
        break;
      }
    }
  });

  videoEl.addEventListener("loadedmetadata", renderSponsorBar);

  if (qualitySelect) qualitySelect.addEventListener("change", () => {
    const opt = qualitySelect.options[qualitySelect.selectedIndex];
    if (!opt || !opt.dataset.url) return;
    const current = videoEl.currentTime;
    const wasPlaying = !videoEl.paused;
    videoEl.src = opt.dataset.url;
    videoEl.currentTime = current;
    if (wasPlaying) videoEl.play().catch(() => {});
  });

  if (speedSelect) speedSelect.addEventListener("change", () => {
    videoEl.playbackRate = parseFloat(speedSelect.value) || 1.0;
  });

  // Cử chỉ chạm 2 lần trái/phải tua 10 giây
  function triggerSeek(delta, indId) {
    videoEl.currentTime = Math.max(0, Math.min(videoEl.duration || 0, videoEl.currentTime + delta));
    const ind = document.getElementById(indId);
    ind.classList.add("active");
    setTimeout(() => ind.classList.remove("active"), 450);
  }

  document.getElementById("gesture-left").addEventListener("click", () => {
    const now = Date.now();
    if (now - lastTapLeft < 320) triggerSeek(-10, "seek-left-ind");
    lastTapLeft = now;
  });

  document.getElementById("gesture-right").addEventListener("click", () => {
    const now = Date.now();
    if (now - lastTapRight < 320) triggerSeek(10, "seek-right-ind");
    lastTapRight = now;
  });

  const watchSheetEl = document.getElementById("watch-sheet");
  const btnMiniPlay = document.getElementById("btn-mini-play");

  // Bấm mũi tên quay lại -> thu nhỏ thành Mini-Player ở góc dưới bên trái
  document.getElementById("btn-close-watch").addEventListener("click", () => {
    watchSheetEl.classList.remove("sheet-enter");
    watchSheetEl.classList.add("minimized");
  });

  // Chạm vào thanh Mini-Player -> phóng to lại toàn màn hình
  document.getElementById("mini-expand-area").addEventListener("click", () => {
    watchSheetEl.classList.remove("minimized");
  });

  // Nút Phát / Tạm dừng trên Mini-Player
  btnMiniPlay.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!videoEl.classList.contains("hidden")) {
      if (videoEl.paused) {
        videoEl.play().catch(() => {});
        btnMiniPlay.textContent = "⏸";
      } else {
        videoEl.pause();
        btnMiniPlay.textContent = "▶";
      }
    } else {
      // Nếu đang phát bằng iframe embed, phóng to để điều khiển
      watchSheetEl.classList.remove("minimized");
    }
  });

  videoEl.addEventListener("play", () => { if (btnMiniPlay) btnMiniPlay.textContent = "⏸"; });
  videoEl.addEventListener("pause", () => { if (btnMiniPlay) btnMiniPlay.textContent = "▶"; });

  // Nút X trên Mini-Player -> dừng và tắt hẳn video
  document.getElementById("btn-mini-close").addEventListener("click", (e) => {
    e.stopPropagation();
    videoEl.pause();
    videoEl.removeAttribute("src");
    const embedEl = document.getElementById("youtube-embed-player");
    if (embedEl) embedEl.src = "";
    watchSheetEl.classList.remove("minimized");
    watchSheetEl.classList.add("hidden");
    notifyAndroidVideoState(false);
  });


  const btnPip = document.getElementById("btn-pip");
  if (btnPip) {
    btnPip.addEventListener("click", async () => {
      if (window.AndroidNative && window.AndroidNative.enterPip) {
        audioOnlyMode = false;
        window.AndroidNative.setAudioOnlyMode(false);
        window.AndroidNative.enterPip();
        return;
      }
      try {
        if (!videoEl.classList.contains("hidden") && document.pictureInPictureEnabled && videoEl.requestPictureInPicture) {
          if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
          } else {
            await videoEl.requestPictureInPicture();
          }
        } else {
          // Chuyển sang chế độ thu nhỏ nổi Mini-Player khi phát qua khung YouTube
          watchSheetEl.classList.remove("sheet-enter");
          watchSheetEl.classList.add("minimized");
          window.RustTubeAPI.showToast("Đã bật chế độ thu nhỏ (PiP)");
        }
      } catch (err) {
        watchSheetEl.classList.remove("sheet-enter");
        watchSheetEl.classList.add("minimized");
        window.RustTubeAPI.showToast("Đã thu nhỏ trình phát");
      }
    });
  }


  let audioOnlyMode = false;

  function notifyAndroidVideoState(active) {
    if (window.AndroidNative && window.AndroidNative.setVideoActive) {
      window.AndroidNative.setVideoActive(!!active);
    }
  }

  window.addEventListener("android-pip-change", (e) => {
    document.body.classList.toggle("in-pip-mode", !!e.detail);
    setTimeout(forceKeepPlaying, 150);
    setTimeout(forceKeepPlaying, 500);
  });

  // Giả vờ luôn ở trong app (chặn YouTube phát hiện chuyển tab / tắt màn hình)
  try {
    Object.defineProperty(document, "hidden", { get: () => false, configurable: true });
    Object.defineProperty(document, "visibilityState", { get: () => "visible", configurable: true });
    ["visibilitychange", "webkitvisibilitychange", "pagehide", "blur"].forEach((ev) => {
      window.addEventListener(ev, (e) => e.stopImmediatePropagation(), true);
      document.addEventListener(ev, (e) => e.stopImmediatePropagation(), true);
    });
  } catch (_) {}

  function forceKeepPlaying() {
    if (!videoEl.classList.contains("hidden")) {
      videoEl.play().catch(() => {});
    }
    const embedEl = document.getElementById("youtube-embed-player");
    if (embedEl && !embedEl.classList.contains("hidden") && embedEl.contentWindow) {
      try {
        embedEl.contentWindow.postMessage(
          JSON.stringify({ event: "command", func: "playVideo", args: [] }),
          "*"
        );
      } catch (_) {}
    }
  }

  window.addEventListener("android-bg-resume", () => {
    setTimeout(forceKeepPlaying, 120);
    setTimeout(forceKeepPlaying, 450);
  });


  const btnAudioBg = document.getElementById("btn-audio-bg");
  if (btnAudioBg) {
    btnAudioBg.addEventListener("click", () => {
      audioOnlyMode = !audioOnlyMode;
      if (window.AndroidNative && window.AndroidNative.setAudioOnlyMode) {
        window.AndroidNative.setAudioOnlyMode(audioOnlyMode);
      }
      if (audioOnlyMode) {
        btnAudioBg.style.background = "var(--accent-red)";
        btnAudioBg.style.color = "#ffffff";
        window.RustTubeAPI.showToast("🎧 Đã bật phát nền âm thanh (kéo thanh thông báo để điều khiển)");
      } else {
        btnAudioBg.style.background = "";
        btnAudioBg.style.color = "";
        window.RustTubeAPI.showToast("📺 Đã tắt chế độ Tai nghe — thoát app sẽ hiện cửa sổ PiP");
      }
    });
  }

  return { loadWatchData };
})();
