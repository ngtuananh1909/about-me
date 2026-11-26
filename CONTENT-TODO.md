# Content TODO

Everything the site shows is read from files, so you can fill these in without touching any component.

- **Text and links:** `src/content/*.yaml` and `src/content/projects/<slug>.yaml`. Each language sits side by side (`en:` and `vi:`).
- **Images:** put the file in `src/assets/<folder>/`, then reference it with a relative path from the YAML file (for example `../../assets/projects/finpilot.png`). Astro optimizes it at build time.
- **Check your edit:** run `npm test` (validates every content file) and `npm run build`. A mistake fails with the file name, field and reason.
- **Status words:** VERIFIED = confirmed from a reliable source. EXISTING = carried over from the old site, not independently verified. OUTDATED = known to be wrong. PLACEHOLDER = missing on purpose. UNAVAILABLE = cannot be shown.

Items are grouped by what you need to provide. Tick a box once the real content is in.

## Contact and profile

- [ ] **Codeforces handle** (PLACEHOLDER). The old handle `ngtuananh1909` is not a Codeforces account (the API returns "not found"). Until you give a valid handle, the Codeforces card says "Codeforces profile not linked yet" and links to LeetCode.
  - Expected: your real handle, for example `my_handle`.
  - Edit: `src/content/profile.yaml`, add `codeforcesHandle: my_handle` and `links.codeforces: https://codeforces.com/profile/my_handle` under `main`.
  - After: rebuild. The stats snapshot and the palette entry appear automatically.
- [ ] **Resume PDF** (PLACEHOLDER). The Resume button stays hidden until a file exists.
  - Expected asset: `public/assets/resume/nguyen-tuan-anh-cv.pdf`.
  - Edit: `src/content/profile.yaml`, add `links.resume: /assets/resume/nguyen-tuan-anh-cv.pdf`.
- [ ] **LinkedIn** (PLACEHOLDER). Not found anywhere, so it is hidden.
  - Edit: `src/content/profile.yaml`, add `links.linkedin: https://www.linkedin.com/in/...`.
- [ ] **Hero introduction** (EXISTING). The sentence comes from the Stitch design draft, not from you. Please confirm or rewrite it, in both languages.
  - Edit: `src/content/profile.yaml` under `intro`.
- [ ] **Current learning / focus** (PLACEHOLDER). The "Currently learning" card shows only what is in the data. Add one or two sentences when you want it visible.
  - Edit: `src/content/profile.yaml`, add `currentFocus: { en: "...", vi: "..." }`.
- [ ] **Site URL** (EXISTING). Assumed to be `https://ngtuananh.vercel.app` (from the repository homepage field and your profile README). The old README linked `about-me-delta-gray.vercel.app` instead.
  - Edit: `site` in `astro.config.mjs`, then the same value in `public/robots.txt` once it exists.
- [ ] **Phone number** (removed on purpose). The old site showed one; the new site never does. The content tests fail if a phone number is added by mistake.

## Projects

- [ ] **Smart5 real details** (PLACEHOLDER). The repository is private, so the project page is mock content labelled "Sample content", with no repository link and no results.
  - Edit: `src/content/projects/smart5.yaml`. Replace the text, delete `sample: true`, and add `stack`, `links`, `context`, and `featured` if you want it on the homepage.
- [ ] **Personal contribution for every project** (PLACEHOLDER). READMEs describe what each project does but not what *you* did, so no project has a "Personal contribution" section yet.
  - Edit: add `contribution: { en: "...", vi: "..." }` to each `src/content/projects/<slug>.yaml`.
- [ ] **Project screenshots** (PLACEHOLDER). Cards show a neutral "Project screenshot coming soon" cover.
  - Expected assets: `src/assets/projects/<slug>.png` (16:9 works best).
  - Edit: add `cover: ../../assets/projects/<slug>.png` and `coverAlt: { en: "...", vi: "..." }`.
- [ ] **Scrum demo link is dead** (UNAVAILABLE). The GitHub homepage field points to `https://scrum-kappa-eight.vercel.app`, which returned HTTP 404 on 2026-11-25, so no demo link or "live" status is shown.
  - Edit: `src/content/projects/scrum.yaml`. Add `links.demo` and `status: live` once it works. Also set `context` (personal, team, ...), which I could not determine.
- [ ] **Deadline Slayer status** (EXISTING). The demo URL answered on 2026-11-25 but only showed a loading screen, so no status is claimed.
  - Edit: `src/content/projects/deadline-slayer.yaml`, add `status: live` if it is running.
- [ ] **FinPilot outcome and demo** (PLACEHOLDER). The README names the MoMo Tech Contest 2026 (AI Assistant) but gives no result and no public URL.
  - Edit: `src/content/projects/finpilot.yaml`: add `links.demo` and, only if verified, `results`.
- [ ] **Vibecode ZooTeam and my-waybar** (UNAVAILABLE). Both repositories return 404 on GitHub, so the old cards were dropped. The Waybar setup is now represented by **My-Hyprland**. Tell me if either project should come back.
- [ ] **Late-Meet-Billy** is an unmodified fork of someone else's project, so it is not listed.

## Experience, achievements, hobbies

- [ ] **SWT-TB, SWT-CMN, SWT-LPI roles and dates** (EXISTING). Text is copied from the old site; the repositories are private so it could not be re-checked. Please confirm roles, dates and that "2026 – Present" is still right.
  - Edit: `src/content/experience.yaml`.
- [ ] **Gold medal photo: contest name and year** (EXISTING). The photo shows medals but no contest name. Your profile README says "software development competition".
  - Edit: `src/content/achievements.yaml` under `software-competition-gold` (`title`, `caption`, `year`, then set `verification: verified`).
- [ ] **TRAE SOLO hackathon: placing and year** (EXISTING). "Second place" comes from your profile README, not from the photo.
  - Edit: `src/content/achievements.yaml` under `trae-solo-hackathon`.
- [ ] **Old "National" wording** (OUTDATED). The old site called the Olympic and Tin Học Trẻ results "National"; the certificates show Ho Chi Minh City events, so the new captions say that. Please confirm.
- [ ] **Wuthering Waves** (PLACEHOLDER). Listed in `note.txt` with no image or description.
  - Expected asset: `src/assets/hobbies/wuthering-waves.jpg`.
  - Edit: `src/content/hobbies.yaml`, add `image` and `alt`.
- [ ] **Anime list and avatar** (PLACEHOLDER). No anime content exists. The Welcome window and the mobile launcher show a labelled "Anime avatar placeholder".
  - Expected asset: `src/assets/profile/anime-avatar.png`.
  - Edit: add an `animeAvatar` field to `src/content/profile.yaml` (the component shows it automatically once set).

## Setup (Developer Mode)

- [ ] **Hardware specs** (OUTDATED). The old neofetch showed an Ubuntu 24.04 machine. The site now shows only what is verified (Arch Linux, Hyprland, Kitty, zsh/fish, VS Code). Add CPU, RAM and GPU only if you want them shown.
  - Edit: `src/content/profile.yaml` under `setup`.
- [ ] **Desktop screenshot** (PLACEHOLDER). My Setup shows a labelled placeholder.
  - Expected asset: `src/assets/setup/desktop.png`.

## Privacy review

- [ ] **Game screenshots show account details.** `genshin-impact.jpg` shows a player UID and name; `lien-quan-mobile.jpg` shows a player name and an account ID. They were already public on the old site. Crop or replace them if you would rather not publish these.
- [ ] **Certificates show personal data.** The Tin Học Trẻ result shows a candidate ID and school; the Olympic poster shows your class. Crop them if you prefer.

- [ ] **Footer links and name spelling.** The footer links to Discord, Facebook, Gravatar and Ko-fi because the old site did (the addresses are copied from it, not new). Remove any you no longer want public in `src/content/profile.yaml`. The name is written "Nguyen Tuan Anh" in headings and "Nguyễn Tuấn Anh" in the alternative text of certificates, which reproduces the certificate text; tell me if you want one spelling everywhere.

## Language

- [ ] **Vietnamese review.** All Vietnamese text was written by me. Please read every `vi:` value, especially project summaries, skill descriptions and the interface dictionary (`src/i18n/vi.ts`).

- [ ] **Vietnamese wording to decide** (from the first review, which could only check consistency). The interface uses two names for the same thing: "Chế độ Dev" in the header and "Chế độ Developer" elsewhere (`src/i18n/vi.ts`), and "Mã nguồn" next to "Repository" for the code link. Tell me which of each you prefer and I will make them match.
- [ ] **Smart5 details.** The mock case study says the project is "in development" and a "research" project. Neither comes from a source (the repository is private). If either is wrong, change `kind` or `status` in `src/content/projects/smart5.yaml`; the "Sample content" label stays while `sample: true`.
- [ ] **Billy Portfolio case study.** It describes only what exists today (static output, React on demand for the command palette, shared bilingual content, accent-insensitive search). The Developer Mode desktop, terminal, window manager and QR tool are added to its text as each one is built; the unit tests refuse the text while those pages are still missing.

## Deployment

- [ ] **Optional `GITHUB_TOKEN`** (optional). Lets the build fetch the GitHub contribution calendar for the heatmap. Without it, the heatmap shows "unavailable" and everything else still works. Set it as a Vercel environment variable; never commit it. See `.env.example` once added.
- [ ] **Approve cleanup.** Nothing was deleted. When you are ready, tell me whether to remove `legacy/` and the unused large images in `public/assets/` (`avatar1.png`, `avatar2.png`, `avatar3.png`, `background*.png|jpg`, plus the old `thanh-tich-*.png`, `genshin.png`, `lienquan.png` that now live in `src/assets/`).
