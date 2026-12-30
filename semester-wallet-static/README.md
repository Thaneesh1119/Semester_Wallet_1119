# Semester Wallet 2.0

**Your Entire Degree. In One Wallet.**  
*Your semester ends. Your knowledge stays.*

Semester Wallet is a complete, static, offline-first academic intelligence web application built exclusively with **HTML5, CSS3, Vanilla JavaScript, SVG, Canvas API, LocalStorage, and IndexedDB**.

No frameworks. No npm installs. No build process. No terminal commands required.

---

## Quick Start (Local)

Simply double-click **`index.html`** in File Explorer to open Semester Wallet directly in Chrome, Edge, Firefox, or Brave.

---

## Project File Structure

```
Semester/
├── index.html            Primary entry point (all views & hash routes)
├── style.css             Central CSS design system & color variables
├── script.js             Application bootstrap, PWA & global events
├── manifest.json         Web App Manifest (for HTTPS deployment)
├── service-worker.js     Network-first offline cache (HTTPS/HTTP only)
├── css/
│   ├── animations.css    Web-shooting transitions & motion preferences
│   ├── wallet.css        Interactive 3D burgundy leather wallet & cards
│   ├── authentication.css Auth, password visibility & onboarding styles
│   ├── dashboard.css     Sidebar, topbar, KPIs, calendar & AI layout
│   └── responsive.css    Desktop, tablet & mobile layouts
├── js/
│   ├── storage.js        LocalStorage, IndexedDB, SHA-256 & backup/restore
│   ├── animations.js     Web-shooting transitions, cursor thread & hero tilt
│   ├── navigation.js     Hash routing, theme toggle & universal search
│   ├── authentication.js Login, register, recovery & onboarding
│   ├── dashboard.js      Overview KPIs, charts, badges, notifs & settings
│   ├── wallet.js         Interactive semester wallet & subject CRUD
│   ├── attendance.js     Exact recovery/safe-skip math & Canvas chart
│   ├── calculator.js     Credit-weighted SGPA/CGPA & target planner
│   ├── library.js        Library, inheritance, personal vault, papers & requests
│   ├── assignments.js    Assignments, lab wallet, exam mode, projects & print studio
│   ├── calendar.js       Daily/weekly/monthly calendar & timetable
│   └── ai.js             Floating & full-page Semester AI assistant
├── assets/
│   ├── images/           Optional custom artwork (e.g. glove-artwork.png)
│   ├── icons/            Logo & PWA SVG icons
│   ├── fonts/            Optional offline .woff2 fonts
│   └── animations/       SVG silk web pattern
└── vendor/               Optional local drop-ins (pdf-lib.min.js / pdf.min.js)
```

---

## Automated Tests & Verification

Run both zero-dependency Node test suites anytime:

```bash
node tests/verify_app.js
node tests/run_unit_and_pdf_tests.js
```

See [TEST_REPORT.md](TEST_REPORT.md) for the complete audit breakdown, [SUPABASE_SETUP.md](SUPABASE_SETUP.md) for Supabase setup, and [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for HTTPS hosting.

---

## Easy Editing

- **Change colors across the entire app:** Edit the `:root` variables at the top of `style.css` (`--burgundy`, `--ivory`, `--burgundy-dark`, `--crimson`, `--champagne`).
- **Edit page text / sections:** Open `index.html`.
- **Change startup defaults / grading scale:** Edit `SW_CONFIG` at the top of `js/storage.js`.
- **Optional glove transition artwork:** Drop a transparent PNG at `assets/images/glove-artwork.png` and it will be used automatically.
- **Optional binary PDF tools:** Place a browser UMD build of `pdf-lib.min.js` inside `vendor/` and uncomment its `<script defer>` tag inside `index.html`.

---

## Getting a Public URL

1. Create a free repository on **GitHub** and upload all files/folders from this directory (or connect to **Netlify** / **Cloudflare Pages**).
2. Enable **GitHub Pages** (`Settings → Pages → Deploy from branch: main / root`) or drag-and-drop this folder into Netlify Drop.
3. Once deployed over HTTPS, the **Service Worker** activates automatically and compatible browsers show the **Install App** button.

---

## Privacy & Optional Cloud Services

- **Local-only by default:** No raw passwords are stored (salted SHA-256 hash used).
- **Backup regularly:** Browser storage under `file://` may be cleared if you reset browser data. Use **Settings → Export JSON Backup**.
- **AI & Cloud Sync:** No API keys are bundled in frontend files. Configure your own secure HTTPS Gemini proxy URL or Supabase public anon credentials inside **Settings → Optional Cloud & AI Backend Configuration**.
