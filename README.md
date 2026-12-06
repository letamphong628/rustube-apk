# 🎬 RustTube ReVanced (Android APK)

**RustTube ReVanced** là ứng dụng xem YouTube độc lập dành cho Android (`.apk`), được xây dựng trên kiến trúc **Tauri v2 for Android** với lõi xử lý viết bằng **Rust** kết hợp cầu nối **Kotlin Native**. Ứng dụng mang lại giao diện YouTube Android mượt mà, chặn quảng cáo tận gốc và tích hợp sẵn bộ tính năng YouTube ReVanced + Tùy biến ảnh nền kính mờ (Glassmorphism).

---

## ✨ Tính năng nổi bật

### 🛡️ Bộ lọc YouTube ReVanced tích hợp sẵn
* **Chặn quảng cáo ở tầng Rust (Rust AdBlock):** Loại bỏ triệt để quảng cáo video (Pre-roll, Mid-roll, Post-roll), thẻ quảng cáo ở Trang chủ/Tìm kiếm và các popup mời mua YouTube Premium trước khi dữ liệu chạm tới giao diện.
* **SponsorBlock:** Tự động tua qua các đoạn tài trợ (*Sponsor, Intro, Outro, Self-Promotion*), hiển thị vạch màu trên thanh tiến trình kèm thông báo nhỏ.
* **Return YouTube Dislike (RYD):** Hiển thị lại số lượt không thích (Dislike) thật ngay cạnh nút Thích.
* **Tùy chỉnh bố cục (Layout Filters):** Bật/tắt ẩn tab Shorts, nút Tạo (`+`), nút Cast và các danh sách phát Mix tự động.

### 🎧 Phát nền, PiP & Trình phát chuẩn YouTube
* **Picture-in-Picture (PiP) gốc Android:** Tự động thu nhỏ video thành cửa sổ nổi 16:9 vừa khít màn hình khi bạn thoát ra ngoài ứng dụng.
* **Chế độ Tai nghe (Background Play):** Chuyển sang phát âm thanh nền khi tắt màn hình hoặc thu nhỏ app (kết hợp `WakeLock`, giả lập `Page Visibility` chống YouTube tự dừng và điều khiển qua thanh thông báo Android).
* **Floating Mini-Player:** Bấm mũi tên quay lại khi đang xem video sẽ thu nhỏ trình phát xuống góc dưới bên trái để vừa xem vừa lướt Trang chủ/Tìm kiếm.
* **YouTube Shorts dọc:** Trình phát Shorts vuốt dọc tự động chạy kèm thanh công cụ bên phải (*Thích, Không thích, Bình luận, Chia sẻ*).
* **Cử chỉ chạm:** Chạm 2 lần trái/phải để tua lùi/tới 10 giây.

### 🎨 Giao diện 1:1 & Ảnh nền tùy chỉnh (Glassmorphism)
* **Đa chủ đề:** Tự động đồng bộ theo hệ thống Android (`System`), hoặc chọn thủ công `Light`, `Dark`, `AMOLED Black (#000000)`.
* **Custom Wallpaper:** Chọn bất kỳ ảnh nào từ thư viện điện thoại làm nền ứng dụng với hiệu ứng kính mờ (`backdrop-filter`) cùng 2 thanh trượt chỉnh **Độ mờ (Blur 0–20px)** và **Độ tối lớp phủ (Opacity 0–85%)**.
* **Mục "Bạn" (You):** Quản lý tài khoản, tự động lưu **Lịch sử xem**, tạo/quản lý **Danh sách phát** và mở nhanh **Cài đặt ReVanced** ở góc trên bên phải.

---

## 📱 Thông tin kỹ thuật & Hỗ trợ thiết bị

| Thông số | Chi tiết |
| :--- | :--- |
| **Tên ứng dụng** | RustTube ReVanced |
| **Package ID** | `com.rustube.revanced` |
| **Công nghệ lõi** | Rust (Tauri v2 Mobile) + Kotlin Native + Vanilla HTML/CSS/JS |
| **Phiên bản Android** | Android 7.0 (API 24) trở lên |
| **Kiến trúc CPU** | Universal APK (`arm64-v8a`, `armeabi-v7a`, `x86_64`) |

---

## 📂 Cấu trúc dự án

```text
rustube-apk/
├── .github/workflows/
│   └── build-apk.yml          # GitHub Actions tự động build & ký Universal APK
├── src-tauri/
│   ├── Cargo.toml             # Khai báo Rust crates (tauri v2, reqwest, tokio...)
│   ├── tauri.conf.json        # Cấu hình Android, Asset Protocol & Icon
│   ├── capabilities/          # Phân quyền Tauri v2 (Dialog, FS)
│   └── src/
│       ├── lib.rs             # Entry point Tauri Mobile & đăng ký Commands
│       ├── api/               # InnerTube API, Rust AdBlock, SponsorBlock, RYD
│       ├── commands/          # Cầu nối Feed, Settings, Wallpaper, Account/History
│       ├── config/            # Lưu/đọc cấu hình ReVanced vào bộ nhớ nội bộ
│       └── models/            # Struct Video, Stream, SponsorSegment, Playlist...
└── ui/
    ├── index.html             # Khung giao diện chính
    ├── css/                   # 8 file CSS tách riêng (Theme, Glassmorphism, Player...)
    ├── icons/                 # Bộ icon SVG chuẩn YouTube
    └── js/                    # 6 file JS tách riêng (Bridge, Theme, Player, Feed, You, ReVanced)
