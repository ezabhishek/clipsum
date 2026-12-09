# Reverse Engineering Analysis (REA): `https://aivideosummarizer.io/`

**Target URL:** `https://aivideosummarizer.io/`  
**Clean-Room Implementation:** **ClipSum** (`https://clipsum.abhishek.host`)  
**Date:** 2026-12-09

---

## 1. Core Functionality & User Flows

### Primary User Journey (No-Signup MVP)
1. **Landing & Input:**
   - User lands on a clean, light-mode-first workspace with a prominent hero input bar.
   - User pastes a YouTube video URL (supports standard `youtube.com/watch?v=...`, `youtu.be/...`, and `youtube.com/shorts/...` links).
   - User optionally selects **Output Language** (default: `Auto` / match video, or English, Spanish, French, German, Japanese, Hindi, etc.) and **Summary Template / Mode** (e.g., *Standard Executive*, *Detailed Notes*, *Key Takeaways*).
2. **Processing & Loading States:**
   - Clicking **Summarize** validates the URL client-side and dispatches a request to the backend.
   - UI transitions to a structured loading state showing step progress: *Validating URL → Extracting Transcript → Generating AI Summary*.
3. **Structured Output & Result Cards:**
   - **Video Metadata Header:** Video title, channel/author, duration, thumbnail, and source link.
   - **Tabbed / Multi-Section Result View:**
     - **Summary Tab:**
       - *Executive Summary* (concise 1–2 paragraph overview)
       - *Key Takeaways* (bulleted actionable insights)
       - *Timestamped Highlights / Chapters* (clickable or scannable `[MM:SS]` markers with topic summaries)
     - **Transcript Tab:**
       - Full timestamped transcript with search/filter and one-click copy.
4. **Export & Copy Actions:**
   - One-click **Copy Summary** (Markdown/plain text).
   - **Download Export** as `.md` (Markdown) or `.txt` (Plain Text).

---

## 2. UI/UX & Design System

### Observed Architecture & Layout
- **Original Stack:** Nuxt 3 (Vue) + Cloudflare Pages + scoped CSS (`#0f172a` slate-900 text, `#334155` slate-700, `#64748b` slate-500, `#dbe3ef` subtle borders, `#ffffff` cards).
- **Layout Structure:**
  - **Top/Side Navigation:** Clean header with ClipSum branding, quick-reset "New Summary" action, and language/model status indicator.
  - **Hero & Input Bar:** Centered max-width container (`max-w-3xl`) with a high-contrast rounded input bar, paste button, clear button, and primary CTA button.
  - **Result Workspace:** Two-column or tabbed card layout (`max-w-5xl`) separating the video preview/metadata from the structured AI output.
- **Typography & Color Palette:**
  - **Font:** Clean geometric sans-serif (`Inter` / system-ui) with monospace (`JetBrains Mono` / `ui-monospace`) for timestamps.
  - **Palette:**
    - Background: `#f8fafc` (Slate-50)
    - Surface / Cards: `#ffffff` with `1px solid #e2e8f0`
    - Primary Text: `#0f172a` (Slate-900)
    - Muted Text: `#64748b` (Slate-500)
    - Accent / Primary CTA: `#4f46e5` (Indigo-600) with `#4338ca` hover state
- **Responsive Breakpoints:**
  - Mobile-first single-column stack (`< 768px`), expanding to side-by-side metadata + summary cards on desktop (`>= 1024px`).

---

## 3. Technical & API Blueprint

### Clean-Room Stack Selection (ClipSum)
- **Framework:** **Next.js 15 (App Router)** + **TypeScript** + **Tailwind CSS**
- **Runtime:** Node.js 20+ (standalone output for minimal Docker image)
- **AI Provider:** **Google Gemini API** (`@google/genai` / `gemini-2.5-flash`) via `GEMINI_API_KEY` environment variable.
- **Transcript Ingestion:**
  - Primary: YouTube caption/transcript extraction via `youtube-transcript` (with fallback HTML/Innertube caption parsing) + `oembed` metadata fetch for title/thumbnail.
  - Error Handling: Graceful, user-friendly HTTP `400`/`422`/`502` responses for invalid URLs, disabled/missing captions, or upstream API timeouts.
- **API Endpoints:**
  - `GET /api/health` — Returns `200 OK` JSON (`{ status: "ok", timestamp, version }`) for Coolify health checks.
  - `POST /api/summarize` — Accepts `{ url, language, template }`, validates YouTube URL, extracts transcript + metadata, calls Gemini API with structured JSON schema, and returns `{ metadata, summary: { executiveSummary, keyTakeaways, highlights }, transcript }`.

---

## 4. Feature Gap & MVP Scope

| Feature | Original (`aivideosummarizer.io`) | ClipSum v1 (MVP) | Phase 2+ (Future) |
| :--- | :---: | :---: | :---: |
| YouTube URL Summarization | ✅ | ✅ | — |
| Structured Summary (Overview, Takeaways, Timestamps) | ✅ | ✅ | — |
| Full Timestamped Transcript | ✅ | ✅ | — |
| Multi-language Output Selection | ✅ | ✅ | — |
| Copy & Export (`.md`, `.txt`) | ✅ | ✅ | `.docx` / `.pdf` |
| File Upload (MP4/MOV up to 1GB) | ✅ | ❌ (Out of v1 scope) | Whisper / Gemini File API |
| Mind Map Visualization | ✅ | ❌ (Out of v1 scope) | Mermaid / Interactive Canvas |
| Auth (Google OAuth), Billing & History | ✅ | ❌ (No-signup v1) | NextAuth + Postgres/SQLite |
