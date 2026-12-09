# Pratikar — Factual Project Report

## 1. Identity
- **App name:** Pratikar (प्रतिकार)
- **One-line description:** Offline-first, on-device web app for documenting non-consensual intimate image abuse / sextortion and drafting 24-hour removal requests under India's IT Rules, 2021.
- **Who it is for:** People in India (and trusted helpers) facing non-consensual intimate imagery or extortion threats.
- **Problem it solves:** Helps users preserve time-stamped proof on their own phone without uploading intimate media, draft platform removal notices, track the 24-hour response window, and reach official helplines.
- **Languages supported:** English (`en`), Hindi (`hi`), Marathi (`mr`) — 554 keys verified across all three locales.
- **License:** Not in repo (no `LICENSE` file in repository root; `package.json` marks `"private": true`).
- **Repository URL:** `https://github.com/Someone001/Pratikar-Maharashtra-Seva.git`
- **Current build version:** `ee53443 (2026-12-09)` (generated in `vite.config.ts` from `git rev-parse --short HEAD` + build date).
- **Latest commit hash (at report time):** `ee53443701a2f13a87fcbe7b2afb429dda24f27a`

---

## 2. Feature List (What Works Today)
- **Login & two passwords — Working:** First-run setup creates a Main password (opens Pratikar) and a Notes password (opens Notes app); both slots are checked on every login. (`src/features/notes/NotesLockView.tsx`, `src/features/vault/VaultContext.tsx`, `src/lib/crypto.ts`)
- **Notes app — Working:** Realistic standalone Notes app with folders, checklists, pin, search, and soft-delete, isolated from real Pratikar data. (`src/features/notes/NotesAppView.tsx`, `src/features/notes/notesData.ts`)
- **Quick Capture (audio, photo, video) — Working:** Records audio, video, or photo proof directly into encrypted IndexedDB storage, usable both while locked and after login. (`src/features/capture/QuickCapturePanel.tsx`, `src/features/capture/QuickCaptureScreen.tsx`, `src/lib/capture.ts`)
- **Removal request wizard & 24-hour timer — Working:** Prefills a 24-hour Rule 3(2)(b) removal request for the chosen platform, copies it, and starts a `24:00:00` countdown in local time. (`src/features/wizard/ActionWizard.tsx`, `src/features/reports/ReportsView.tsx`, `src/components/Countdown.tsx`, `src/lib/time.ts`)
- **Proof list — Working:** Chronological, SHA-256 hash-chained log of notes, links, threats, and file hashes with chain verification. (`src/features/evidence/EvidenceLedgerView.tsx`, `src/lib/hashchain.ts`)
- **Recordings list (Inbox) — Working:** Lists encrypted Quick Capture recordings, allows playback/export, and merges items into a case. (`src/features/capture/QuickCaptureInboxView.tsx`, `src/features/capture/CaptureInboxPanel.tsx`)
- **Case summary / PDF — Working:** Generates printable/PDF case summary and deterministic legal prep sheets with optional personal-detail redaction. (`src/features/documents/PrintableSummary.tsx`, `src/lib/templates.ts`)
- **Backup export & import — Working:** Exports and imports encrypted `.dat` backups protected by a separate backup password, with merge/replace modes. (`src/features/settings/SettingsView.tsx`, `src/lib/backup.ts`)
- **Lock — Working:** One-tap header button locks the app from any screen, stops/saves active recordings, and clears in-memory keys. (`src/app/Navigation.tsx`, `src/features/vault/VaultContext.tsx`)
- **Auto-lock — Working:** Locks automatically on `visibilitychange` (hidden), `pagehide`, `pageshow` (bfcache), and inactivity timeout. (`src/features/vault/VaultContext.tsx`)
- **Quick Exit — Working:** Header button (and `Esc` key) clears `sessionStorage` and replaces history with `https://www.google.com` (configurable). (`src/components/PanicButton.tsx`)
- **Emergency delete — Working:** 3-second hold-to-confirm button in Settings that wipes IndexedDB and resets the app. (`src/components/HoldToDeleteButton.tsx`, `src/features/settings/SettingsView.tsx`)
- **Install as Notes — Working:** Single-identity PWA manifest (`Notes`) with header `Install (Notes)` button and iOS Safari manual guide; hidden in standalone mode. (`vite.config.ts`, `src/features/pwa/PwaContext.tsx`, `src/app/Navigation.tsx`)
- **Check my app — Not working / Not in repo:** No separate "Check my app" route or screen exists in `src/app/App.tsx`.
- **About Pratikar — Working:** Plain-language overview with collapsible sections (capabilities, privacy, how-to, honest limits, laws/helplines, technical details, app info). (`src/features/about/AboutPratikarView.tsx`)
- **Sample data — Working:** Loads and erases clearly labelled demo case data for safe demonstrations. (`src/features/more/SampleDataView.tsx`, `src/lib/storage.ts`)
- **Helplines & legal references — Working:** Searchable national helplines (`1930`, `112`, `181`, `1098`), IT Rules 2021 Rule 3(2)(b), and MeitY SOP references. (`src/features/resources/HelplinesView.tsx`, `src/data/channels.json`, `src/data/rules.json`)
- **Language switching — Working:** Switches UI between English, Hindi, and Marathi in Settings. (`src/lib/i18n.tsx`, `src/locales/en.json`, `hi.json`, `mr.json`)
- **Offline use — Working:** Service worker precaches 30 assets (including self-hosted Noto Sans & Noto Sans Devanagari fonts) for offline operation. (`vite.config.ts`, `dist/sw.js`)

---

## 3. How a User Uses It
- **Journey 1 (First open to finished removal request):**
  1. **Create passwords** (`NotesLockView`): User sets **Main password** and **Notes password**, then taps **Save passwords**.
  2. **Home** (`HomeView`): User sees **You are safe here** and taps **I need help now**.
  3. **Guided Help** (`GuidedPathView`): User selects what is happening, confirms age (`18 or older`, or gets Childline `1098` if under 18), and taps **Ask app to remove it**.
  4. **Removal request wizard** (`ActionWizard`): User pastes the content link, selects the platform, taps **Next**, reviews the prefilled notice, and taps **Copy request & finish**.
  5. **24-hour timer** (`ReportsView`): User tracks the `24:00:00` countdown in local time and can download an `.ics` calendar reminder.
- **Journey 2 (Recording proof from the login page):**
  1. On the neutral **Locked notes** screen (`NotesLockView`), without entering a password, the user taps **Audio**, **Photo**, or **Video** under Quick Capture.
  2. Media is encrypted and saved into the local capture inbox; after unlocking with the Main password, the user opens **More** → **Recordings** (`#/inbox`) to review or attach it to a case.

---

## 4. Security and Privacy Design (Accurate to the Code)
- **Storage & encryption:** Case records, links, reports, evidence entries, and Quick Capture chunks are stored locally in browser **IndexedDB** (`src/lib/storage.ts`, `src/lib/capture.ts`), encrypted with **AES-256-GCM** using keys derived via **PBKDF2-SHA-256** (`src/lib/crypto.ts`).
- **Login & two passwords:** Vault v2 stores two fixed-structure key slots (`src/lib/crypto.ts`). Every login runs PBKDF2 against **both** slots to keep timing uniform. Main password opens Pratikar; Notes password opens the isolated Notes app (`NotesAppView`, stored in `localStorage` separately); any other password shows `Invalid password`.
- **Zero-network enforcement:** No backend API calls exist in app code. `index.html` enforces a strict Content Security Policy (`default-src 'self'`, `connect-src 'self' blob: data:`, `frame-src 'none'`, `object-src 'none'`) and `Permissions-Policy: geolocation=(), camera=(self), microphone=(self)`. External links use `SafeExternalLink` (`ExternalLinkModal.tsx`) which warns before leaving the app.
- **Lock, tab switch & Emergency delete:** `lock()` clears in-memory `CryptoKey`s and redirects inner routes to `/`. `visibilitychange` (hidden), `pagehide`, and `pageshow` (`event.persisted`) trigger `lock()`. Emergency delete (`HoldToDeleteButton`) wipes IndexedDB stores and resets to first-run setup.
- **Proof list & proof stamps:** `hashchain.ts` chains entries chronologically with SHA-256 hashes (`prevHash` + `hash` + timestamp). This detects post-hoc edits inside the app's log, but is **not** a government/court certificate or cryptographic timestamp authority.

---

## 5. Legal and Helpline Content
From `src/data/rules.json` and `src/data/channels.json`:
- **Rule 3(2)(b) of the IT Rules, 2021** — `https://www.meity.gov.in` — `lastVerified`: `"2026-03-01"`
- **MeitY SOP on NCII (11 Nov 2025)** — `https://www.meity.gov.in/static/uploads/2025/11/a2c9500ef5f8b62a43bfc68747de592d.pdf` — `lastVerified`: `"2026-03-01"`
- **National Cybercrime Helpline 1930** — `https://cybercrime.gov.in` — `lastVerified`: `"2026-03-01"`
- **National Cybercrime Reporting Portal (NCRP)** — `https://cybercrime.gov.in` — `lastVerified`: `"2026-03-01"`
- **National Emergency Number 112** — `https://112.gov.in` — `lastVerified`: `"2026-03-01"`
- **Women Helpline 181** — no URL (`number: "181"`) — `lastVerified`: `"2026-03-01"`
- **Childline 1098** — no URL (`number: "1098"`) — `lastVerified`: `"2026-03-01"`
- **Local Police Station / Cyber Cell** — no URL, no number — `lastVerified`: `"2026-03-01"`

---

## 6. Technology
- **Stack & versions (`package.json`):** React `18.3.1`, TypeScript `5.7.3`, React Router DOM `6.29.0`, `idb` `8.0.2`, Tailwind CSS `3.4.17`, Vite `5.4.14`, `vite-plugin-pwa` `0.21.1`, `@fontsource-variable/noto-sans` `5.1.1`, `@fontsource-variable/noto-sans-devanagari` `5.1.1`.
- **Build & hosting:** `npm run build` validates JSON configs, runs `tsc --noEmit`, and builds static assets + `dist/sw.js` (30 precached entries). Configured for static hosting (`_headers`, `vercel.json`, configurable `VITE_BASE_PATH`).
- **Offline & install:** Workbox service worker precaches app shell and fonts; single `Notes` web manifest (`manifest.webmanifest`) enables home-screen install.
- **Folder structure:** `src/app/` (router, layout, nav), `src/components/` (UI primitives), `src/features/` (screens by domain), `src/lib/` (crypto, storage, capture, hashchain, backup, time, i18n), `src/data/` (JSON configs), `src/locales/` (`en`, `hi`, `mr`), `tests/unit/`, `tests/e2e/`.

---

## 7. Quality
- **Unit tests (`npm test` / Vitest):** **15 test files, 82 tests — all 82 passed** (including multi-timezone `time-countdown.test.tsx` under `Asia/Kolkata`, `UTC`, and `America/New_York`, and `i18n-plain-language.test.ts`).
- **Playwright E2E (`npx playwright test --project=chromium`):** **27 tests total — 9 passed, 18 failed**.
  - **Passed:** `about-pratikar.spec.ts`, `notes-only-install.spec.ts` (3), `two-pass-header-login.spec.ts`, `timer-timezone.spec.ts`, `visual-restyle-verify.spec.ts` (Notes mode), and 2 others.
  - **Failed:** 18 legacy specs written before the two-password login, Notes-only install, and 5-tab bottom navigation changes (e.g., `pratikar.spec.ts`, `button-budget.spec.ts`, `notes-disguise.spec.ts`).
- **Accessibility (axe-core):** `visual-restyle-verify.spec.ts` ran WCAG 2.1 AA axe checks at 360px across English, Marathi, Hindi, and 200% text size with **0 violations** on Home, Removal request, Proof list, Helplines, More, Settings, and About.
- **Browsers tested:** Chromium (Playwright).

---

## 8. Screenshots (390px, English, Sample Data)
Saved in `docs/screenshots/`:
- `01-login.png` — First-run two-password setup (`NotesLockView`)
- `02-home.png` — Real Pratikar Home screen (`HomeView`)
- `03-removal-request-wizard.png` — Removal request wizard (`ActionWizard`)
- `04-24h-timer.png` — 24-hour statutory timer (`ReportsView`)
- `05-proof-list.png` — Proof list (`EvidenceLedgerView`)
- `06-recordings.png` — Recordings inbox (`QuickCaptureInboxView`)
- `07-settings.png` — Settings (`SettingsView`)
- `08-about-pratikar.png` — About Pratikar (`AboutPratikarView`)
- `09-notes-app.png` — Notes mode (`NotesAppView`)
- *Check my app:* Not captured (no route/screen in repo).

---

## 9. Limits and Honesty
- **Cannot remove content itself:** Only drafts notices for the user to send to platforms/authorities.
- **No forensic protection:** Someone with physical/forensic access to the phone's storage can inspect IndexedDB/localStorage; clearing browser data erases all records.
- **Disguise limits:** `Invalid password` reveals that a login exists; open-source code means the two-password design only protects against a casual look.
- **Unfinished / legacy:** 18 older Playwright specs need updating to match the current two-password and 5-tab navigation flow; "Check my app" screen is not implemented.

---

## 10. Demo Plan (5 Minutes)
1. **0:00–0:45 — Neutral Login:** Open app (`Create passwords` / `Locked notes`), show neutral `Notes` title and Quick Capture buttons; unlock with **Notes password** to show the realistic Notes app, then lock/reload.
2. **0:45–1:30 — Real App & Sample Data:** Unlock with **Main password**, open **More** → **Settings** → load sample data (`#/sample`) so no real data is shown.
3. **1:30–3:00 — Guided Help & Removal Request:** On **Home**, tap **I need help now**, step through **Guided Help** → **Ask app to remove it** → **Copy request & finish**.
4. **3:00–4:00 — 24-Hour Timer & Proof List:** Show the `24:00:00` countdown in **Reports** and the SHA-256 hash-chained **Proof list** tab.
5. **4:00–5:00 — Safety Controls:** Show **Lock** and **Quick Exit** in the header, and **Emergency delete** (without triggering) in **Settings**.

---

## 11. What to Say About the Future
Not in repo.

---

## Things I Could Not Verify
- **Check my app screen:** Referenced in earlier prompts, but no route or component exists in `src/app/App.tsx`.
- **License:** No `LICENSE` file exists in the repository root.
- **Legacy Playwright suite:** 18 older E2E tests failed because they still expect the old single-password/language-picker/4-tab flow.
- **Real-device Android/iOS Safari behavior:** Verified in headless Chromium only; physical phone install, camera/mic hardware, and iOS Safari standalone mode were not run in this session.
