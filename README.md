<p align="center">
  <img src="./docs/banner.svg" alt="Question Paper Analyzer — Find repeated exam questions with source proof" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/nivashofficial001-NPK/pyq-analyzer/releases/download/v1.0.0/PYQ-Analyzer-v1.0.0.apk"><strong>Download Android APK (v1.0.0 · 8.17 MiB)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://nivashofficial001-npk.github.io/pyq-analyzer/"><strong>GitHub Pages Site</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/nivashofficial001-NPK/pyq-analyzer/releases/tag/v1.0.0"><strong>Release Notes</strong></a>
  &nbsp;·&nbsp;
  <a href="#web-app-quick-start"><strong>Run Web App</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Android-Standalone_APK-1F4E8C?style=flat-square" alt="Android Standalone APK" />
  <img src="https://img.shields.io/badge/Web-Next.js_15-1B1F24?style=flat-square" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-1F4E8C?style=flat-square" alt="TypeScript Strict" />
  <img src="https://img.shields.io/badge/Languages-English_%2B_Tamil-5B636D?style=flat-square" alt="English and Tamil" />
</p>

---

Upload previous year question papers (**PDF, JPG, PNG** — scanned sheets and phone photos in **English, Tamil, or mixed text**). The app extracts every question word-for-word, groups questions asking the same thing, counts how many **distinct papers** asked each question, ranks what to study first, and exports a clean **separate PDF report** with source proof.

## Download Standalone Android APK

No PC, server, or backend setup needed — runs completely on your Android phone.

| Build | File | Size | Notes |
| --- | --- | --- | --- |
| **v1.0.0 (Debug)** | [`PYQ-Analyzer-v1.0.0.apk`](https://github.com/nivashofficial001-NPK/pyq-analyzer/releases/download/v1.0.0/PYQ-Analyzer-v1.0.0.apk) (also in [`docs/downloads/`](./docs/downloads/PYQ-Analyzer-v1.0.0.apk)) | `8.17 MiB` | Works offline after adding your Gemini API key in **Settings** |

### Install on Android
1. Download [`PYQ-Analyzer-v1.0.0.apk`](https://github.com/nivashofficial001-NPK/pyq-analyzer/releases/download/v1.0.0/PYQ-Analyzer-v1.0.0.apk) on your phone and tap to install (allow **Install unknown apps** when prompted).
2. Open **PYQ Analyzer**, tap the **Settings** gear icon (top right), paste your **Gemini API key**, and tap **Save settings**.
   - Zero API keys are hardcoded inside the APK. Your key stays privately on your device.
3. Tap **+ New subject** → **Scan photo** or **Upload papers** → **Analyze & build PDF** → export **Repeated PDF** or **Full PDF** directly via Android's share/save sheet.

---

## Screenshots (Standalone Android Emulator)

| Subjects Home (Light) | On-Device Settings (Light) | On-Device Settings (Dark) |
| :---: | :---: | :---: |
| <img src="./docs/screenshots/android-home.png" width="240" alt="Subjects home screen light mode" /> | <img src="./docs/screenshots/android-settings.png" width="240" alt="On-device settings screen light mode" /> | <img src="./docs/screenshots/android-dark.png" width="240" alt="On-device settings screen dark mode" /> |

---

## How the Pipeline Works

```mermaid
flowchart LR
  A["Upload PDFs / Photos"] --> B["Extract verbatim<br/>([unclear] flagged)"]
  B --> C["Embed &amp; Pair Judge<br/>(same / related / different)"]
  C --> D["Count in plain code<br/>(distinct papers only)"]
  D --> E["Rank: 50% freq + 25% recency + 25% marks"]
  E --> F["Repeated PDF / Full PDF / CSV"]
```

- **Strict wording:** never invents, completes, or corrects a question.
- **No chain merging:** new questions match the group's representative wording only.
- **Numeric guard:** numerical problems with different values stay `related`, not `same`.
- **Plain-code math:** repeat counts and priority scores are computed deterministically, never guessed by an LLM. `Must study` requires `timesAsked >= 2` when multiple papers are uploaded.
- **Manual control with undo:** merge, split, mark as not important, and undo survive re-analysis.
- **Duplicate protection:** identical SHA-256 files are blocked automatically.

---

## Web App Quick Start

Run locally with Next.js 15 + Drizzle ORM + Node's built-in `node:sqlite`:

```bash
npm install
cp .env.example .env.local
```

Add your key to `.env.local`:

```env
GEMINI_API_KEY=your-key-here
GEMINI_EXTRACT_MODEL=gemini-3.5-flash
GEMINI_JUDGE_MODEL=gemini-3.5-flash-lite
GEMINI_EMBED_MODEL=gemini-embedding-2
```

Start the dev server:

```bash
npm run dev
```

Open **http://localhost:3001** (for Tamil-heavy PDFs, use the web app's **Print** view for optimal Unicode shaping).

### Tests & Verification

```bash
npm run typecheck
npm test
```

Latest verified results:
- `tsc --noEmit`: **0 errors**
- Vitest unit suite: **10/10 passed** (counting, ranking, normalization, duplicate handling)
- Live pair-judge eval (6 tricky pairs incl. Tamil cross-lingual, explain-vs-compare, numeric CRC): **100% precision, 100% recall** (32-pair labelled set in `src/tests/eval/labelled-pairs.ts`)

---

## Rebuild the Android APK

See [`APK_BUILD.md`](./APK_BUILD.md) for local Windows build commands, or run the **Build Android APK** workflow in GitHub Actions.

---

## Project Structure

```text
pyq-analyzer/
├── mobile-shell/          # Standalone offline-capable Capacitor app (IndexedDB + bundled jsPDF)
├── android/               # Native Android project (edge-to-edge safe area insets, Filesystem/Share)
├── src/                   # Next.js 15 App Router web app + API routes + AI pipeline + Vitest tests
├── docs/                  # GitHub Pages landing site, banner SVG, screenshots & downloadable APK
├── .github/workflows/     # CI workflows: standalone APK build + GitHub Pages deploy
├── APK_BUILD.md           # Android APK build & install guide
└── README.md
```

## Privacy & Security

- Local-first: web app stores files in `./data/` (gitignored); Android APK stores papers in on-device IndexedDB.
- No login, telemetry, or analytics.
- Never commit `.env.local`, `data/`, keystores, or API keys.
