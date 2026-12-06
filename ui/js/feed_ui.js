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
    watchSheet.classList.remove("minimized");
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


  let shortsObserver = null;

  function buildShortUrl(vidId) {
    return `https://www.youtube.com/embed/${vidId}?autoplay=1&playsinline=1&loop=1&playlist=${vidId}&rel=0&modestbranding=1`;
  }

  async function loadShorts() {
    if (shortsObserver) shortsObserver.disconnect();
    renderSkeletons(feedEl, 2);
    try {
      const videos = await window.RustTubeAPI.searchYouTube("#shorts");
      feedEl.innerHTML = "";
      if (!videos || videos.length === 0) {
        feedEl.innerHTML = `<div style="padding:32px;text-align:center;color:#fff">Không tải được Shorts. Thử lại sau.</div>`;
        return;
      }

      shortsObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const iframe = entry.target.querySelector(".short-iframe");
            const vidId = entry.target.dataset.videoId;
            if (!iframe || !vidId) return;
            if (entry.isIntersecting) {
              const targetUrl = buildShortUrl(vidId);
              if (iframe.src !== targetUrl) iframe.src = targetUrl;
            } else {
              if (iframe.src) iframe.src = "";
            }
          });
        },
        { root: feedEl, threshold: 0.55 }
      );

      videos.forEach((v, idx) => {
        const card = document.createElement("div");
        card.className = "short-card";
        card.dataset.videoId = v.id;
        card.innerHTML = `
          <img class="short-thumb-bg" src="${v.thumbnail}" alt="" />
          <iframe class="short-iframe" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
          <div class="short-actions">
            <button class="short-action-btn" data-act="like">
              <div class="short-action-circle"><img src="icons/like.svg" alt="Like" /></div>
              <span>Thích</span>
            </button>
            <button class="short-action-btn" data-act="dislike">
              <div class="short-action-circle"><img src="icons/dislike.svg" alt="Dislike" /></div>
              <span>Không thích</span>
            </button>
            <button class="short-action-btn" data-act="comment">
              <div class="short-action-circle"><span style="font-size:18px">💬</span></div>
              <span>Bình luận</span>
            </button>
            <button class="short-action-btn" data-act="share">
              <div class="short-action-circle"><img src="icons/share.svg" alt="Share" /></div>
              <span>Chia sẻ</span>
            </button>
          </div>
          <div class="short-overlay">
            <div class="short-title"></div>
            <div class="short-channel"></div>
          </div>
        `;
        card.querySelector(".short-title").textContent = v.title;
        card.querySelector(".short-channel").textContent = `${v.channel_name} • ${v.views}`;

        // Tự động nạp & phát ngay video Short đầu tiên
        if (idx === 0) {
          card.querySelector(".short-iframe").src = buildShortUrl(v.id);
        }

        card.querySelectorAll(".short-action-btn").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const act = btn.dataset.act;
            if (act === "like") window.RustTubeAPI.showToast("Đã thích video Short");
            else if (act === "dislike") window.RustTubeAPI.showToast("Đã gửi Không thích");
            else if (act === "comment") window.RustTubeAPI.showToast("Đang mở bình luận...");
            else if (act === "share") {
              const link = `https://youtube.com/shorts/${v.id}`;
              if (navigator.clipboard) navigator.clipboard.writeText(link).catch(() => {});
              window.RustTubeAPI.showToast("Đã sao chép liên kết Short");
            }
          });
        });

        feedEl.appendChild(card);
        shortsObserver.observe(card);
      });
    } catch (err) {
      feedEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--accent-red)">Lỗi tải Shorts: ${err}</div>`;
    }
  }

  return { loadHome, openVideo };
})();
