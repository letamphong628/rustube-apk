window.YouUI = (function () {
  const youView = document.getElementById("you-view");
  const profileCard = document.getElementById("you-profile-card");
  const historyList = document.getElementById("you-history-list");
  const playlistsList = document.getElementById("you-playlists-list");

  async function renderYouTab() {
    try {
      const [profile, history, playlists] = await Promise.all([
        window.RustTubeAPI.getAccountProfile(),
        window.RustTubeAPI.getWatchHistory(),
        window.RustTubeAPI.getPlaylists(),
      ]);

      if (profile && profile.signed_in) {
        const initial = (profile.name || "U").charAt(0).toUpperCase();
        profileCard.innerHTML = `
          <div class="you-avatar">${initial}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:16px;font-weight:700">${profile.name}</div>
            <div style="font-size:12px;color:var(--text-secondary)">${profile.handle || profile.email}</div>
          </div>
          <button class="pill-btn" id="btn-logout-acc">Đăng xuất</button>
        `;
        document.getElementById("btn-logout-acc").addEventListener("click", async () => {
          await window.RustTubeAPI.logoutAccount();
          window.RustTubeAPI.showToast("Đã đăng xuất tài khoản");
          renderYouTab();
        });
      } else {
        profileCard.innerHTML = `
          <div class="you-avatar">G</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:15px;font-weight:600">Chưa đăng nhập</div>
            <div style="font-size:12px;color:var(--text-secondary)">Đăng nhập để quản lý kênh &amp; lịch sử</div>
          </div>
          <button class="subscribe-btn" id="btn-login-acc">Đăng nhập</button>
        `;
        document.getElementById("btn-login-acc").addEventListener("click", async () => {
          const name = prompt("Nhập tên kênh / tài khoản Google của bạn:");
          if (!name || !name.trim()) return;
          const handle = prompt("Nhập @handle hoặc email Gmail:") || "@user";
          await window.RustTubeAPI.saveAccountProfile({
            signed_in: true,
            name: name.trim(),
            handle: handle.trim(),
            email: handle.trim(),
            avatar: "",
          });
          window.RustTubeAPI.showToast("Đăng nhập thành công!");
          renderYouTab();
        });
      }

      historyList.innerHTML = "";
      if (!history || history.length === 0) {
        historyList.innerHTML = `<div style="font-size:13px;color:var(--text-secondary)">Chưa có video nào trong lịch sử xem.</div>`;
      } else {
        history.forEach((h) => {
          const item = document.createElement("div");
          item.className = "history-card";
          item.innerHTML = `
            <img src="${h.thumbnail}" alt="" />
            <div class="history-card-title"></div>
          `;
          item.querySelector(".history-card-title").textContent = h.title;
          item.addEventListener("click", () => window.FeedUI.openVideo(h.id));
          historyList.appendChild(item);
        });
      }

      playlistsList.innerHTML = "";
      (playlists || []).forEach((pl) => {
        const row = document.createElement("div");
        row.className = "playlist-row";
        row.innerHTML = `
          <div>
            <div style="font-size:14px;font-weight:600">${pl.name}</div>
            <div style="font-size:12px;color:var(--text-secondary)">${(pl.videos || []).length} video</div>
          </div>
        `;
        playlistsList.appendChild(row);
      });
    } catch (err) {
      window.RustTubeAPI.showToast(`Lỗi tải mục Bạn: ${err}`);
    }
  }

  document.getElementById("btn-you-settings").addEventListener("click", () => {
    window.ReVancedUI.openModal();
  });

  document.getElementById("btn-new-playlist").addEventListener("click", async () => {
    const name = prompt("Nhập tên danh sách phát mới:");
    if (!name || !name.trim()) return;
    await window.RustTubeAPI.createPlaylist(name.trim());
    window.RustTubeAPI.showToast("Đã tạo danh sách phát mới");
    renderYouTab();
  });

  return {
    show: () => {
      document.getElementById("feed-container").classList.add("hidden");
      document.getElementById("chips-bar").classList.add("hidden");
      youView.classList.remove("hidden");
      renderYouTab();
    },
    hide: () => {
      youView.classList.add("hidden");
      document.getElementById("feed-container").classList.remove("hidden");
    },
  };
})();
