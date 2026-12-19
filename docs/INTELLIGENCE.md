# VeloAnalytics Intelligence & Infrastructure Documentation

## Overview

VeloAnalytics integrates a context-aware AI Coaching engine designed to act as a clinical-grade multisport and endurance sports scientist. Rather than offering generic chat replies, **Velo Coach** receives your real performance telemetry, rolling training blocks, physiological readiness, and your structured **Multisport Coaching Context ("Sport CV")**.

---

## 1. Secret Management (The Waterfall Strategy)

VeloAnalytics utilizes a multi-layered priority system for managing API keys (Gemini, Google Maps, OpenWeatherMap, etc.). This ensures maximum flexibility for both hosted (Vercel) and local (Tauri/Dev) environments.

### Priority 1: Settings Panel (Local Storage)
- **Location:** Settings > Intelligence Tab (AI & Google Maps keys) and Settings > General Tab (OpenWeatherMap key)
- **Behavior:** Any key pasted here takes absolute precedence (**BYOK** - Bring Your Own Key).
- **Security:** Keys are stored strictly within the user's browser `localStorage`. They are never sent to our servers.

### Priority 2: Environment Variables (.env / Vercel Dashboard)
- **Fallback:** If the Settings Panel field is empty, the app falls back to build-time environment variables.
- **Vite Prefixes:**
  - `VITE_GEMINI_API_KEY`
  - `VITE_OPENAI_API_KEY`
  - `VITE_ANTHROPIC_API_KEY`
  - `VITE_GROQ_API_KEY`
  - `VITE_GOOGLE_MAPS_API_KEY`
  - `VITE_OPENWEATHERMAP_API_KEY`

---

## 2. AI Providers & "Bring Your Own Key" (BYOK)

VeloAnalytics does not charge for AI access. Instead, we use the BYOK model to give you total control over costs, privacy, and model quality.

### Cloud Providers (Online)
- **Google Gemini:** Optimized for speed and large context windows. Best for daily summaries and deep training-block synthesis (Default: `gemini-3.8-flash`).
- **OpenAI (GPT-4o):** Exceptional reasoning and clinical analysis (Default: `gpt-4o`).
- **Anthropic (Claude 3.5):** Highly nuanced coaching personas and data interpretation (Default: `claude-3-5-sonnet-20240620`).
- **Groq:** High-performance inference for Llama and other open models. Optimized for near-instant responses (Default: `llama-3.3-70b-versatile`).

### Local & Native OS Providers (Offline / Private)
- **Apple FM (macOS Only — `fm serve`):** Connects Velo Coach directly to Apple's built-in Foundation Models CLI (`http://127.0.0.1:1976`) on Apple Silicon Macs running macOS 27 or later—with zero API keys or separate model weights to download. Supports both **`system`** (`AFM 3 Core`, on-device, offline, ~4K token context, unlimited) and **`pcc`** (`AFM 3 Cloud`, Apple Private Cloud Compute, ~32K token context, online with Apple account quotas).
- **oMLX (Apple Silicon MLX):** Native Apple Silicon local inference server (`http://127.0.0.1:8000`, default model `mlx-community/gemma-3-4b-it-4bit`) with continuous KV prefix caching, OpenAI-compatible `/v1/chat/completions` streaming, and optional Bearer API key support.
- **Ollama / LM Studio:** Run local models entirely on your own hardware using OpenAI-compatible endpoints (`http://127.0.0.1:11434` / `gemma3:4b` for Ollama, `http://127.0.0.1:1234` / `phi-4-mini-instruct` for LM Studio).
- **Native Tauri Loopback Transport:** Inside the Tauri desktop app, local AI calls (`Apple FM`, `oMLX`, `Ollama`, `LM Studio`) execute through Rust (`@tauri-apps/plugin-http`) rather than WebView `fetch()`, eliminating browser `Origin` and `Sec-Fetch-Site` headers so strict loopback servers (including `fm serve`) never return `403 Cross-site requests are not allowed`.
- **Cost:** Forever free for local models (`Apple FM system`, `oMLX`, `Ollama`, `LM Studio`); `Apple FM pcc` uses your existing Apple Intelligence / Private Cloud Compute allocation.

---

### Apple Foundation Models (`Apple FM` — macOS Only)

VeloAnalytics includes first-class support for Apple's Foundation Models CLI (`/usr/bin/fm`) directly inside **Settings > Intelligence > AI Provider > Apple FM**.

#### System Requirements
- **Operating System:** macOS 27 or later.
- **Hardware:** Apple Silicon Mac (`M1` or newer) with **Apple Intelligence** enabled in macOS System Settings.
- **Recommended Runtime:** **VeloAnalytics macOS Desktop (Tauri)** app (recommended because native Rust HTTP connects directly to `http://127.0.0.1:1976` without triggering `fm serve`'s browser cross-site block).

#### Features & Benefits
- **Zero Setup & Zero API Keys:** Uses the Apple Intelligence foundation models already built into macOS (`AFM 3 Core` / `AFM 3 Cloud`) without downloading multi-gigabyte GGUF/MLX weights or managing vendor billing.
- **Two Selectable Targets in Settings:**
  - **`system` (On-Device / Offline):** Runs 100% locally on Apple Silicon unified memory with unlimited usage, zero internet requirement, and a strict 4,096-token transcript limit. Velo Coach automatically enables **Compact Context Mode** when `system` is selected (minified JSON, 3-day wellness trend slice, 5 recent rides while preserving full pre-computed 7-day and 28-day block rollups, and a sliding 4-message conversation window) so you do not have to lower your Lookback setting manually. Best paired with the **Local Analyst (8GB)** prompt preset.
  - **`pcc` (Private Cloud Compute):** Routes heavier coaching synthesis to Apple's encrypted Private Cloud Compute servers (~32K token context with full 28-day wellness trends and 40-ride history) without sending data to third-party AI vendors. Subject to active internet connectivity and Apple's daily usage limits. Best paired with the **Cloud Senior Coach** prompt preset.
- **Full Velo Coach Parity:** Supports real-time token streaming, **Stop Generating** cancellation, **Voice Input / Auto-Speak**, and pre-computed `trainingBlock7Days` / `trainingBlock28Days` rollups.

#### Step-by-Step Setup (`fm serve`)
1. Open **Terminal.app** on your Mac and verify which Apple Foundation Models are active on your system:
   ```bash
   fm models
   ```
   Confirm `system (AFM 3 Core)` (and optionally `pcc (AFM 3 Cloud)`) shows a checkmark.
2. Start Apple's local OpenAI-compatible server:
   ```bash
   fm serve
   ```
   This binds to `http://127.0.0.1:1976` by default. Keep this Terminal window running while chatting with Velo Coach.
3. Open the **VeloAnalytics macOS Desktop** app and go to **Settings > Intelligence > AI Provider**.
4. Select **Apple FM**.
5. Confirm **Local Server URL** is `http://127.0.0.1:1976` and choose **`system (On-Device)`** or **`pcc (Apple Cloud)`** under **Apple FM Target** (or type a custom model ID under **Local Model ID**).
6. Match your **Coach Persona** preset to your chosen target (`Local Analyst (8GB)` for `system`, or `Cloud Senior Coach` for `pcc`).

> **Note:** Apple's `fm serve` intentionally rejects cross-site browser requests (`HTTP 403`) because it runs without authentication on loopback. The VeloAnalytics **Tauri macOS Desktop** app bypasses this cleanly via Rust `@tauri-apps/plugin-http`. If you run VeloAnalytics in a standard web browser (Safari/Chrome) against `fm serve`, place a local reverse proxy on loopback (e.g., `127.0.0.1:1977` -> `127.0.0.1:1976`) that answers `OPTIONS` preflights and strips `Origin`, `Referer`, and `Sec-Fetch-*` headers.

#### Apple FM vs. Siri Integration in VeloAnalytics
- **Siri (`Settings > Intelligence > Apple Intelligence & Siri`):** Reads a compact local snapshot (`siri_snapshot.json`) via Swift `VeloAppIntents` to give <50 ms spoken or Spotlight readouts for fixed phrases (such as *"What is my Velo Readiness?"* or *"What was my last ride?"*). It does not perform open-ended LLM reasoning.
- **Apple FM (`AI Provider: Apple FM`):** Connects Velo Coach's interactive chat drawer to Apple's `system` or `pcc` LLMs over your full physiological telemetry JSON, enabling open-ended coaching analysis and follow-up Q&A.

---

### Per-Provider Coach Personas, User-Editable Presets & Multisport "Sport CV"

- **Independent Prompts per Provider:** System prompts in **Settings > Intelligence > Coach Persona** are stored separately for each of the 8 providers (`providerPrompts`). Switching between a compact on-device model (`Apple FM system`, `oMLX`, `Ollama`, `LM Studio`) and a cloud API (`Gemini`, `OpenAI`, `Anthropic`, `Groq`) automatically switches to that provider's tailored prompt.
- **Multisport Coaching Context ("Sport CV"):** Configured directly under **Settings > Intelligence > Multisport Coaching Context**. Acts as a persistent athletic Sport CV injected into every coaching prompt—no manual prompt rewriting per sport needed:
  - **Primary Sports:** Toggle which sports define your athletic focus (`Cycling`, `XC Skiing`, `Running`, `Swimming`, `Strength`, `Rowing`, `Hiking`, `Cross-Train`).
  - **Strength Training Goal:** Specify *why* you lift weights (`Cyclist Injury Resilience & Durability`, `Maximal Force & Sprint Power`, `Hypertrophy & Muscle Mass`, `General Fitness & Longevity`, or `Rehab / Mobility`).
  - **Current Training Phase:** Declare `Base / Aerobic Build`, `Build / Specific Intensity`, `Peak / Race Taper`, `Recovery / Deload`, or `Off-Season / Hypertrophy`.
  - **Athlete Goals & Sport Context Notes:** Optional freeform notes (e.g., target races, knee history, winter XC ski transition goals) automatically included inside `coachingProfile`.
- **Upgraded v2.0 Starter Defaults:**
  - **Local Analyst (8GB)** (default for `Apple FM`, `oMLX`, `Ollama`, `LM Studio`): Strict zero-math multisport translator anchored on `coachingProfile` and pre-computed JSON fields (`trainingBlock7Days`, `trainingBlock28Days`, `athleteCurrentState.readiness`, `athleteCurrentState.performance`, and `activityContext`).
  - **Cloud Senior Coach** (default for `Google Gemini`, `OpenAI`, `Anthropic`, `Groq`, and recommended when switching `Apple FM` to `pcc`): Multi-week multisport synthesis evaluating cross-sport endurance/strength balance, `coachingProfile` alignment, session execution, and 24–48h guidance.
  - **Classic Clinical:** Concise all-purpose VeloAnalytics coaching persona.
- **Fully User-Editable:** Select any preset from the scrollable capsule strip, edit text directly in place, and click **Update Preset** to persist changes back to the preset—or **Rename**, **Save As** to create new custom presets, **Restore** built-in defaults, **Delete** custom presets, or **Reset Default** for the active provider. All per-provider prompts, custom presets, and your Sport CV export and import atomically in Config JSON backups.

### Real-Time Token Streaming & KV Cache Alignment
- **Universal Token Streaming:** Velo Coach streams responses live token-by-token across all 8 providers (`Apple FM`, `oMLX`, `Ollama`, `LM Studio`, `Google Gemini`, `OpenAI`, `Anthropic`, and `Groq`) via `streamCoachResponse()` (organized under `src/services/intelligence/` into `rustLoopbackTransport.ts`, `strengthCoachAnalysis.ts`, `coachContextBuilder.ts`, and `providerStreams.ts`).
  - **Gemini:** Uses `ai.models.generateContentStream()` from `@google/genai`.
  - **Anthropic:** Parses Server-Sent Events (`content_block_delta` / `text_delta`).
  - **OpenAI, Groq, Apple FM, oMLX, Ollama & LM Studio:** Stream OpenAI-compatible SSE (`stream: true`) via native Rust HTTP in Tauri desktop or `fetch()` in browsers, with automatic JSON fallback if a local server returns a single payload.
- **Interrupt / Stop Support:** Click the red Stop button in the Velo Coach input bar at any time to abort an active stream cleanly via `AbortController` while preserving partial output.
- **KV Prefix Cache Placement:** Structured athlete JSON context is placed in the `system` instruction rather than repeated inside the final user message, allowing local engines like **oMLX** to reuse KV prefix caches across multi-turn coaching follow-ups.

---

## 3. Data Access & Privacy

The Velo Coach is built on a **Zero-Storage** architecture.

### What the AI can see:

When you send a message, the app bundle provides the AI with a dense, **structured JSON physiological context**:

1. **Multisport Coaching Profile (`coachingProfile` / "Sport CV"):** Your configured `primarySports`, `strengthGoal`, `trainingPhase`, and optional `athleteNotes`.
2. **Thresholds:** Your established **Critical Power (`CP`)**, **W' Balance (`W'bal`)**, Threshold Run Pace, Critical Swim Speed (`CSS`), Max HR, and Resting HR.
3. **Sport-Adaptive Activity Metrics:**
  - **Cycling:** `xPower`, `Relative Intensity (RI)`, `BikeScore™`, `Work (KJ)`, `Efficiency Factor (EF)`, `Aerobic Decoupling (Pw:HR)`, Distance, Ascent, and Power/HR/Cadence/Speed averages.
  - **XC Skiing, Running, Swimming & Cardio:** Open-science load (`HRSS`, `PaceLoad`, or `sRPE`), implied `RI`, Speed (`KM/H`), Pace (`MIN/KM` or `MIN/100M`), Heart Rate, Ascent, `EF`, and `Pa:HR` decoupling—with zero-valued cycling fields (`xPower: 0`, `workKJ: 0`) cleanly omitted.
  - **Strength & Sets:** Total Tonnage (`KG` / `LBS`), active sets & reps, Session RPE (`1–10`), `sRPE` or `HRSS` load, top exercises, and movement-pattern balance (`lowerCompound`, `upperPull`, `upperPush`, `coreStability`, `conditioning`).
4. **Wellness & Recovery Trends:**
  - **Sleep Sequence:** Multi-day history of sleep scores, quality, duration, resting heart rate, pulse oximetry (SpO₂), and respiration rate from Garmin Connect sync or CSV exports.
  - **HRV Sequence:** Multi-day history of overnight HRV vs. your personal baseline bounds.
  - **Velo Readiness (`VRS`):** The complete breakdown of the 5-in-1 composite readiness score, including active penalties (Sleep Debt, ACWR spikes, autonomic saturation).
5. **Fitness Trends (PMC):** Your current `LTS` (Fitness), `STS` (Fatigue), and `SB` (Form / Freshness, `SB = LTS - STS`), plus a 14-day projection.
6. **Pre-Computed Training Blocks (`trainingBlock7Days` & `trainingBlock28Days`):** Rolling 7-day and 28-day multisport summaries (`totalActivities`, `totalKm`, `totalHours`, `totalTrainingLoad`, `totalAscentMeters`, `totalWorkKJ`, `sportBreakdown`) plus pre-computed 28-day weekly averages (`weeklyAvgKm`, `weeklyAvgHours`, `weeklyAvgLoad`) so local models require zero arithmetic.
7. **Historical Library:** A reverse-chronological index of up to 40 recent multisport sessions (Name, Sport, Date, FileName, Load, and Source).

### Security Model:
- **Local Processing:** All data parsing happens in your browser/app. No VeloAnalytics server ever sees your files.
- **Direct-to-Vendor:** Your API keys are used to talk directly to Google/OpenAI/Anthropic/Groq from your browser.
- **Local-First Option:** If using a Local LLM provider (`Apple FM system`, `oMLX`, `Ollama`, or `LM Studio`), telemetry never leaves your computer (`Apple FM pcc` uses Apple's encrypted Private Cloud Compute).
- **GitHub Safety:** The code is architected to never store hardcoded keys. User-provided keys stay in `localStorage`. Environment variables (like `.env`) are excluded from version control via `.gitignore`, ensuring no secrets are accidentally pushed to GitHub.

---

## 4. Intelligent File Search & Synergy

The coach understands your naming conventions and historical data.
1. **Filter by Metric:** You can search your library for specific values like "BikeScore 150" or "280W" in the History Panel.
2. **Date/File Verification:** Quickly isolate a ride by its naming convention (e.g., `2026_04_13`).
3. **Targeted Queries:** Once filtered, you can ask the coach: *"Analyze my MyWhoosh ride from the 13th that had 120 BikeScore."*

---

## 5. Environment & Platform Portability

### Web (Vercel / Standard Browser)
- **State:** Persistent across sessions via `localStorage`.
- **Behavior:** If you clear your browser cache/site data, your keys and history will be lost unless you have exported a backup.
- **Key Protection:** Use your hosting provider's (e.g., Vercel) dashboard to manage fallback environment variables.

### Desktop (Tauri / Standalone)
- **State:** Persistent. Tauri manages the webview's storage consistently.
- **Build Fallbacks:** If building a redistribution binary, you can include a `.env` file at the root. Vite will bake these into the app as Priority 2 fallbacks.
- **User Priority:** Even in the desktop binary, a user can override the built-in keys via the Settings > Intelligence panel.

---

## 6. Maintenance & Portability

### Export / Import Settings

- **Functionality:** Found in Settings > Maintenance under "Data Portability".
- **Two-Tier Portability Architecture:**
  - **Config Bundle (`Download Config`):** Captures application configuration, secret API keys (AI, Garmin, Maps, Weather), per-provider Coach Personas, editable prompt presets, Multisport Coaching Context (`multisportCoaching`), `pmcIncludedSports`, `multisportThresholds`, `strengthTemplates`, Garmin sync rules, physiological thresholds, and equipment profiles into `veloanalytics_config_backup_YYYY-MM-DD.json` (`v2.3.0`).
  - **FIT Files Archive (`Export .FIT Archive (ZIP)`):** Extracts all raw `.FIT` files directly from IndexedDB, compresses them in memory via `fflate`, and downloads `veloanalytics_fit_archive_YYYY-MM-DD.zip`.
  - **Content & Signature Deduplication:** Uses byte content fingerprinting and session timestamps (`startTime`, duration, distance) during export to eliminate duplicate files and prevent spurious `_2.FIT` suffixes.
- **Clean Migration Flow:**
  - Step 1: Import the Config JSON in Settings > Maintenance to restore all settings, thresholds, and API keys atomically.
  - Step 2: Drag and drop the `.FIT` ZIP archive directly into the application dropzone. The background processor decompresses the archive in memory via `unzipSync()`, runs batch Web Worker parsing with idempotent deduplication, and populates IndexedDB with full second-by-second telemetry, maps, and intervals.

### Garmin Wellness Data Ingestion (Sleep & HRV)
- **Functionality:** Found in Settings > Maintenance under "Wellness Data (Garmin Exports)".
- **Supported Timeframes:** 1 Day, 7 Days, 4 Weeks, and 1 Year (weekly aggregates).
- **Automatic Sniffing:** Automatically determines whether an uploaded CSV is a single-day vertical file, a continuous daily table, or a weekly macro aggregate.
- **Non-Destructive Multi-File Merging:** Users can upload a 1-year historical baseline followed by 7-day or 1-day detailed exports; VeloAnalytics deduplicates by date and merges high-resolution variables (such as SpO₂ and Respiration Rate) into existing daily entries without erasing them.

### Export Internal AI Context (JSON)
- **Functionality:** Found in the Intelligence Drawer (AI Chat) via the **Download** icon.
- **Purpose:** Downloads the exact structured JSON object that is sent to the Velo Coach.
- **Use Case:** Debugging AI responses, analyzing your own data trends with external tools, or "warm-starting" a conversation on another platform using the same physiological state.

---

## 7. Apple Intelligence, Siri & Spotlight Integration (macOS)

VeloAnalytics provides deep native integration with macOS Apple Intelligence, Siri Voice, Type to Siri, Spotlight Search, and the Apple Shortcuts ecosystem.

### Supported Query Formats (Voice or Typed)
- **"What is my Velo Readiness?"** — Returns today's Readiness Score (out of 100), Recovery Status, and overnight metrics.
- **"What was my last ride in Velo?"** — Returns date, distance, xPower, and BikeScore™ of your most recent workout.
- **"How much did I ride this week in Velo?"** — Computes rolling 7-day total distance, duration hours, and BikeScore™.
- **"Check my 28-day training load in Velo"** — Returns rolling 4-week total rides, mileage, and chronic BikeScore™ dose.
- **"Check my Stress Balance in Velo"** — Returns current Stress Balance (SB / Form), Short Term Stress (STS / Fatigue), and Long Term Stress (LTS / Fitness).
- **"Ask Velo Coach [query]"** — Automatically launches VeloAnalytics directly into the AI Coach assistant with context loaded.
- **Spotlight Search (`Cmd + Space`)** — Type `velo readiness` or `velo coach` into macOS Spotlight to view quick action cards.

### Setup & Architecture
- **Web App (Browser):** Go to **Settings > Platforms** (or **Settings > Intelligence > Apple Intelligence & Siri**) to export or copy ready-to-use Apple Shortcut JSON definitions.
- **Tauri Desktop:** Native Swift `AppIntents` and `AppShortcutsProvider` are located in `/native-macos/VeloAppIntents.swift` and communicate with Tauri via local file caches with zero cloud latency.

---

## 8. Voice & Verbal Coaching Interaction

VeloAnalytics features bidirectional voice interaction directly inside the Velo Coach sliding drawer, allowing athletes to ask questions hands-free and listen to synthesized verbal insights.

### Architecture & Privacy
- **Web Speech API:** Utilizes browser-native `SpeechRecognition` (for voice-to-text input) and `SpeechSynthesis` (for text-to-speech verbal playback).
- **Universal Provider Parity:** The speech layer operates independently of the LLM inference engine. Spoken voice input and audio readout work identically across all cloud AI providers (Google Gemini, OpenAI, Anthropic, Groq) and local offline instances (Apple FM, oMLX, Ollama, LM Studio).
- **Zero Extra Cost & Zero Cloud Latency:** Operates entirely on the client device without requiring external speech API subscriptions (such as Whisper or ElevenLabs). Raw voice audio never leaves the browser.
- **Cycling Science Pronunciation Engine:** Automatic text sanitization converts cycling metric notations (`xPower: 285W`, `RI: 0.95`, `BikeScore: 120`, `Pw:HR: 3.2%`, `W'bal: 14.5 kJ`) into natural, intelligible spoken sentences.

### How to Use
- **Voice Questioning:** Click the microphone icon in the chat input bar (or tap while on mobile). Speak your question. Your speech appears live in the input field. Click Send (or press Enter) to submit.
- **On-Demand Read Aloud:** Click the speaker icon on any assistant message bubble to hear the coach's clinical analysis read aloud. Click the stop button at any time to pause or cancel speech.
- **Auto-Speak Mode:** Toggle **Voice: Auto** in the drawer header or **Auto-Speak Verbal Insights** in **Settings > Intelligence** to have every coach response read aloud automatically once the streamed text response finishes.

---

## 9. FAQs

**Q: How do I use voice input and verbal feedback with Velo Coach?**  
A: Open Velo Coach and click the microphone icon in the input field to speak your question. Click the speaker icon on any response to hear it read aloud, or turn on the "Voice: Auto" toggle in the header for hands-free auto-speak.

**Q: Does voice interaction work when using local models like Apple FM, oMLX, Ollama, or LM Studio?**  
A: Yes! Because voice synthesis and recognition run natively via the Web Speech API, voice works with 100% parity across all models, online or offline. When Auto-Speak is enabled, Velo Coach streams the text response live and starts reading aloud cleanly once generation completes.

**Q: Does Velo Coach stream responses token-by-token?**  
A: Yes. All 8 AI providers (Apple FM, oMLX, Ollama, LM Studio, Gemini, OpenAI, Anthropic, and Groq) stream tokens in real time into the chat drawer, with a red Stop button to cancel long generations at any point.

**Q: How do I set up Apple FM (macOS Foundation Models)?**  
A: On an Apple Silicon Mac running macOS 27+ with Apple Intelligence enabled, run `fm serve` in Terminal (`http://127.0.0.1:1976`), then select **Apple FM** in **Settings > Intelligence** inside the VeloAnalytics macOS Desktop app. Choose **`system`** (`AFM 3 Core`, offline, 4,096-token limit with automatic Compact Context Mode) paired with **Local Analyst (8GB)**, or **`pcc`** (`AFM 3 Cloud`, Apple Private Cloud Compute, ~32K full-context window) paired with **Cloud Senior Coach**.

**Q: How do I configure oMLX on Apple Silicon?**  
A: Start your oMLX server locally (default `http://127.0.0.1:8000`), select **oMLX** under **Settings > Intelligence > AI Provider**, enter your loaded MLX model ID (and optional API key if authentication is enabled in oMLX). Native macOS Tauri desktop builds connect directly over Rust loopback; deployed HTTPS web browsers require CORS enabled in oMLX.

**Q: How do I use Siri, Type to Siri, and Spotlight with VeloAnalytics?**  
A: Use your voice or press `Command + Spacebar` (`Cmd + Space`) to type to Siri or search in Spotlight: "What is my Velo Readiness?", "What was my last ride?", or "Ask Velo Coach".

**Q: Does Siri work if I type instead of using my voice?**  
A: Yes. Apple unifies typing and voice Siri under the same AppIntents framework. Simply press `Cmd + Space` and type your query.

**Q: How do I set up External API Keys (Maps/Weather)?**  
A: Paste your **OpenWeatherMap** key into **Settings > General** and your **Google Maps** key into **Settings > Intelligence**. If empty, the app falls back to build-time environment variables in your `.env` or Vercel dashboard.

**Q: Is my data used to train models?**  
A: If using Cloud Providers (OpenAI/Google), they may use data according to their API Terms of Service (usually API data is *not* used for training). If using Local Providers (`Apple FM system`, `oMLX`, `Ollama`, `LM Studio`), training is impossible as data remains offline.

**Q: Why does the coach sometimes get math wrong?**  
A: Smaller local LLMs can struggle with arithmetic. VeloAnalytics mitigates this by **pre-calculating** every metric (`xPower`, `BikeScore`, `EF`, `Velo Readiness`, and rolling `trainingBlock7Days` / `trainingBlock28Days` volume rollups including weekly averages) and passing them as a **structured JSON schema**. Paired with the **Local Analyst (8GB)** preset, models act as zero-math narrative translators rather than guessing from raw streams.

**Q: What is "Velo Experimental Readiness"?**  
A: It is an opt-in algorithm that calculates physiological readiness using a multi-factor weighting (Sleep, HRV, Recovery, Load) and penalty logic. See the Methodology document for the full formula.

**Q: How do I customize or switch Coach Personas between local and cloud AI models?**  
A: Open **Settings > Intelligence > Coach Persona**. System prompts are stored **independently per AI provider** (`Apple FM`, `oMLX`, `Ollama`, `LM Studio`, `Gemini`, `OpenAI`, `Anthropic`, `Groq`), defaulting to **Local Analyst (8GB)** for local servers and **Cloud Senior Coach** for cloud APIs. Every preset is fully user-editable: tweak text directly, click **Update Preset** to save edits back to a preset, **Rename**, or **Save As** to create custom presets for specific models—all included in your Config JSON backup.

**Q: Do I need separate prompts for XC skiing or strength training?**  
A: No. Configure your **Multisport Coaching Context ("Sport CV")** once under **Settings > Intelligence** (Primary Sports, Strength Training Goal, Training Phase, and optional Athlete Notes). Velo Coach automatically includes your Sport CV alongside sport-specific telemetry (`BikeScore™`, `HRSS`, `Pa:HR`, strength tonnage & movement-pattern distribution) and adapts its reasoning automatically across cycling, XC skiing, running, swimming, and strength.
