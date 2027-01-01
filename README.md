# VeloAnalytics

> **High-Performance Multisport & Cycling Analytics & Physiological Modeling**  
> A standalone, local-first engine for high-resolution `.FIT` file analysis, W' Balance (W'bal) modeling, open-science multisport training load, XC skiing, strength & sets tracking, and AI coaching.

[Visit Landing Page](https://NordicFlyer1.github.io/VeloAnalytics/) • [Releases & Downloads](https://github.com/NordicFlyer1/VeloAnalytics/releases) • [Source-Available License](LICENSE)

---

## Overview

VeloAnalytics is a high-precision, local-first multisport and cycling analysis suite built for athletes and performance practitioners who demand mathematical transparency and complete data sovereignty.

- **100% Local & Private:** All `.FIT` file parsing, mathematical recalculations, and database records remain exclusively on your device. Telemetry is processed locally and never transmitted to external servers.
- **Open-Science Multisport Training Load:** Unified 100 pts/hr threshold scaling across every sport—**BikeScore™** (cycling power), **PaceLoad** (running Minetti GAP & swimming CSS³), **HRSS** (Banister HR-Reserve TRIMP for XC skiing & cardio), and **sRPE** (Foster CR-10 for strength & Quick-Log)—with adaptive per-sport filtering across PMC, Training Load, and Volume Trends.
- **XC Skiing & Strength & Sets:** Native Garmin/FIT cross-country ski detection (`XC SKI` speed + pace, `HRSS`, `Pa:HR` decoupling), plus a Garmin-aligned Strength & Sets editor with sequential active set numbering, conditional `Time` & `Rest` telemetry, total tonnage, `1–10` CR-10 Session RPE, and `+` Quick-Log templates.
- **W' Balance & Anaerobic Battery:** Dynamic recovery and expenditure tracking modeled on Critical Power (`CP`) and Skiba mathematical equations with fatigue non-stationarity adjustments.
- **Interactive Telemetry Zoom, Power Curve &amp; Longitudinal Trends:** Drag-to-zoom synchronized chart slices with live **Interval Slice Summary** telemetry, longitudinal **Efficiency (`EF` / `Pw:HR`)** &amp; **Weekly/Monthly Time-in-Zone** distributions, and **Seasonal Peak Power (`1M` / `5M` / `20M` / `CP`)** tracking.
- **Biomechanics, Quadrant Analysis &amp; Climb `VAM`:** Dual-sided Cycling Dynamics timelines and 360° crank dials (`L/R Balance`, `PCO`, `PP`, `PPP`, `TE`, `PS`), plus power-meter Torque-Cadence Quadrant analysis (`N·M` vs. `RPM`) and sustained climb `VAM` (`M/H` &amp; `W/KG`).
- **Velo Coach & Multisport Coaching Context ("Sport CV"):** Context-aware coaching across local (`Apple FM`, `oMLX`, `Ollama`, `LM Studio`) and cloud (`Gemini`, `OpenAI`, `Anthropic`, `Groq`) providers, enriched with your primary sports, strength training goal, training phase, movement-pattern summaries, and custom athlete notes.
- **Interactive Route Telemetry, Morning Briefing & Wellness:** Synchronized cross-scrubbing between power/pace, altitude, cadence, and GPS tracks alongside Garmin Connect sync for multisport `.FIT` files, deterministic offline **Morning Briefing** (`Readiness`, `Sleep`, `HRV`, `ACWR`, 7-day zone polarization), `VRS` vs. `Form (SB)` recovery overlay, SpO₂, respiration rate, and a collision-free **58-color metric palette**.
- **Native Desktop & Web:** Available as a standalone native desktop application for macOS (Apple Silicon & Intel), Windows, and Linux (x64 & ARM64) via Tauri v2, as well as a client-side web application.

---

## Downloads

Native desktop packages and installers are available directly from the repository's releases:

[Download Desktop Releases](https://github.com/NordicFlyer1/VeloAnalytics/releases)

---

## Documentation & Guides

- [Landing Page](https://NordicFlyer1.github.io/VeloAnalytics/)
- [Physiological Methodology & Formulae](docs/METHODOLOGY.md)
- [Garmin Connect Setup Guide](docs/GARMIN_CONNECT_SETUP.md)
- [Vercel Deployment Guide](docs/DEPLOY_VERCEL.md)
- [Desktop Installation Guide (macOS, Windows, Linux)](docs/DESKTOP_INSTALL.md)
- [macOS Desktop & Gatekeeper Guide](docs/MACOS_INSTALL.md)
- [Local Build Guide (Tauri & Rust)](docs/LOCAL_BUILD.md)
- [Intelligence & Siri Setup Guide](docs/INTELLIGENCE.md)
- [macOS Native Siri & AppIntents Relay](native-macos/STEP-BY-STEP-GUIDE.md)

---

## What's New

<details open>
<summary><strong>v2.6.0</strong> — Centered Icon Toolbar, Auto-Hide Slider, Dockable Sidebars, Uniform Focus &amp; Auto-Discover CP/W'</summary>

<br>

- **Centered Icon-Only Header &amp; Auto-Hiding Top Slider:** Pinned the `VELOANALYTICS` brand permanently left, removed the header `Watts` input, and unified all controls into one centered icon-only capsule with instant glassmorphic hover tooltips mirroring docked sidebar widths (`Navigation`, `Data Input`, `Workspace`). Added a desktop `Pin / Auto-Hide Toolbar` slider (`header_autohide`) with a centered top-edge grab handle, `260ms` grace close delay, keyboard focus reveal, and lock-open during Upload or Garmin Sync.
- **Dockable Sidebars &amp; Responsive `@container` KPIs:** Added persistent `Pin` docking for **Activity History** (left, `280px` / `300px`) and **Velo Coach** (right, `320px` / `350px`) — one sidebar at `≥1280px` (`xl`), both simultaneously at `≥1536px` (`2xl`) — stretching full height when the top toolbar is hidden. Upgraded `SummaryCards` and `RecoveryAnalysis` KPI strips to Tailwind v4 `@container` queries with tighter balanced `PanelFrame` padding.
- **Unified Focus Mode (`Activity Map` + Dialogs + Nested Scaling):** Wrapped `ActivityMap` in `PanelFrame` (syncing header `Focus / Exit` with its floating expand button), added `DialogFocusButton` / `useDialogFullscreen` to `Settings`, `Help`, `Garmin Sync`, `History`, and `Velo Coach`, and polished chart flex scaling and centered nested sub-panel layouts across `Morning Briefing`, `Activity Overview`, `Activity Details`, `PMC`, `Sleep`, `Health`, `Metric Analysis`, and `W' Balance`.
- **Auto-Discover `CP` &amp; `W'` (`Settings → General`):** Added one-click 2-parameter linear regression discovery (`W = CP × t + W'`) across trailing `90D` / `All-Time` cycling `powerCurve` peaks (`[60, 180, 300, 600, 1200]s`) plus the active ride, complete with `R²` fit quality and safeguards (`n ≥ 3`, `CP > 50 W`, `W' ≥ 1,000 J`). Fixed the misleading `Manual W' Override` label from `KJ` to `J` with a live `(XX.X KJ)` helper readout (zero storage or math changes).
- **Version Lock &amp; Docs Sync:** Updated `package.json`, `package-lock.json`, Tauri v2 manifests (`tauri.conf.json`, `Cargo.toml`), `AboutModal`, `useSharedSettings.ts`, `faqData.ts`, `FAQSection.tsx`, `inAppMethodology.md`, `AGENTS.md`, `docs/METHODOLOGY.md`, `docs/INTELLIGENCE.md`, and `docs/LOCAL_BUILD.md` to **v2.6.0**.

</details>

<details>
<summary><strong>v2.5.0</strong> — Full-Screen Panel Focus Mode &amp; Strict OS/Runtime Platform Gating</summary>

<br>

- **Full-Screen Panel Focus Mode (All 22 Dashboard Panels):** Added a **Focus / Exit** pill button (plus `ESC` exit and body scroll lock via shared `PanelFrame` / `usePanelFullscreen` primitives) across every collapsible dashboard section—core telemetry charts (`MetricAnalysis` incl. `Combined` view, `PMC`), all analytical and wellness charts (`W' Balance`, `Zones`, `Power Curve`, `Training Load`, `Volume`, `Efficiency`, `Time-in-Zone`, `Recovery Status`, `Sleep`, `Health`, `Cycling Dynamics` charts &amp; dials), tables and summaries (`Lap Breakdown`, `Morning Briefing`, `Activity Overview`, `Activity Details`, `Session Biomechanics`, `Swim`, `Strength`), and desktop **Activity History** (3-column grid while preserving the mobile slide-over drawer).
- **Dynamic Full-Viewport Sizing &amp; Zero-Bleed Framing:** Full-screen charts automatically scale to fill viewport height, tables expand with sticky headers and larger readable rows, and `m-0! w-screen h-screen` framing eliminates Tailwind `space-y-*` bottom bleed underneath focused panels.
- **Strict OS &amp; Tauri Runtime Platform Gating:** Updated `src/lib/platform.ts`, `SettingsModal`, `PlatformsTab`, and `VoiceAndSiriSection` so macOS-only integrations (Apple FM, oMLX, Siri &amp; Shortcuts) are shown only on macOS and Native macOS TTS is restricted to the Tauri desktop app, keeping Windows, Linux, and non-Mac web builds completely platform-clean.
- **Version Lock &amp; Docs Sync:** Updated `package.json`, `package-lock.json`, Tauri v2 manifests (`tauri.conf.json`, `Cargo.toml`), `AboutModal`, `useSharedSettings.ts`, `faqData.ts`, `inAppMethodology.md`, `docs/METHODOLOGY.md`, `docs/INTELLIGENCE.md`, and `docs/LOCAL_BUILD.md` to **v2.5.0**.

</details>

<details>
<summary><strong>v2.4.0</strong> — Metric Analysis Combined View, Recovery Readiness Sync &amp; Website Redesign</summary>

<br>

- **Metric Analysis `Lanes | Combined` Layout Toggle:** Added a **Layout** capsule toggle next to **Smoothing** to switch between stacked synchronized lanes and a single overlaid multi-axis **Combined** chart (`CombinedMetricChart.tsx`) with independent scaling per metric, color-coded Left/Right primary axes, dashed `CP`/`eCP` reference line, live readout strip, unified glassmorphic hover tooltip, and shared drag-to-zoom **Interval Slice Summary** and hover/lock scrubbing.
- **Recovery Status Readiness Parity Fix:** Wired `aiSettings.useExperimentalReadiness` into `RecoveryAnalysis.tsx` so the KPI card, toggle label, colors, legend, tooltip, and series switch live between default **Standard Readiness** (cyan, `PTS`, `Readiness vs Form (SB)`) and experimental **Velo Readiness (VRS)** (gold, `VRS`, `VRS vs Form (SB)`).
- **Redesigned Landing Page &amp; Docs Sync:** Rebuilt `docs/index.html` with a Light/Dark toggle, crafted SVG/CSS product previews aligned to the real app, evergreen `/releases/latest` links (no hardcoded version tags), updated `docs/sitemap.xml`, synced in-app **Help** (`AboutModal`, `FAQ`, `Method`), `docs/METHODOLOGY.md`, `docs/INTELLIGENCE.md`, `docs/LOCAL_BUILD.md`, and Tauri v2 version manifests to **v2.4.0**.

</details>

<details>
<summary><strong>v2.3.1</strong> — Native Linux ARM64 Release Builds &amp; Tauri Action Hardening</summary>

<br>

- **Native Linux ARM64 (`aarch64` / `arm64`) Desktop Releases:** Added the native `ubuntu-22.04-arm` runner to `.github/workflows/release.yml` (labeling x64 and ARM64 clearly as **Linux (x64)** and **Linux (ARM64)**) to publish native ARM64 `.AppImage` and `.deb` packages alongside macOS (Apple Silicon &amp; Intel), Windows, and Linux x64.
- **ARM64 Ubuntu Bundling Hardening:** Added `xdg-utils`, `libfuse2`, and `libgtk-3-dev` to the Linux CI dependency setup, set `NO_STRIP=true` and `APPIMAGE_EXTRACT_AND_RUN=1` for reliable AppImage bundling, and upgraded `tauri-apps/tauri-action` from `@v0` to `@v1` for improved multi-matrix release asset publishing.
- **Documentation &amp; Help Sync:** Updated in-app **Help** (`AboutModal`, `Method`, `FAQ` &amp; `arm`/`arm64`/`ubuntu` search synonyms), `docs/DESKTOP_INSTALL.md` (x64 &amp; ARM64 download names), `docs/LOCAL_BUILD.md`, `docs/METHODOLOGY.md`, `docs/INTELLIGENCE.md`, `docs/index.html`, and Tauri v2 version manifests to **v2.3.1**.

</details>

<details>
<summary><strong>v2.3.0</strong> — Morning Briefing, Multisport Time-in-Zone, 58-Color Metric Registry, Modular Refactor &amp; Attribution Audit</summary>

<br>

- **Morning Briefing &amp; Velo Coach Phase 2 Awareness:** Synthesizes overnight Sleep Score, HRV baseline, Resting Heart Rate, Banister `LTS`/`STS`/`SB`, `ACWR` (`STS ÷ LTS`) guardrails (`> 1.35` caution, `> 1.4` VRS cap), and trailing 7-day zone polarization completely offline on-device, with one-click handoff into Velo Coach.
- **Multisport Time-in-Zone &amp; Telemetry Polish:** Updated **Time-in-Zone Distribution** to include HR-tracked strength sessions and default to `HR` zones in multisport windows; fixed **Climb VAM** tooltip hover glitches (`cursor={false}`); and standardized **58 globally unique metric colors** (`src/constants/metricColors.ts`) with zero duplicates across Light and Dark themes.
- **Modular Codebase Streamlining (Zero Behavior Change):** Split large monolithic modules into clean, maintainable components and services: `SettingsModal.tsx` (2,789 → 314 lines across 7 tab modules), `IntelligenceTab.tsx` (1,162 → 116 lines across 4 section modules), `FAQSection.tsx` (893 → 239 lines + `faqData.ts`), and `intelligenceService.ts` (1,521 → 67 lines across 4 focused modules under `src/services/intelligence/`).
- **Complete Help, FAQ, Docs &amp; Sport-Scientist Attribution Audit:** Updated in-app **Help** (`Overview`, `Method`, and searchable `FAQ` with new entries and synonyms for Morning Briefing, ACWR, Multisport Time-in-Zone, Settings → Platforms, and 58-color metric consistency), fixed stale doc references (`OpenWeatherMap` → General, `Settings > Experimental` → General, Tauri v2 prerequisite URLs, Methodology section `17.1–17.8` numbering, uppercase `.FIT`), and added missing attributions for **Dr. Michele Ferrari** (`VAM`), **Dr. Stephen Seiler** (Polarized 80/20), **Dr. Tim Gabbett** (`ACWR`), **Joe Friel** (`EF` / `Pw:HR`), **Wakayoshi et al. (1992)** (`CSS`), and **Coggan &amp; Allen** (Quadrant Analysis).

</details>

<details>
<summary><strong>v2.2.0</strong> — Interval Slice Zoom, Longitudinal EF &amp; Time-in-Zone, Seasonal Peak Power, VRS vs. Form &amp; Climb VAM</summary>

<br>

- **Click-and-Drag Interval Zoom &amp; Slice Summary:** Drag directly across any synchronized `MetricAnalysis` telemetry lane (including `Rider Position`) to zoom into intervals, support nested sub-zooms, keep `ActivityMap` and scrubbing synchronized, reset via `Zoom Out` / `Reset Zoom` / double-click, and inspect a live **Interval Slice Summary** (`Duration`, `Distance`, `Avg/xPower &amp; KJ`, `Heart Rate`, `Cadence`, `Pace/Speed`, and `Ascent`).
- **Longitudinal Efficiency (`EF` / `Pw:HR`) Trends:** Added a collapsible **Efficiency &amp; Decoupling Trends** panel tracking `Power EF` (`xPower ÷ Avg HR`) and `Pace EF` (`M/MIN ÷ Avg HR`) with a 5-session trendline alongside `Pw:HR` / `Pa:HR` decoupling (`<5%`, `5–10%`, `>10%`), `30D`/`90D`/`180D`/`ALL` filters, adaptive sport toggles, and click-to-load session navigation.
- **Weekly / Monthly Time-in-Zone Distribution:** Added a **Time-in-Zone Distribution** panel charting stacked `Power (Z1–Z7)`, `Heart Rate (Z1–Z5)`, and `Pace (Z1–Z5)` volume in `Hours` or `% Share` with polarization KPIs (`Base Z1–Z2`, `Tempo/Threshold Z3–Z4`, `High Intensity Z5+`) and automatic one-time IndexedDB backfill for existing libraries.
- **Seasonal Peak Power, `VRS` vs. Form (`SB`), Quadrant Analysis &amp; Climb `VAM`:** Upgraded **Power Duration Curve** with `Seasonal Peak Trend` (`1M`/`5M`/`20M`/`CP` monthly or per-session progression), upgraded **Recovery Status** with a dual-axis `VRS vs Form (SB)` overlay (`14D`/`30D`/`60D`), and introduced **Biomechanics &amp; Climb VAM** featuring `Torque` vs. `Cadence` Quadrant analysis (`Q1`–`Q4`) and automatic climb `VAM` (`M/H`, grade %, and `W/KG`) detection.
- **Updated Help &amp; Documentation:** Expanded in-app **Help** (`Overview`, `Method`, and searchable `FAQ` with synonyms) and repository `docs/` guides to reflect all `v2.2.0` features.

</details>

<details>
<summary><strong>v2.1.0</strong> — Workspace Streamlining, Settings Hygiene, Dedicated Platforms Tab &amp; Keyboard Navigation</summary>

<br>

- **Smart Startup Session Selection:** Automatically opens your most recent `.FIT` or logged activity on launch when your library has saved sessions, while preserving the onboarding upload screen when no history exists.
- **Non-Destructive Workspace Bar:** Added a persistent `<ScrollableCapsules>` workspace switcher (`All Panels`, `Morning / Today`, `Session`, `Season & Load`, `Recovery & Health`) alongside `HistorySidebar` so you can focus on specific views without hiding or deleting panels.
- **Settings Hygiene &amp; Dedicated `Platforms` Tab:** Reorganized `SettingsModal` to move `OpenWeatherMap API Key` and `Velo Readiness (VRS)` into **General**, added OS-aware macOS AI provider filtering in **Intelligence**, introduced the dedicated **Platforms** tab housing Apple &amp; macOS (`Apple FM`, `oMLX`, Siri `AppIntents`) and Cross-Platform Desktop/Web tools, and standardized the footer action to **Done**.
- **Header Cleanup &amp; Keyboard Navigation:** Removed the standalone header Siri shortcut button (now accessible via **Settings → Platforms**) and added global `ArrowLeft` / `ArrowRight` session switching and `Escape` modal/pin dismissal.

</details>

<details>
<summary><strong>v2.0.3</strong> — Startup Garmin Auto-Sync Stability &amp; Persistent Panel Layout State</summary>

<br>

- **Reliable Garmin Launch Auto-Sync (`autoSyncOnLaunch`):** Fixed a startup `useEffect` race condition where post-mount hydration renders cancelled the 1,500ms launch timer before sync executed; stabilized hook callback references in `useSharedSettings` and `useFileUploader` while reading latest `history` and `settings` refs on execution.
- **Persistent Panel Collapse State:** Saved all 19 dashboard panel expand/collapse booleans (`useDashboardState`) to `localStorage` so collapsed or expanded section preferences survive page reloads and app restarts.

</details>

<details>
<summary><strong>v2.0.2</strong> — Vercel Serverless Garmin Connect Proxy (`api/garmin.ts`)</summary>

<br>

- **Dedicated Vercel Node.js Garmin Proxy (`api/garmin.ts`):** Replaced the passive `vercel.json` CDN external rewrite with a dedicated Node.js serverless proxy (`api/garmin.ts`) routed via `/api/garmin/:__garmin_path+`. Strips browser and edge-proxy headers (`Origin`, `Referer`, `Cookie`, `Sec-Fetch-*`, `x-vercel-*`, `x-forwarded-*`), enforces clean `Content-Length: 0` framing on empty-body `POST` token exchanges, preserves binary `.FIT`/`.ZIP` responses byte-for-byte, and provides full Vercel runtime diagnostics.

</details>

<details>
<summary><strong>v2.0.1</strong> — Unified Metric Color Palette, Garmin/Golden Cheetah Telemetry Fixes &amp; UI Polish</summary>

<br>

- **Globally Unique 44-Metric Color Palette (`METRIC_COLORS`):** Assigned collision-free, Light (`#f8f9fa`) and Dark (`#0a0a0a`) contrast-balanced colors across all telemetry, cycling dynamics, training load, multisport, and recovery charts and KPI cards, documented in `AGENTS.md`.
- **Cross-Platform Garmin &amp; Golden Cheetah `.FIT` / `.CSV` Parser Hardening:** Normalized field parsing for elevation, altitude, speed, cadence, and slope calculation across direct Garmin Connect exports and Golden Cheetah exports.
- **UI Consistency &amp; Scroll Affordances:** Added subtle horizontal capsule fades/chevrons (`ScrollableCapsules`) and vertical scroll cues (`ScrollableBody`), aligned **Activity History** `Quick Log` utility pills, unified the empty-state **Select Files** / **Sync Garmin** / **Quick Log** pill buttons across Light and Dark modes, and standardized the **Help** dialog naming.
- **Sports-Science Voice Pronunciation:** Expanded Velo Coach's phonetic pronunciation rules so abbreviations (such as `RHR`, `HRV`, `EF`, `RI`, `LTS`, `STS`, `SB`, and `VRS`) are spoken naturally in context.

</details>

<details>
<summary><strong>v2.0.0</strong> — Open-Science Multisport Load, XC Skiing, Strength &amp; Sets &amp; Sport CV Coaching Context</summary>

<br>

- **Open-Science Training Load Architecture:** Replaced proprietary third-party load names across the entire engine with transparent, peer-reviewed open-science models normalized to 100 pts/hr at threshold: **BikeScore™** (cycling power), **PaceLoad** (Minetti Grade-Adjusted Pace for running; CSS³ hydrodynamic scaling for swimming), **HRSS** (Banister HR-Reserve TRIMP for XC skiing and HR cardio), and **sRPE** (Foster CR-10 subjective effort), alongside implied `RI` (`√(Load ÷ (Hours × 100))`).
- **Cross-Country Skiing (`XC Skiing` / `XC SKI`):** Added native `.FIT` and Garmin Connect classification for classic, skate, and roller skiing, Quick-Log support, dual speed (`KM/H`) and pace (`MIN/KM`) telemetry, `HRSS` stress calculation, and `Pa:HR` aerobic decoupling.
- **Garmin-Aligned Strength &amp; Sets Panel:** Upgraded the Strength &amp; Sets panel with a balanced equal-width KPI strip (`Total Tonnage`, `Active Sets / Reps`, `Exercises`) paired inline with a `1–10` CR-10 `Session RPE` bar, chronological sequential active `Sets` numbering (`1..N`), conditional `.FIT` `Time` &amp; `Rest` columns, inline load editing, workout templates, and CSV/PNG exports.
- **Adaptive Multisport Filters &amp; Quick-Log:** **PMC**, **Training Load**, and **Volume Trends** now dynamically generate sport filter bars exclusively for sports present in your library, while Garmin Connect syncs multisport `.FIT` workouts and the `+` Quick-Log modal logs gym/cardio sessions without `.FIT` files.
- **Multisport Coaching Context ("Sport CV"):** Added **Settings &gt; Intelligence &gt; Multisport Coaching Context** (`primarySports`, `strengthGoal`, `trainingPhase`, `athleteNotes`), automatic strength movement-pattern analysis (`lowerCompound`, `upperPull`, `upperPush`, `coreStability`, `conditioning`), clean non-cycling JSON payloads, upgraded factory coaching presets, and **Analyze XC Ski Session** / **Analyze Strength Session** drawer quick actions.
- **v2.0 Help, Search &amp; Cross-Platform Releases:** Updated the in-app FAQ (with synonym-aware multi-word search), Methodology, About modal, repository docs, and Tauri v2 configuration templates across macOS (Apple Silicon &amp; Intel), Windows, and Linux builds.

</details>

<details>
<summary><strong>v1.9.0</strong> — Apple Foundation Models (Mac-Only) &amp; Native Tauri Loopback Transport</summary>

<br>

- **Apple FM AI Provider (macOS 27+ Apple Silicon):** Added **Apple FM** to **Settings > Intelligence > AI Provider** (`http://127.0.0.1:1976`) to connect Velo Coach directly to macOS's built-in `fm serve` CLI with zero API keys or extra model downloads. Includes a quick **Apple FM Target** selector for **`system`** (`AFM 3 Core`, 100% offline, ~4K context) and **`pcc`** (`AFM 3 Cloud` Private Cloud Compute, ~32K context), plus Mac-only setup guidance and prompt preset pairing (`Local Analyst (8GB)` vs. `Cloud Senior Coach`).
- **Native Tauri Rust Loopback Transport:** Updated `callLocalAIStream` to execute local AI calls (`Apple FM`, `oMLX`, `Ollama`, `LM Studio`) through `@tauri-apps/plugin-http` when running inside Tauri Desktop, and expanded `native-macos/src-tauri-templates/default.json` to permit loopback addresses (`127.0.0.1`, `localhost`, `[::1]`). Because Rust sends no browser `Origin` or `Sec-Fetch-*` headers, `fm serve` and local servers no longer reject Tauri requests with HTTP `403 Cross-site requests are not allowed`.
- **Documentation & In-App Help Sync:** Added complete Mac-only Apple FM setup instructions, system requirements, `system` vs. `pcc` comparison, and Apple FM vs. Siri distinctions across **Performance Insights > FAQ**, `docs/INTELLIGENCE.md`, `docs/MACOS_INSTALL.md`, and `native-macos/STEP-BY-STEP-GUIDE.md`.

</details>

<details>
<summary><strong>v1.8.1</strong> — Per-Provider Editable Coach Prompts, 7d/28d Block Rollups &amp; Multi-Word FAQ Search</summary>

<br>

- **Per-Provider System Prompts & User-Editable Presets:** **Settings > Intelligence > Coach Persona** now stores independent system prompts for every AI provider (`oMLX`, `Ollama`, `LM Studio`, `Google Gemini`, `OpenAI`, `Anthropic`, and `Groq`). Local providers default to **Local Analyst (8GB)** while cloud providers default to **Cloud Senior Coach**, with a mobile-friendly capsule preset strip allowing users to edit any preset directly, click **Update Preset**, **Rename**, **Restore**, **Delete**, or create new presets via **Save As** (all synced inside Config JSON backups).
- **Pre-Computed 7-Day & 28-Day Training Block Rollups:** Added pre-computed `trainingBlock7Days` and `trainingBlock28Days` rollups (rides, kilometers, hours, `BikeScore™`, ascent, work kJ, and pre-calculated 28-day weekly averages `weeklyAvgKm`, `weeklyAvgHours`, and `weeklyAvgBikeScore`) to Velo Coach's telemetry payload (`buildCoachContext`) so smaller local 4B–14B models perform zero arithmetic.
- **Multi-Word FAQ Search & Help System Upgrade:** Upgraded **Performance Insights > FAQ** with multi-word (`AND`) token matching, category/title/keyword relevance ranking, punctuation-tolerant tokenization, an instant search-clear button, and updated in-app + repository AI help documentation.

</details>

<details>
<summary><strong>v1.8.0</strong> — oMLX Local Inference Provider &amp; Real-Time Token Streaming</summary>

<br>

- **oMLX Offline AI Provider (Apple Silicon MLX):** Added **oMLX** to **Settings > Intelligence > AI Provider** (`http://127.0.0.1:8000`) with configurable model ID, optional local Bearer API key support, and system-prompt telemetry placement to take full advantage of oMLX continuous KV prefix caching across follow-up questions.
- **Universal Real-Time Token Streaming:** Upgraded Velo Coach (`streamCoachResponse`) from blocking completions to live token-by-token streaming across all 7 AI providers (`oMLX`, `Ollama`, `LM Studio`, `Google Gemini`, `OpenAI`, `Anthropic`, and `Groq`), eliminating perceived wait freezes on local and reasoning models.
- **Interactive Stream Cancellation & Voice Parity:** Added an instant **Stop Generating** (`AbortController`) control in the Velo Coach input bar while preserving partial output, and aligned **Voice: Auto** speech playback to trigger cleanly upon stream completion.
- **Documentation & In-App Help Sync:** Updated the in-app FAQ and `docs/INTELLIGENCE.md` with oMLX configuration, KV prefix caching, CORS guidance, and streaming architecture details.

</details>

<details>
<summary><strong>v1.7.1</strong> — Two-Tier Data Portability, ZIP Deduplication &amp; Phonetic Alignment</summary>

<br>

- **Robust Two-Tier Data Portability:** Decoupled lightweight application configuration (`.json`) from heavy binary activity archives (`.zip`) for loss-less migrations across browsers and native desktop apps.
- **Batch .FIT File ZIP Export:** Added in Settings > Maintenance to extract and compress all original `.fit` files directly from IndexedDB in memory using `fflate` into a single downloadable `veloanalytics_fit_archive.zip`.
- **Deduplicated Export & Idempotent Ingestion:** Employs byte content fingerprinting and physiological session timestamps so that exports never contain duplicate files or `_2.fit` suffixes, and re-importing archive batches seamlessly skips or updates identical rides without database duplication.
- **Drag-and-Drop ZIP Ingestion:** The universal file uploader now automatically detects and decompresses `.zip` archives in memory, batch-parsing all contained `.fit` files directly into IndexedDB and populating all detailed charts, maps, and intervals.
- **Garmin Connect Settings & Secrets Sync:** Config Bundle JSON exports now preserve Garmin Connect Personal API keys and granular sync rules (activities, health, sleep architecture, overnight HRV, batch limits, and auto-sync on launch).
- **Phonetic Engine Harmonization:** Refined speech pronunciation dictionary so `xPower` is strictly spoken as "x-power" with zero third-party terminology conflation.

</details>

<details>
<summary><strong>v1.7.0</strong> — Velo Coach Voice Intelligence &amp; macOS Privacy Hardening</summary>

<br>

- **Velo Coach Voice Intelligence:** Bidirectional voice interaction in the Velo Coach sliding drawer. Ask complex physiological and workout questions via microphone input and receive immediate written and verbal coaching responses.
- **Client-Side Speech-to-Text & Single-Utterance Finalization:** Powered by the browser and OS-native Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), operating in discrete query mode with automatic endpoint detection and zero cloud audio transmission.
- **Intelligent Cycling Phonetic Dictionary:** Audio speech synthesis converts cycling jargon and symbols into natural verbal pronunciation (expanding `W'bal` to "W prime balance", `xPower` to "x-power", `BikeScore™` to "BikeScore", `Pw:HR` to "aerobic decoupling", `VRS` to "Velo Readiness Score", and units like `KJ`, `W`, and `BPM`).
- **macOS TCC Privacy & Tauri Desktop Hardening:** Added native `Info.plist` and `Entitlements.plist` declarations (`NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`, and `com.apple.security.device.audio-input`) ensuring permission parity across web, desktop, and GitHub Actions release pipelines.

</details>

<details>
<summary><strong>v1.6.3</strong> — PMC Architecture Decoupling &amp; Documentation Design Bible</summary>

<br>

- **PMC Architecture Decoupling:** Separated discrete daily training impulse from continuous Banister curves. The primary PMC chart now tracks **Fitness (LTS)**, **Fatigue (STS)**, and **Form (SB)** without scale distortion, while a synchronized sub-lane charts daily **BikeScore™** and **Relative Intensity (RI)** alongside a 1.00 threshold benchmark.
- **5-Pillar Performance Summary Grid:** Scaled the PMC summary metrics into a 5-pillar overview reporting BikeScore, Relative Intensity, LTS, STS, and Form (SB) with interactive highlight syncing.
- **Documentation Design Bible (AGENTS.md):** Unified repository documentation, mathematical notation (Option A Unicode), terminology standards, and layout consistency across all guides.

</details>

<details>
<summary><strong>v1.6.2</strong> — Help System Audit &amp; KPI Modal Refinement</summary>

<br>

- **Help System & Documentation Audit:** Line-by-line harmonization across the in-app FAQ, setup guides, and repository documentation. Aligned Garmin Connect instructions with the single Personal API Key token exchange and current health endpoints.
- **KPI Modal Refinement:** Replaced out-of-place licensing card in the Key Performance Indicators overview with a dedicated **W' (W Prime) & W'bal** metric card styled in `#a855f7` purple.
- **Dev Configuration Accuracy:** Corrected local Tauri build instructions to port 3000 and streamlined desktop setup with pre-configured templates.
- **License Consistency:** Standardized source-available, non-commercial licensing attribution across all installation guides.

</details>

<details>
<summary><strong>v1.6.1</strong> — Dual macOS Desktop Releases &amp; Vercel Garmin Proxy</summary>

<br>

- **Dedicated Dual macOS Desktop Releases:** Release workflow now targets both Apple Silicon (`macos-14` / ARM64) and Intel (`macos-15` / x86_64) runners, publishing dedicated native `.dmg` bundles alongside Windows and Linux.
- **Vercel Web Garmin Connect Proxy:** Production-ready API proxy rewrite in `vercel.json` routing `/api/garmin/:path*` directly to Garmin Connect, resolving browser CORS restrictions and delivering full sync capability across both web and desktop.

</details>

<details>
<summary><strong>v1.6.0</strong> — Garmin Connect Daily Health &amp; Sleep Sync</summary>

<br>

- **Garmin Connect Daily Health & Sleep Sync:** Direct synchronization with Garmin Connect API for sleep telemetry, HRV trends, and daily biometric health tracking.
- **Resting Heart Rate (RHR) Extraction & Charting:** Fully integrated daily resting heart rate extraction into both the Sleep Trends and Recovery Status panels, featuring multi-source fallback (`daily_heart_rate.restingHeartRateInBeatsPerMinute` and sleep record `restingHeartRate`) with smart linear interpolation across missing gap days.
- **Multi-Platform Desktop & Web Parity:** Synchronized version parity across desktop native configurations (Tauri v2 / Rust for macOS, Windows, Linux) and the web client.
- **Zero-Drop Rate Limiter:** Enhanced Garmin Connect HTTP client retry logic with exponential backoff and rate-limit preservation for robust batch telemetry ingestion.

</details>

<details>
<summary><strong>v1.5.2</strong> — Decoupled Weather Polling &amp; Deduplicated Metric Recalculation</summary>

<br>

- **Decoupled Weather Timer Churn:** Decoupled external weather fetching from timeline cursor hover (`activePoint`). Weather now queries once on activity load at the ride's start coordinates, eliminating continuous timer arming/canceling and redundant network scheduling during 60 FPS chart scrubbing.
- **Deduplicated Summary Metric Recalculator:** Added an activity signature cache to `useDataRecalculator` that eliminates duplicate 15,000-point metric passes (O(N) rolling fourth-power math, BikeScore, and zone distributions) when the background W' balance worker attaches anaerobic battery data.
- **Repository Cleanliness Hardening:** Enforced `.gitignore` rules for temporary platform attachment paths (`public/`), ensuring clean Git histories and zero unwanted assets in local or remote repositories.

</details>

<details>
<summary><strong>v1.5.1</strong> — Day Mode Contrast, Mobile History &amp; Map Scroll Polish</summary>

<br>

- **Day Mode Theme & Contrast Resolution:** Synchronized Tailwind v4 dark variant selectors (`@custom-variant dark`) and standardized upload dialog tokens (`bg-app-card`, `border-app-border`, `text-app-text`), eliminating dark text-on-dark contrast anomalies.
- **Mobile Activity History Full-Screen View:** Elevated the mobile Activity History drawer into an edge-to-edge full-screen slide-in interface matching Velo Coach, complete with a touch-friendly circular dismiss control.
- **Map Controls Header Scroll Pass-Through:** Recalibrated Activity Map overlay controls (Standard / Terrain capsule toggle and highlight point buttons) to `z-20` so all elements pass smoothly underneath the sticky top navigation bar (`z-50`) when scrolling.
- **Leaflet Lifecycle Resilience:** Added unmount safeguards to Leaflet's `ResizeObserver` lifecycle within map bounds handling to prevent null container reference warnings.

</details>

<details>
<summary><strong>v1.5.0</strong> — Dual-Worker Threading Pipeline &amp; &le; 8 GB RAM Optimization</summary>

<br>

- **Dual-Worker Threading Pipeline:** Isolated UI and Batch Web Worker channels ensure active ride charts, power curves, and W' balance compute in < 50 ms with zero queue starvation during batch ingestion.
- **Foreground Priority Scheduling:** Selecting an activity to view instantly pauses background file processing, yielding 100% of CPU and worker threads to the active ride.
- **Interactive Queue Controls:** Tactile capsule controls (Pause / Resume) in the upload queue header and floating status pill allow effortless manual or automatic queue pacing.
- **≤ 8 GB RAM Optimization:** Raw telemetry points stream directly to IndexedDB disk storage while JavaScript heap memory is immediately freed (`item.data = undefined`), eliminating WebKit/Chromium out-of-memory ("Sad Mac") crashes.
- **Throttled Batch State Loop:** Reduced React progress re-render cycles by 75% during batch file processing, preventing UI freezes when switching between the upload queue and the dashboard.
- **Theme-Aware Backdrop:** Light View features an airy faded orange drag indicator and modal backdrop (`bg-orange-500/10`), paired with deep glassmorphism in Dark View.
- **Tauri v2 Native Hardening:** Streamlined desktop window drop handlers to prevent IPC event collisions across macOS, Windows, and Linux.

</details>

---

## License & Attribution

VeloAnalytics is **Source-Available software** and is **not open source**.

Copyright © Bruce H. Kraus. All rights reserved.

Use, distribution, and modification of this software are governed strictly by the **[VeloAnalytics Software License](LICENSE)**:

- **Non-Commercial Use Only:** Free for personal, non-commercial athletic analysis and educational use. Commercial use—including use by paid coaches, bike fitters, subscription services, or for-profit businesses—requires a separate written commercial license from the Licensor.
- **No Contributions Accepted:** This repository is published on a read-only basis. Pull requests, code contributions, feature requests, or issue submissions are not accepted.
- **Distribution & Modifications:** Any permitted distribution or modified version must adhere strictly to the conditions in Sections 4 and 5 of the License, including preserving all copyright notices, license terms, and mandatory attribution.

> **Attribution Notice:**  
> VeloAnalytics is created and maintained by Bruce H. Kraus.  
> Source: https://github.com/NordicFlyer1/VeloAnalytics
