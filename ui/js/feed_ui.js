window.FeedUI = (function () {
  const feedEl = document.getElementById("feed-container");
  const searchOverlay = document.getElementById("search-overlay");
  const searchInput = document.getElementById("search-input");
  const searchResultsEl = document.getElementById("search-results");
  const watchSheet = document.getElementById("watch-sheet");
  const relatedEl = document.getElementById("related-videos");

  function renderSkeletons(container, count = 4) {
    container.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const card = document.createElement("div");
      card.className = "skeleton-card";
      card.innerHTML = `
        <div class="skeleton-thumb"></div>
        <div class="skeleton-meta">
          <div class="skeleton-avatar"></div>
          <div class="skeleton-lines">
            <div class="skeleton-line"></div>
            <div class="skeleton-line short"></div>
          </div>
        </div>
      `;
      container.appendChild(card);
    }
  }

  function createVideoCard(video) {
    const card = document.createElement("article");
    card.className = "video-card";
    const meta = [video.channel_name, video.views, video.published_time].filter(Boolean).join(" • ");
    card.innerHTML = `
      <div class="thumb-wrap">
        <img class="thumb-img" src="${video.thumbnail}" alt="" loading="lazy" />
        ${video.duration ? `<span class="duration-badge ${video.is_live ? "live" : ""}">${video.duration}</span>` : ""}
      </div>
      <div class="video-meta-row">
        <img class="channel-avatar" src="${video.channel_avatar || "icons/youtube-logo.svg"}" alt="" loading="lazy" />
        <div class="video-text">
          <h3 class="video-title"></h3>
          <div class="video-sub"></div>
        </div>
      </div>
    `;
    card.querySelector(".video-title").textContent = video.title;
    card.querySelector(".video-sub").textContent = meta;
    card.addEventListener("click", () => openVideo(video.id));
    return card;
  }

  function renderVideos(container, videos) {
    container.innerHTML = "";
    if (!videos || videos.length === 0) {
      container.innerHTML = `<div style="padding:32px;text-align:center;color:var(--text-secondary)">Không có video nào. Kiểm tra kết nối mạng và thử lại.</div>`;
      return;
    }
    videos.forEach((v) => container.appendChild(createVideoCard(v)));
  }

  async function loadHome(category = "Tất cả") {
    renderSkeletons(feedEl, 5);
    try {
      const videos = await window.RustTubeAPI.getHomeFeed(category);
      renderVideos(feedEl, videos);
    } catch (err) {
      feedEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--accent-red)">Lỗi tải trang chủ: ${err}</div>`;
    }
  }

  async function runSearch(query) {
    if (!query.trim()) return;
    renderSkeletons(searchResultsEl, 4);
    try {
      const videos = await window.RustTubeAPI.searchYouTube(query);
      renderVideos(searchResultsEl, videos);
    } catch (err) {
      searchResultsEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--accent-red)">Lỗi tìm kiếm: ${err}</div>`;
    }
  }

  async function openVideo(videoId) {
    searchOverlay.classList.add("hidden");
    watchSheet.classList.remove("hidden");
    watchSheet.classList.add("sheet-enter");
    relatedEl.innerHTML = "";
    renderSkeletons(relatedEl, 3);
    try {
      const data = await window.RustTubeAPI.getWatchVideo(videoId);
      window.PlayerControls.loadWatchData(data, window.AppState.settings);
      renderVideos(relatedEl, data.related_videos);
    } catch (err) {
      window.RustTubeAPI.showToast(`Không phát được video: ${err}`);
    }
  }

  // Chips lọc chủ đề
  document.getElementById("chips-bar").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    loadHome(btn.dataset.category);
  });

  // Search Overlay
  document.getElementById("btn-open-search").addEventListener("click", () => {
    searchOverlay.classList.remove("hidden");
    searchInput.focus();
  });

  document.getElementById("btn-close-search").addEventListener("click", () => {
    searchOverlay.classList.add("hidden");
  });

  document.getElementById("btn-submit-search").addEventListener("click", () => {
    runSearch(searchInput.value);
  });

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") runSearch(searchInput.value);
  });

  // Bottom Navigation
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("click", () => {
      const tab = item.dataset.tab;
      if (tab === "you") {
        document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
        item.classList.add("active");
        window.YouUI.show();
        return;
      }
      if (window.YouUI) window.YouUI.hide();
      document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
      item.classList.add("active");
      const chipsBar = document.getElementById("chips-bar");
      if (tab === "home") {
        chipsBar.classList.remove("hidden");
        feedEl.classList.remove("shorts-feed");
        loadHome("Tất cả");
      } else if (tab === "shorts") {
        chipsBar.classList.add("hidden");
        feedEl.classList.add("shorts-feed");
        loadShorts();
      }
      else if (tab === "subscriptions") loadHome("Trending Vietnam");
    });
  });

  document.getElementById("btn-home-logo").addEventListener("click", () => loadHome("Tất cả"));


  async function loadShorts() {
    renderSkeletons(feedEl, 2);
    try {
      const videos = await window.RustTubeAPI.searchYouTube("#shorts");
      feedEl.innerHTML = "";
      videos.forEach((v) => {
        const card = document.createElement("div");
        card.className = "short-card";
        card.innerHTML = `
          <img src="${v.thumbnail}" alt="" />
          <div class="short-overlay">
            <div class="short-title"></div>
            <div class="short-channel"></div>
          </div>
        `;
        card.querySelector(".short-title").textContent = v.title;
        card.querySelector(".short-channel").textContent = `${v.channel_name} • ${v.views}`;
        card.addEventListener("click", () => openVideo(v.id));
        feedEl.appendChild(card);
      });
    } catch (err) {
      feedEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--accent-red)">Lỗi tải Shorts: ${err}</div>`;
    }
  }

  return { loadHome, openVideo };
})();
