# SEMESTER WALLET – Academic Intelligence

## Static dashboard (Semester Wallet 2.0)

The [static app](./semester-wallet-static/) contains the dashboard tested on port 5500. Open that folder as the Live Server root and launch [index.html](./semester-wallet-static/index.html) to use it. See the [static setup guide](./semester-wallet-static/README.md) and [test report](./semester-wallet-static/TEST_REPORT.md). The static app has its own Supabase setup and migrations. Review those separately before applying them to an existing database.

## Next.js app at the repository root


> **Your Entire Degree. In One Wallet.**  
> *Your semester ends. Your knowledge stays.*

A cinematic, English-only academic ecosystem built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **GSAP**, **Framer Motion**, **Three.js**, **Recharts**, **pdf-lib**, **Tesseract.js**, **IndexedDB**, **Supabase**, and **Gemini API**.

## Colour Palette
- Deep Crimson Burgundy: `#790B13`
- Warm Ivory Cream: `#FFF0DC`
- Dark Burgundy: `#45060D`
- Rich Crimson: `#A61020`
- Soft Champagne: `#E8D5B7`

## Implemented Modules
- **Cinematic Landing Page (`/`)**: Full-grain leather texture, bespoke crimson web-shooter glove artwork, interactive **Three.js** burgundy leather wallet with WebGL fallback, parallax depth, and oversized `Anton` / `Bebas Neue` / `Playfair Display` typography.
- **Web-Shooting Page Transitions**: Signature GSAP + SVG silk-strand shooting, anchor node burst, elastic sheet pull-in (~780 ms), optional web-thread cursor trail, custom artwork uploader, and automatic `prefers-reduced-motion` respect.
- **Authentication & Persistent Login (`/auth/*`)**: Real Supabase Auth (email/password, Google OAuth, email verification, recovery, password reset), mandatory **Eye / EyeOff** password visibility toggles inside every password field, **Remember Me** enabled by default with **Shared Device** opt-out, refresh-token middleware, and device management.
- **Academic Library & Academic Inheritance (`/library`, `/upload`, `/requests`)**: 15 academic categories, batch archives, regulation compatibility badges, outdated syllabus alerts, SHA-256 duplicate detection, AI-assisted categorization (`/api/resources/categorize`), ratings, comments, bookmarks, full-screen reader, and peer request board.
- **Interactive 3D Semester Wallet (`/wallet`)**: Opening/closing 3D wallet + 4–12 configurable semester membership cards showing real tracked data (subjects, resources, attendance, SGPA, unit syllabus progress).
- **Attendance Intelligence (`/attendance`)**: Zero-class-safe exact target math, classes needed / safe buffer calculation, charts, and history.
- **SGPA & CGPA Calculator (`/gpa`)**: 3 grading scale presets, credit-weighted exact math, backlog tracking, target CGPA planner, CSV & print reports.
- **Digital Lab Wallet (`/labs`)**: All experiment fields, circuit diagram upload, read-only code display, 6-stage status tracker, and printable A4 lab records.
- **Smart PDF & Print Tools (`/pdf-tools`)**: 100% client-side `pdf-lib` merge, split/extract, rotate, and A4 diagram sheet auto-layout builder.
- **Question Paper Intelligence (`/papers`)**: Tesseract.js OCR, recurring concept frequency charts, repeated question detection, and explicit historical-vs-predicted disclaimer.
- **Smart Exam Mode (`/exam-mode`)**: Revision schedule generator, Pomodoro timer, and Levenshtein spelling-tolerant answer evaluator.
- **Personal Document Vault (`/personal-wallet`)**: Private folders, storage meter, favourites, downloads, and expiring share link metadata.
- **Projects & Teams (`/projects`)**: Individual/group projects, tasks, peer evaluations out of 10 with explanations, dispute flagging, and printable contribution report.
- **Academic Calendar (`/calendar`)**: Agenda/week/month views, overdue task rescheduling, and browser Notification API opt-in.
- **Universal Intelligent Search (`/search`)**: Fuzzy, spelling-tolerant search across library, labs, requests, and personal vault.
- **Semester AI Assistant (`/ai`)**: Server-side Gemini endpoint (`/api/ai/chat`), persistent conversation history, search/export, privacy consent gate, English Web Speech API voice dictation, and SpeechSynthesis read-aloud.
- **Contributions, Notifications, Admin Console, Feedback & Settings**: 7 recognition badges, silk-thread notifications, live `/api/health` admin panel, transparent limitations, dual theme (Burgundy Dark / Warm Ivory Light), and PWA service worker.

## Quick Start

1. **Install dependencies**
   ```bash
   npm install --legacy-peer-deps
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and supply your keys:
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` (cloud auth, PostgreSQL DB, Storage, cross-device sync)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, enables `/api/auth/delete-account`)
   - `GEMINI_API_KEY` (server-only, activates live Gemini responses on `/api/ai/chat` and narrative synthesis on `/api/ai/analyze-paper`)
3. **Apply Database Migrations**
   Run the three SQL files inside your Supabase SQL Editor in order:
   1. `supabase/migrations/001_initial_schema.sql` (all 38+ tables, indexes, triggers, badge seeds)
   2. `supabase/migrations/002_rls_policies.sql` (strict Row Level Security policies)
   3. `supabase/migrations/003_storage.sql` (`academic-resources`, `private-wallet`, `avatars` buckets)
4. **Run Development Server**
   ```bash
   npm run dev
   ```
5. **Run Verification Checks**
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

## External Credentials Required for Full Cloud Operation
When `.env.local` keys are absent, the application remains genuinely usable offline via IndexedDB (PDF tools, OCR, Attendance, GPA, Labs, Exam Mode, Calendar, Wallet, Library, Vault) while clearly displaying setup banners for cloud auth and live Gemini AI. No raw passwords are ever stored locally, and no mock backend responses are returned.
