# Design deviations from the Stitch export

Stitch (`stitch_billy_portfolio_v2/`) is the visual reference. Each entry below is a place where the build differs on purpose, with the reason. Task 23 compares the finished site against Stitch and adds anything found there.

## Tokens and styling

| Stitch | Build | Reason |
| --- | --- | --- |
| Separate `light-*` and `dark-*` colour classes (`bg-light-surface dark:bg-dark-surface`) | One semantic variable per role that changes under `.dark` (`bg-surface`) | One class works in both themes and avoids 140 paired `dark:` variants. Every colour value is the Stitch value; the contrast test confirms WCAG AA for the 7 text pairs the UI uses in both themes. |
| `rounded` = 8px (Tailwind 3 default radius override) | `rounded-control` = 8px; `rounded-sm/md/lg/xl` = 6/12/16/20px | Tailwind 4 has no default-radius override. |
| Dark theme only on the desktop homepage; every other screen is light-only | Dark theme on every screen, built from the Stitch dark tokens | The brief requires light, dark and system everywhere. |
| Cards use `dark-surface-container` in dark mode | `Card` uses `dark:bg-surface-container` | The semantic `surface-container-lowest` is darker than the page in dark mode. |
| Remote Google Fonts, Tailwind CDN and Material Symbols | Self-hosted Space Grotesk, Inter and JetBrains Mono (latin, latin-ext, vietnamese) and Lucide icons | Performance, privacy and Vietnamese coverage. Lucide 1.x has no brand icons, so the GitHub mark is a small custom SVG. |
| Fantasque Sans Mono named as the Developer Mode font; Stitch substitutes JetBrains Mono | `--font-term` tries Fantasque Sans Mono if installed, then JetBrains Mono | Matches the brief without shipping a font that is not on Google Fonts. |

## Homepage

| Stitch | Build | Reason |
| --- | --- | --- |
| Smart5 is the dominant featured card; the grid shows Waybar, Tool-Check-TKB, Vibecode ZooTeam, Scrum, FormFilled | FinPilot dominant, then Tool-Check-TKB, Scrum, Deadline Slayer, FormFilled, My-Hyprland | Owner decision. Smart5 has no public repository. The Waybar and Vibecode ZooTeam repositories no longer exist. |
| Bento is a 12-column grid from `md` (768px) | One column below `md`, two columns at `md`, twelve columns from `lg` (1024px) | At 768px the four compact cards were about 170px wide. |
| Compact cards show repository and Case Study links on one row | At `lg` the compact cards stack the Case Study link under the repository links | Four cards share a row at about 240px; three links wrapped unevenly. Titles and footers now align across the row. |
| Hero actions sit beside the text from `md` | Actions sit beside the text from `lg` | At 768px the name broke across two lines. |
| Hero shows a dashed "Photo" placeholder | Hero shows a square headshot crop of the supplied photo (`portrait-headshot.jpg`) | A photo exists. The original full-frame file is kept unchanged. The crop is needed because the face was about 25px wide at 80px. |
| Disabled "Resume (Soon)" button | No Resume button until a PDF exists | Brief: hide optional features that have no content. |
| Cards print "Role: Content to be added later" and "Provisional" | Nothing is printed when a field is missing | Brief: no empty decorative text. Missing items are tracked in `CONTENT-TODO.md`. |
| Compact cards have no cover | Same | Matches Stitch. Only the feature and medium cards show a labelled cover placeholder. |
| Header: Billy, NTA, five links, Ctrl+K, EN, theme icon | Same, plus a theme menu (light, dark, system), a two-language link, a mobile menu and a skip link; the Ctrl+K palette button sits in the control group (Task 11) | Brief: theme selection, language selection, mobile navigation, keyboard access. |

## Projects listing

| Stitch | Build | Reason |
| --- | --- | --- |
| Seven filter chips (All, Personal, Team, Research, Hackathon, Open Source, Developer Tools) | Chips for the project types that exist: Web apps, Automation, Linux, Research | Stitch's "Hackathon" chip always led to an empty page and "Open Source" matched nothing. Chips are generated from the data so none can be empty. |
| Search reads the whole card text, so "case" matches every card | Search reads title, summary and technology only, and matches at the start of a word | Link text is not content. Mid-word matching made unaccented Vietnamese hit English words. |
| Uniform three-column grid | Featured project spans two columns at lg; one column on phones, two at md | Keeps the featured-first order from the homepage. |
| No state for a shared or reloaded search | `?q=` and `?type=` in the address | A filtered view can be shared; the address is updated without adding history entries. |
| Filter state is lost on reload; no result count | A polite live region announces the number of results | Screen-reader users hear the effect of a filter. |

## Case studies

| Stitch | Build | Reason |
| --- | --- | --- |
| Contextual header (Back to Projects, "Case Study Template", Repository) replaces the site header | The normal site header stays; the back link and repository/demo buttons sit in the page body | One navigation model across the site, including language and theme controls on every page. |
| Sections: problem, contribution, architecture and decisions with a code block | Problem, contribution, technical approach, architecture, decisions, results and related, each shown only when the data has it | Brief: no empty decorative containers and no invented results. Stitch's copy about the Waybar project was a sample. |
| Related Projects cards link to the listing | Related cards link to each project's case study | Stitch's links pointed at the wrong page. |
| Cover is always a dashed placeholder | A real screenshot when one exists, otherwise a labelled placeholder | Screenshots arrive later through `CONTENT-TODO.md`. |
| Mock case-study text appears as real content | Smart5 is labelled with a "Sample content" tag and banner and excluded from search engines | Smart5 is a private repository; the owner asked for mock data. |

## Command palette

| Stitch | Build | Reason |
| --- | --- | --- |
| A static mock over a skeleton page, with no keyboard behaviour | A real combobox: arrow keys, Home/End, Enter and Escape, with the active option announced through `aria-activedescendant` | The palette has to work for keyboard and screen-reader users. |
| Flat list of results | Results grouped (Navigation & Mode, Projects, Profiles, Preferences), ordered by best match while searching and by a fixed order when the field is empty | Matches the mock's grouping and keeps the best match first once the visitor types. |
| No count or empty state | A polite live region announces the number of results, and an empty query result shows a message (no empty listbox, which is invalid ARIA) | Screen-reader users hear the effect of typing. |
| The page behind stays interactive | The page behind is `inert` and does not scroll while the palette is open; focus returns to whatever opened it | Standard modal behaviour. |
| "Ctrl K" hint only | The header button shows the real shortcut for the platform (⌘ K on Apple devices) and works on touch through the same button | Phones have no keyboard shortcut. |
| Smart5 appears like any other project | Smart5 carries a "Sample content" hint | It is mock content. |
| A Codeforces command | None while no handle is configured | There is no Codeforces handle to link. |

## QR generator

| Stitch | Build | Reason |
| --- | --- | --- |
| The preview is a drawn fake code that does not scan, and Download is always enabled | An empty state ("Your QR code appears here.") until a real code exists; Download stays disabled until the drawing has finished | A decorative code that does not scan would be misleading. |
| The input starts filled with `https://github.com` | The field starts empty, with `https://example.com` as a placeholder | A pre-filled value would be encoded by a quick Enter without the visitor choosing it. |
| No error states | Inline errors tied to the field with `aria-invalid` and `aria-describedby`; a live byte counter (`n / 2331 bytes`) | Limits are in UTF-8 bytes, so Vietnamese text reaches them sooner than its length suggests. |
| A window frame with a fake close button and "Back to Desktop" | A quiet title bar (icon and `qr-gen`) inside the normal site layout, with no dead controls; the desktop window variant arrives in Task 13 | One navigation model; no control that does nothing. |
| Clear only empties the field | Clear also removes the code and any message, and returns focus to the field | A single, predictable way back to a blank start. |
| The Stitch preview follows the theme | The preview frame is white in both themes, and the code is black on white | A code on a dark background does not scan on many readers. Text inside the frame uses fixed black, because the theme's text colours turn light in dark mode (an axe `color-contrast` finding). |
| Single mock text | After the text changes, the old code stays visible with a note to press Generate | Changing the field must not silently leave a code that no longer matches it. |

## Developer Mode desktop

| Stitch | Build | Reason |
| --- | --- | --- |
| Status bar with workspaces 1, 2 and 3 | One workspace, "1" | There are no other workspaces, so showing three would be a fake control. |
| Status bar with an "Apps" button and a fixed date | No Apps button until the launcher exists (Task 15); a live local clock that follows the page language | A button that does nothing is not shipped. |
| A date and time typed into the markup | The clock is real, in the visitor's time zone, and updates when the minute changes | A fixed time would be wrong on every visit. |
| Windows laid out in a grid | Absolutely positioned floating windows that stack, minimize, maximize and close; the first window opens at a cascade offset | Hyprland-style floating windows; dragging and resizing arrive in Task 14. |
| Terminal, Projects, Stats, Setup and Hobbies in the dock | Welcome, Terminal, Projects, Stats, My Setup, Hobbies and QR Tool in the dock | Only working apps are listed. A Welcome entry lets a closed Welcome window come back. |
| Window buttons are 20px | 28px buttons with names such as "Close QR Tool" | WCAG 2.5.8 target size, and each button says which window it affects. |
| "Arch Linux · Hyprland · Waybar" | "Arch Linux · Hyprland · simulated in your browser" | Arch Linux and Hyprland are the owner's real setup; saying it is simulated keeps the page honest. |
| The wallpaper is a hosted image of the Arch logo style | Two own-design abstract SVGs (light and dark) in `public/wallpapers` | No third-party logo or hosted image. |
| Welcome shows a photo | A labelled "Anime avatar placeholder" until `animeAvatar` is set in `profile.yaml` | No image was provided and none was invented. |
| Tailwind CDN classes `light-*` and `dark-*` | The semantic theme tokens used by the rest of the site | One theme system, and the choice persists across both modes. |
| Phone layout is the same desktop | Below 768px (`matchMedia('(max-width: 767px)')`), `MobileLauncher` and full-screen `MobileAppView` replace floating windows | Touch devices cannot practically drag or resize floating windows; 44px+ targets and `history.pushState` / `popstate` back navigation give native-like flow. |

## Window input

| Stitch | Build | Reason |
| --- | --- | --- |
| Windows are fixed in a grid; the buttons are drawn but do nothing | Windows drag by their titlebar, resize by the east edge, the south edge and the south-east corner, and move or resize from the keyboard (Alt and the arrows, Alt+Shift and the arrows) | Floating windows are the point of a Hyprland-style desktop, and the keyboard must reach everything the mouse does. |
| No rule for how far a window may go | At least 96px of titlebar always stays on screen. Off the left edge, where the buttons stay visible, 96px of plain titlebar must show beyond them | Buttons do not start a drag, so otherwise a window pushed off the left edge could never be taken hold of again. |
| Windows may extend past the desktop | The window area clips at its edge, and the browser cannot scroll it to reveal a window | Focusing a window that stuck out scrolled the desktop and pushed the status bar off screen, and the window drew over the dock. |
| No resize handles | Handles are invisible, hidden from assistive technology and not tab stops; the cursor changes over them | The keyboard shortcuts are the accessible way to resize. |
| No hint of the shortcuts | The Welcome window says how to move and resize with the keyboard, in both languages | They cannot be discovered otherwise. |
| The page shows no scrollbar room | The desktop reserves no scrollbar gutter, unlike the rest of the site | It is one fixed screen. The gutter, kept on ordinary pages so that locking scroll does not shift them, left an empty strip beside the wallpaper. |

## Launcher and boot screen

| Stitch | Build | Reason |
| --- | --- | --- |
| An "Apps" button that does nothing | The button opens a searchable list of the desktop's apps, with arrows, Enter and Escape | A control that does nothing is not shipped, and a search field is the keyboard-friendly way to reach apps. |
| No boot screen | A short start-up log on the first visit only, with "(simulated)" on every line, skippable by any key, a click or tap, or a Skip button, and never shown to visitors who ask for reduced motion | It adds the Linux desktop feeling the brief asks for without making anyone wait, and it does not pretend to be a real boot. |
| The Apps button always shows its label | On screens narrower than 640px it shows only its icon, and keeps its name for assistive technology | Vietnamese "Ứng dụng" wrapped onto two lines at 360px. |
## Terminal
| Stitch | Build | Reason |
| --- | --- | --- |
| Static text that looks like a terminal | A working read-only terminal: help, whoami, pwd, ls, cd, cat, tree, clear, history, echo, date over a virtual file system built from the site's own content, with history and Tab completion | The brief asks for an interactive terminal, and it must not run anything real. |
| Fixed output with invented system data | A banner that says it is a simulation, and no hardware figures | Nothing on the page is a real system reading. |
| Windows open in a cascade | The terminal opens against the right margin, beside Welcome | A cascade would cover Welcome on a 1280px screen. |
| Autofocus not specified | The field takes focus when the window is opened or raised, not when the page loads | Page-load focus skips the links before it and raises a phone keyboard. |
| No quick-key row | A `Tab`, `↑`, `↓`, `help`, `clear` button row appears on coarse-pointer (touch) devices | Mobile keyboards often lack Tab and arrow keys. |
| Fictional hardware/author quotes in neofetch/fortune | `neofetch` shows only verified setup + `(simulated)` host/uptime; `fortune`, `sudo`, `pacman -Syu` are self-written and marked `(simulated)` | Brief: no invented hardware figures or unverified claims. |

## Projects, My Setup, and Hobbies apps

| Stitch | Build | Reason |
| --- | --- | --- |
| Drawn placeholder projects, hardware specs, and anime list | `ProjectsApp` reuses `filterProjects` and marks Smart5 as Sample content; `SetupApp` hides hardware until set and labels its screenshot placeholder; `HobbiesApp` shows Genshin & Liên Quân via the image viewer, Wuthering Waves as text, and a labelled anime avatar placeholder | Brief: show only verified data and label every placeholder honestly. |
| Legacy `/game.html` page | Static meta-refresh page (`noindex`) redirecting to `/desktop/?app=hobbies` | Keeps old bookmarks working until Vercel 308 redirects land in Task 22. |
| Viewport shrink/grow | Shrunken windows stay refitted when the viewport grows back | Prevents unexpected jumps; covered by `window-manager` tests. |

## Developer Activity & Stats

| Stitch | Build | Reason |
| --- | --- | --- |
| Static GitHub & Codeforces numbers and charts | Server-rendered snapshot from build time (`STATS_SOURCE`), 6h `billy:stats:v1` cache, live GitHub refresh preserving build-time contributions, hand-written SVG `Heatmap` and `RatingChart` with text alternatives | No invented stats; works offline/rate-limited without console errors. |
| Codeforces profile & rating chart | Card shows "Codeforces profile not linked yet." and links to LeetCode | No Codeforces handle is configured (`CONTENT-TODO.md`). |

## Mobile Developer Mode

| Stitch | Build | Reason |
| --- | --- | --- |
| Mobile launcher with 6 apps | `MobileLauncher` (`<= 767px`) shows all 7 working apps (`welcome`, `terminal`, `projects`, `stats`, `setup`, `hobbies`, `qr`) in a 2-column grid, plus `MobileAppView` with `"← Apps"` and `history.pushState`/`popstate` | Every desktop app is reachable on phones with 44px+ touch targets and no window drag/resize. |

## 404 & Security Headers

| Stitch | Build | Reason |
| --- | --- | --- |
| No 404 page or header config in Stitch | Bilingual terminal-styled `404.astro` (`noindex`, `alternates={false}`), `public/robots.txt`, and `vercel.json` with `Referrer-Policy: strict-origin-when-cross-origin`, `nosniff`, `X-Frame-Options: DENY`, and 308 redirects | `strict-origin-when-cross-origin` is required so the language redirect can check `document.referrer`. |

## UI/UX & Motion Polish

| Stitch | Build | Reason |
| --- | --- | --- |
| Empty dashed screenshot boxes on Bento cards without covers | `NeutralCover` renders a structured terminal/window preview frame from real metadata (`slug`, `kind`, top `stack` pills) with `"Project screenshot coming soon"` in the footer | Replaces blank placeholders with an honest visual anchor using verified project metadata. |
| Static cards and instant page swaps | CSS `@view-transition { navigation: auto; }`, `IntersectionObserver` scroll-reveal (`transform`-only, zero `opacity: 0` below the fold), `.card-interactive` hover lift, and Developer Mode `window-enter` / Dock hover lift (`prefers-reduced-motion` disabled) | Adds tactile motion craft with 0 new runtime dependencies while keeping homepage initial JS at 2.16 KB gzip (`<= 15 KB`) and `axe-core` contrast intact. |
| `uxui/` `#FF6464` coral & `"Recent posts"` blog band | Editorial `#ffffff` + `#edf7fa` + `#21243d` + `#142850` palette with WCAG-AA-calibrated `--primary: #c03232` (dark `--primary: #ff7b7b`); `HomeHighlights` renders Experience + Developer Activity in the 2-card `#edf7fa` band, followed by 3 `ProjectRow` Featured Works and Tech Stack / Experience / Achievements below | Matches `uxui/` editorial layout (`Home`, `Work`, `Work Detail`) without inventing fake blog posts, while passing `tokens-contrast.test.ts` and `axe-core` AA in both themes. |
