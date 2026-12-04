# Hướng dẫn đặt tên & thay thế ảnh trong Portfolio

Tài liệu này hướng dẫn đúng thư mục, tên file và cách khai báo để thay thế các ảnh placeholder hiện có mà không làm hỏng build hoặc test.

---

## 1. Ảnh chụp màn hình Desktop (app *My Setup* trong Developer Mode)

- **Thư mục đặt ảnh:** `src/assets/setup/`
- **Tên file khuyên dùng:** `desktop.png` (hỗ trợ `.png`, `.jpg`, `.webp`)
  - Ví dụ: `src/assets/setup/desktop.png`
- **Khai báo trong:** `src/content/portfolio.json` dưới `profile.owner.setup`:

```yaml
setup:
  os: Arch Linux
  desktop: Hyprland (Waybar)
  terminal: Kitty
  shell: zsh
  editor: Neovim
  dotfilesRepo: https://github.com/ngtuananh1909/my-hyprland
  screenshot: ../assets/setup/desktop.png
  screenshotAlt:
    en: Arch Linux and Hyprland desktop screenshot
    vi: Ảnh chụp màn hình Arch Linux và Hyprland
```

---

## 2. Hình nền Developer Mode (`/desktop/`)

- **Thư mục đặt ảnh:** `public/wallpapers/`
- **File hiện tại:**
  - Light Mode: `public/wallpapers/arch-abstract-light.svg`
  - Dark Mode: `public/wallpapers/arch-abstract-dark.svg`
- **Cách thay ảnh nhanh nhất (không cần sửa CSS):**
  - Nếu là file `.svg`, ghi đè trực tiếp 2 file `arch-abstract-light.svg` và `arch-abstract-dark.svg`.
- **Nếu dùng ảnh `.jpg` / `.png` / `.webp`:**
  1. Chép ảnh vào `public/wallpapers/`, ví dụ:
     - `public/wallpapers/wallpaper-light.webp`
     - `public/wallpapers/wallpaper-dark.webp`
  2. Cập nhật selector `.desktop-wallpaper` trong `src/styles/global.css`:

```css
.desktop-wallpaper {
  background-color: var(--surface);
  background-image: url('/wallpapers/wallpaper-light.webp');
  background-size: cover;
  background-position: center;
}
.dark .desktop-wallpaper {
  background-image: url('/wallpapers/wallpaper-dark.webp');
}
```

> Lưu ý: Không sửa hoặc xóa file trong `public/assets/*` nếu ảnh cũ vẫn đang được tham chiếu.

---

## 3. Ảnh Avatar Anime (cửa sổ *Welcome* trong Developer Mode)

- **Thư mục đặt ảnh:** `src/assets/profile/`
- **Tên file khuyên dùng:** `anime-avatar.png` (hoặc `.webp`, `.jpg`, tỷ lệ vuông `1:1` như `480×480`)
- **Khai báo trong:** `src/content/portfolio.json` dưới `profile.owner`:

```yaml
animeAvatar: ../assets/profile/anime-avatar.png
animeAvatarAlt:
  en: Anime avatar of Billy
  vi: Ảnh đại diện anime của Billy
```

---

## 4. Ảnh bìa cho từng Dự án (*Project screenshot coming soon*)

- **Thư mục đặt ảnh:** `src/assets/projects/`
- **Tên file khuyên dùng:** Đặt theo **slug của dự án** (ví dụ `smart5.png`, `deadline-slayer.png`, `tool-check-tkb.png`, `finpilot.png`).
- **Kích thước khuyên dùng:** Tỷ lệ ngang ~`16:10` hoặc `4:3` (ví dụ `1200×800` hoặc `960×640`) để vừa khung `246×180px` ở trang chủ/danh sách và khung rộng ở trang Case Study.
- **Khai báo trong:** `src/content/portfolio.json` dưới `projects.<slug>` (ví dụ `projects.smart5`), dùng đường dẫn `../assets/projects/<slug>.png`:

```yaml
cover: ../../assets/projects/smart5.png
coverAlt:
  en: Smart5 AI-powered Five-Good Student evaluation interface
  vi: Giao diện hệ thống đánh giá Sinh viên 5 Tốt Smart5
```

---

## 5. Kiểm tra sau khi thêm ảnh

Chạy lệnh sau để Astro tối ưu ảnh và xác nhận mọi test vẫn qua:

```bash
ASTRO_TELEMETRY_DISABLED=1 npm run verify:quick
STATS_SOURCE=fixture ASTRO_TELEMETRY_DISABLED=1 npm run build
```
