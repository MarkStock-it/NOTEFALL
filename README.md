# NoteFall

NoteFall is a free, visual piano learning studio supporting **UN SDG 4 (Quality Education)** and **UN SDG 10 (Reduced Inequalities)**. Learners pick their skill level and musical tastes, get a personalized 5-song playlist ordered from easiest to hardest, slow songs down without changing pitch, loop tricky measures, and chat with a beginner-friendly AI piano tutor.

## Prerequisites

- Node.js 18+
- npm 9+
- A Gemini API key (`GEMINI_API_KEY`) for AI playlist generation and tutor chat (falls back to a default difficulty-sorted playlist if unavailable).

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file in the project root (copy from `.env.example`):

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
PORT=3000
```

## Running the App

### Development (Express API + Vite HMR/SPA middleware on port 3000)

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Production Build & Start

```bash
npm run build
NODE_ENV=production npm start
```

### Static Preview on GitHub Pages

A GitHub Actions workflow is included at `.github/workflows/deploy.yml`. To publish the static visualizer, catalog, fallback playlist, and song creator on GitHub Pages:

1. Push the repository to GitHub (`main` branch).
2. In your GitHub repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Wait for the **Deploy NoteFall to GitHub Pages** workflow to finish (AI Tutor and live Gemini playlist generation require a Node.js host with `GEMINI_API_KEY`).

## Architecture Overview

- **Backend (`/server` + `server.js`)**
  - `/server/data/catalog.js` — 10 simplified public-domain piano pieces (20–40s each)
  - `/server/services/gemini.js` — Server-side `@google/genai` integration (`gemini-4-hydrogen`) with structured JSON output and automatic fallback
  - `/server/services/logger.js` — Appends all Gemini calls to `/server/logs/ai-prompts.jsonl`
  - `/server/middleware/rateLimit.js` — Per-IP rate limit (10 requests/minute) on `/api/playlist` and `/api/tutor`
  - `/server/controllers/*` & `/server/routes/api.js` — REST endpoints (`GET /api/catalog`, `GET /api/songs/:id`, `POST /api/playlist`, `POST /api/tutor`, `GET /api/logs`)
- **Frontend (`/src`)**
  - `/` — Pick-Your-Taste home screen & UN SDG about blurb
  - `/playlist` — 5-song personalized playlist cards (cached in `localStorage`)
  - `/player` — Stage 1 Synthesia-style falling-notes visualizer + Tone.js 88-key piano + Focus Tip + Previous/Next + collapsible Piano Tutor chat
  - `/create` — Interactive piano roll song creator
  - `/logs` — Read-only viewer for `/server/logs/ai-prompts.jsonl`
