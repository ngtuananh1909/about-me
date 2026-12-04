# Content TODO

Everything the site shows is read from a single JSON file, so you can fill these in without touching any component:

- **All text, links, projects, experience, achievements, skills, and hobbies:** `src/content/portfolio.json` (`en` and `vi` sit side by side).
- **Images:** see [docs/image-guide.md](docs/image-guide.md) for exact folders, file names, and `portfolio.json` paths (`../assets/...` or `public/wallpapers/...`). Astro optimizes `src/assets/` images at build time.
- **Check your edit:** run `npm test` (validates every entry against Zod schemas) and `npm run build`. A mistake fails with the field and reason.
- **Status words:** VERIFIED = confirmed from a reliable source. EXISTING = carried over from the old site or design draft. PLACEHOLDER = missing on purpose. UNAVAILABLE = cannot be shown.

Items are grouped by what you need to provide. `[x]` marks items already settled.

## Contact and profile

- [x] **Codeforces handle** (CONFIRMED NONE). Owner confirmed no Codeforces account exists. The Codeforces card stays as `"Codeforces profile not linked yet"` with the link to LeetCode.
- [ ] **Resume PDF** (COMING SOON). The Resume button stays hidden until a file exists.
  - Expected asset: `public/assets/resume/nguyen-tuan-anh-cv.pdf`.
  - Edit: `src/content/portfolio.json` -> `profile.main.links.resume`: `"/assets/resume/nguyen-tuan-anh-cv.pdf"`.
- [x] **LinkedIn** (VERIFIED). Added `https://www.linkedin.com/in/billytuanh/` under `profile.main.links.linkedin` in `src/content/portfolio.json`.
- [x] **Hero introduction** (VERIFIED). Updated to `"Becoming yourself who you want."` (`vi`: `"Trở thành phiên bản mà bạn mong muốn."`) in `src/content/portfolio.json` -> `profile.main.intro`.
- [ ] **Current learning / focus** (COMING SOON). `profile.main.currentFocus` stays optional/hidden while the **Current Focus** card shows the most recently updated projects with their timelines (`Smart5`, `Tool-Check-TKB`).
  - Edit when ready: `src/content/portfolio.json` -> `profile.main.currentFocus`: `{ "en": "...", "vi": "..." }`.
- [x] **Site URL** (VERIFIED). Confirmed `https://ngtuananh.vercel.app` in `astro.config.mjs` and `public/robots.txt`.
- [x] **Phone number** (OMITTED ON PURPOSE). The public site intentionally never displays a phone number (`integrity.test.ts` enforces this).

## Projects

- [x] **Smart5 (`NCKH-Ethostech`)** (VERIFIED). Published as featured #1 (`11/2026 – 05/2027 · Team (3)`), linking to `https://github.com/NCKH-Ethostech` and documenting all 7 private sub-repositories (`smart5-frontend`, `smart5-backend`, `smart5-ai`, `smart5-gateway`, `smart5-kb`, `smart5-docs`, `Smart5-Skill`).
- [x] **Featured Top 3 & Timelines** (VERIFIED). Homepage Featured Projects lists `Smart5` (`11/2026 – 05/2027 · Team (3)`), `Deadline Slayer` (`02/2026 – 04/2026 · Team (2)`), and `Tool-Check-TKB` (`07/2025 – Present`).
- [ ] **Personal contribution for remaining projects** (PLACEHOLDER). `Smart5` has `contribution`; other projects only have `approach` from their READMEs.
  - Edit: add `contribution: { "en": "...", "vi": "..." }` under `projects.<slug>` in `src/content/portfolio.json`.
- [ ] **Project screenshots** (PARTIAL). `finpilot`, `deadline-slayer`, and `billy-portfolio` have live screenshots (`src/assets/projects/*.png`). The remaining 5 (`smart5`, `tool-check-tkb`, `scrum`, `form-filled`, `my-hyprland`) stay as `"Project screenshot coming soon"` until you add images.
  - Expected assets: `src/assets/projects/<slug>.png` (see [docs/image-guide.md](docs/image-guide.md)).
  - Edit: add `cover: "../assets/projects/<slug>.png"` and `coverAlt: { "en": "...", "vi": "..." }` under `projects.<slug>`.
- [x] **Scrum demo link** (INTENTIONALLY OMITTED). `https://scrum-kappa-eight.vercel.app` returned HTTP 404; owner confirmed not to worry about it, so only the GitHub repository link is shown.
- [ ] **Deadline Slayer status** (COMING SOON). Kept without `status: "live"` per owner (`"để là coming soon đi vì nó khá lâu rồi"`).
  - Edit when ready: `src/content/portfolio.json` -> `projects.deadline-slayer.status`: `"live"`.
- [x] **FinPilot demo** (VERIFIED). Added `https://finpilot-five-theta.vercel.app/` under `projects.finpilot.links.demo` in `src/content/portfolio.json` (`results` remains optional if you want to add contest outcomes later).
- [x] **Vibecode ZooTeam, my-waybar, Late-Meet-Billy** (RESOLVED). `Vibecode ZooTeam` and `my-waybar` returned 404 (Waybar is represented by **My-Hyprland**); `Late-Meet-Billy` is an unmodified fork, so it stays unlisted.

## Experience, achievements, hobbies

- [x] **Engineering Experience timeline** (VERIFIED). Updated to `Smart5` (`11/2026 – 05/2027`), `SWT-TB` (`05/2026 – 09/2026`), and `SWT-CMN` (`09/2026 – 03/2027`); `SWT-LPI` removed.
- [ ] **Gold medal photo: contest name and year** (EXISTING). The photo shows medals but no contest name. Your profile README says `"software development competition"`.
  - Edit: `src/content/portfolio.json` -> `achievements.software-competition-gold` (`title`, `caption`, `year`, then set `verification: "verified"`).
- [ ] **TRAE SOLO hackathon: placing and year** (EXISTING). `"Second place"` comes from your profile README, not from the photo.
  - Edit: `src/content/portfolio.json` -> `achievements.trae-solo-hackathon`.
- [ ] **Old "National" wording** (OUTDATED). Certificates show Ho Chi Minh City events, so captions reflect that. Confirm if any wording needs adjustment.
- [ ] **Wuthering Waves** (PLACEHOLDER). Listed with no image or description yet.
  - Expected asset: `src/assets/hobbies/wuthering-waves.jpg`.
  - Edit: `src/content/portfolio.json` -> `hobbies.wuthering-waves`.
- [ ] **Anime list and avatar** (PLACEHOLDER). The Welcome window and mobile launcher show `"Anime avatar placeholder"`.
  - Expected asset: `src/assets/profile/anime-avatar.png` (see [docs/image-guide.md](docs/image-guide.md)).
  - Edit: add `animeAvatar` under `profile.main` in `src/content/portfolio.json`.

## Setup (Developer Mode)

- [ ] **Hardware specs** (OUTDATED). Shows only verified setup (`Arch Linux`, `Hyprland`, `Kitty`, `zsh / fish`, `VS Code`). Add CPU, RAM, and GPU under `profile.main.setup.hardware` in `src/content/portfolio.json` only if you want them shown.
- [ ] **Desktop screenshot & Wallpaper** (PLACEHOLDER). My Setup shows a labelled placeholder, and `/desktop/` uses `public/wallpapers/arch-abstract-*.svg`.
  - See [docs/image-guide.md](docs/image-guide.md) for exact file paths and naming.

## Privacy review

- [ ] **Game screenshots show account details.** `genshin-impact.jpg` shows a player UID and name; `lien-quan-mobile.jpg` shows a player name and an account ID. Crop or replace them if you would rather not publish these.
- [ ] **Certificates show personal data.** The Tin Học Trẻ result shows a candidate ID and school; the Olympic poster shows your class. Crop them if you prefer.
- [ ] **Footer links and name spelling.** Remove any social link you no longer want public in `src/content/portfolio.json` -> `profile.main.links`. Headings use `"Nguyen Tuan Anh"` and certificate alt text uses `"Nguyễn Tuấn Anh"`.

## Language

- [ ] **Vietnamese review.** Review `vi` values in `src/content/portfolio.json` and `src/i18n/vi.ts`.
- [ ] **Vietnamese wording to decide.** Header uses `"Chế độ Dev"` while elsewhere uses `"Chế độ Developer"` (`src/i18n/vi.ts`), and `"Mã nguồn"` vs `"Repository"`. Tell me which of each you prefer.

## Deployment

- [ ] **Optional `GITHUB_TOKEN`** (optional). Lets the build fetch the GitHub contribution calendar for the heatmap. Without it, the heatmap shows `"unavailable"` and everything else still works. Set it as a Vercel environment variable; never commit it. See `.env.example`.
- [ ] **Approve cleanup.** `legacy/` and unused large images in `public/assets/` (`avatar1.png`, `avatar2.png`, `avatar3.png`, `background*.png|jpg`, old `thanh-tich-*.png`, `genshin.png`, `lienquan.png`) are still untouched until you approve deleting them.
