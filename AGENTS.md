# VeloAnalytics Design System & Implementation Guidelines

This document serves as the authoritative source of truth ("Design Bible") for the visual, structural, and documentation design of VeloAnalytics. Adhere strictly to these rules when creating or modifying components, charts, layouts, and documentation.

---

## 1. Visual Identity
- **Primary Color:** Orange (`#f97316` / `text-orange-500`)
- **Backgrounds:** 
  - Light Mode: `#f8f9fa`
  - Dark Mode: `#0a0a0a`
- **Cards:** 
  - Light Mode: White with subtle border
  - Dark Mode: `rgba(255, 255, 255, 0.05)` (Glassmorphism effect)
  - Radius: Use `rounded-3xl` for major modals (like Settings and About) to maintain consistency. Secondary cards (like bike profiles) should use `rounded-2xl` or matching `rounded-3xl` for a tasteful, unified look.
- **Borders:** `var(--app-border)` (Subtle, semi-transparent)

---

## 2. Typography
- **Headings:** `font-bold tracking-tight`
- **Metric Labels:** `text-[10px] uppercase tracking-widest font-bold text-app-muted`
- **Chart Labels:** `text-[10px] uppercase tracking-widest text-app-muted`
- **Tooltips:** `text-[12px]` for content, `font-bold` for labels.

---

## 3. Chart Design (Recharts)
- **Tooltips:** 
  - Background: `var(--app-tooltip-bg)` (Semi-transparent)
  - Blur: `backdrop-filter: blur(8px)`
  - Border: `1px solid var(--app-border)`
  - Shadow: `shadow-xl`
- **Grid Lines:** `stroke="var(--app-border)"`, `vertical={false}`, `strokeDasharray="3 3"` for time-series and bar charts.
  - **Exception (2D XY Scatter Plots):** Charts mapping two continuous numeric axes (e.g., Torque vs. Cadence Quadrant Analysis) may retain vertical grid lines with `strokeDasharray="3 3"`.
- **Axes:** `axisLine={false}`, `tickLine={false}`, `fontSize={10}`, `stroke="var(--app-muted)"`
- **Legends:** `fontSize: '10px'`, `textTransform: 'uppercase'`, `letterSpacing: '0.1em'`, `color: 'var(--app-text)'`

---

## 4. Layout & Structure
- **Sections:** Every major analysis area must be wrapped in a card with a `SectionHeader`.
- **Collapsibility:** All sections must be collapsible using the `SectionHeader` and `AnimatePresence` with `motion.div`.
- **Responsive Grids:** 
  - Summary Cards: Use Tailwind v4 `@container` queries (`flex flex-nowrap @sm:grid @sm:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-5`) so KPI grids respond to the actual center column width when sidebars are docked.
  - Main Layout: `max-w-[1440px] mx-auto px-4 sm:px-6` when unpinned; expands to `max-w-none px-3 sm:px-4 lg:px-5` inside the 3-column flex shell when **Activity History** or **Velo Coach** is docked.
- **Centered Icon-Only Header & Auto-Hide Slider (`Header.tsx`):** Brand logo stays permanently pinned left. One compact icon-only capsule (no header `Watts` input) mirrors exact docked sidebar widths on `lg+` (`History`: `w-[280px] 2xl:w-[300px]`, `Velo Coach`: `w-[320px] 2xl:w-[350px]`) so icons stay dead-center above the main panels. Desktop (`≥1024px`) supports a pinnable / auto-hiding top slider (`header_autohide` via `usePanelPin`, pinned open by default) with a centered top-edge grab handle, `260ms` hide grace period, `onFocusCapture` reveal, and lock-open while uploading or syncing Garmin.
- **Dockable Sidebars:** **Activity History** (`w-[280px] 2xl:w-[300px]`) and **Velo Coach** (`w-[320px] 2xl:w-[350px]`) support persistent `Pin` docking (one sidebar at `≥1280px` / `xl`, both at `≥1536px` / `2xl`). Docked sticky heights adapt to `isHeaderPinned` (`top-16 h-[calc(100vh-4rem)]` vs. `top-0 h-screen`).
- **Unified Focus Mode:** Dashboard panels (including `ActivityMap` synced to its floating expand button) use `PanelFrame` / `usePanelFullscreen`, and modals/drawers (`SettingsModal`, `AboutModal`, `GarminSyncModal`, `HistorySidebar`, `IntelligenceDrawer`) use `useDialogFullscreen` / `DialogFocusButton` with `ESC` exit and body scroll lock.
- **Workspace Switcher:** Non-destructive `<ScrollableCapsules>` view selector offering `All Panels`, `Morning / Today`, `Session`, `Season & Load`, and `Recovery & Health`.
- **Readiness Status Tiers:** `Green Light` (`≥80`), `Steady State` (`60–79`), `Caution` (`40–59`), and `Red Flag` (`<40`).

---

## 5. Interaction
- **Hover States:** Buttons and cards should have subtle hover effects (e.g., `hover:bg-app-card/80`, `hover:border-orange-500/30`).
- **Transitions:** Use `framer-motion` (imported from `motion/react`) for all layout changes, entrances, and expansions.
- **Tooltips (UI):** Icon-only controls inside `Header.tsx` use instant glassmorphic hover/focus tooltips (`bg-[var(--app-tooltip-bg)] backdrop-blur-md border border-app-border`). Use standard HTML `title` attributes for simple auxiliary hints on other icons/buttons.

---

## 6. Global Controls
- **Collapse All:** A global toggle should exist to mass-expand or mass-collapse all sections.
- **Theme Toggle:** Supports Light and Dark modes with smooth transitions.

---

## 7. Control Standards
- **Selection Groups:** Use the "Capsule" pattern exclusively for all metric, range, and mode toggles: `bg-app-bg/50 p-1 rounded-full border border-app-border`.
- **Active State:** Active capsules use `bg-orange-500 text-black shadow-lg shadow-orange-500/20`.
- **Inactive State:** Inactive capsules use `text-app-muted hover:text-app-text transition-all`.

---

## 8. Typography & Units
- **Unit Case:** All units MUST be uppercase: `KM`, `M`, `W`, `RPM`, `KM/H`, `BPM`, `KJ`, `MS`, `L/MIN`.
- **Label Size:** Minimum secondary label size is `text-[10px]`. Avoid `text-[8px]` for data labels.
- **Metric Headers:** Consistent `text-[10px] uppercase tracking-widest font-bold text-app-muted`.

---

## 9. Chart Consistency
- **Tooltips:** MUST use `{ backgroundColor: 'var(--app-tooltip-bg)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', border: '1px solid var(--app-border)', borderRadius: '12px', fontSize: '12px', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }`.
- **Legends:** MUST use `verticalAlign="top"`, `fontSize: '10px'`, `textTransform: 'uppercase'`, `letterSpacing: '0.1em'`.
- **Grid:** `stroke="var(--app-border)"`, `vertical={false}`, `strokeDasharray="3 3"` (vertical grid lines permitted on 2D XY scatter charts only).

---

## 10. Spacing & Visual Hierarchy
- **Section Spacing:** Main content vertical spacing is `space-y-4 sm:space-y-5`.
- **Header Gaps:** Flex headers (e.g., summary metrics or control bars) use `gap-4`.
- **Card Padding:** Dashboard panels use `p-4 sm:p-5 lg:p-6` (`PanelFrame`) for balanced whitespace across desktop, tablet, and mobile.
- **Section Headers:** Vertical gap between section headers and content is established via the `space-y-4 sm:space-y-5` container.

---

## 11. Metric Color Palette
All metric colors are defined in `src/constants/metricColors.ts` (`METRIC_COLORS`) with globally unique hex values legible in both Light (`#f8f9fa`) and Dark (`#0a0a0a`) themes.

- **Core Ride & Multisport Telemetry:**
  - **Power:** Orange (`#f97316`)
  - **W' Balance:** Purple (`#a855f7`)
  - **Heart Rate:** Red (`#ef4444`)
  - **Cadence / Stroke Rate:** Green (`#22c55e`)
  - **Speed:** Cyan (`#06b6d4`)
  - **Pace (Run / Swim / Row / Ski):** Cobalt Blue (`#2563eb`)
  - **Altitude:** Amber (`#f59e0b`)
  - **Slope:** Slate (`#64748b`)
  - **Efficiency Factor (EF):** Deep Pink (`#be185d`)
  - **Pace Efficiency (Pace EF):** Orchid Purple (`#9333ea`)
  - **Aerobic / Pace Decoupling:** Plum (`#a21caf`)
  - **Calories:** Rust Orange (`#c2410c`)
  - **Temperature:** Warm Stone (`#78716c`)
- **Cycling Dynamics:**
  - **Left Pedal / Power Phase:** Sky Blue (`#38bdf8`)
  - **Right Pedal / Power Phase:** Rose (`#fb7185`)
  - **Peak Power Phase:** Amber Gold (`#fbbf24`)
  - **Platform Center Offset (PCO Left):** Teal (`#14b8a6`)
  - **Platform Center Offset (PCO Right):** Deep Teal (`#0d9488`)
  - **L/R Balance:** Magenta (`#c026d3`)
  - **Power Phase Start:** Azure (`#0284c7`)
  - **Power Phase End:** Crimson Rose (`#e11d48`)
  - **Torque Effectiveness:** Lime (`#65a30d`)
  - **Pedal Smoothness:** Violet (`#8b5cf6`)
  - **Rider Position (Seated):** Cool Slate (`#94a3b8`)
  - **Rider Position (Standing):** Tangelo (`#e85d04`)
- **Training Load, Volume & Multisport:**
  - **Training Stress (`BikeScore™` / `HRSS` / `PaceLoad` / `sRPE`):** Electric Violet (`#7c3aed`)
  - **Relative Intensity (RI):** Flame Orange (`#ea580c`)
  - **Fitness (LTS):** Blue (`#3b82f6`)
  - **Fatigue (STS):** Pink (`#ec4899`)
  - **Form (SB):** Emerald Green (`#16a34a`)
  - **Distance:** Cerulean (`#0369a1`)
  - **Duration / Moving Time:** Iris Purple (`#8957e5`)
  - **Elevation Gain:** Deep Amber (`#d97706`)
  - **Strength Tonnage:** Bronze (`#b45309`)
  - **Strength Sets & Reps:** Pine Teal (`#0f766e`)
  - **Swim SWOLF:** Berry Pink (`#db2777`)
  - **Swim Active Lengths:** Deep Cyan (`#0e7490`)
- **Recovery & Wellness:**
  - **HRV:** Indigo (`#6366f1`)
  - **PulseOX:** Fuchsia (`#d946ef`)
  - **Respiration:** Emerald (`#10b981`)
  - **Resting Heart Rate (RHR):** Crimson (`#dc2626`)
  - **Sleep Quality / Duration:** Royal Indigo (`#4f46e5`)
  - **Standard Readiness:** Ocean Cyan (`#0891b2`)
  - **Velo Readiness (VRS):** Rich Gold (`#ca8a04`)
- **Power Profile & Comparison:**
  - **1M Peak Power:** Deep Red (`#b91c1c`)
  - **5M Peak Power:** Warm Coral (`#f9844a`)
  - **20M Peak Power:** Rich Purple (`#7e22ce`)
  - **Critical Power (CP):** Steel Azure (`#0277bd`)
  - **90-Day Best Curve:** Neutral Gray (`#6b7280`)
  - **Comparison Curve 1:** Jade Green (`#059669`)
  - **Comparison Curve 2:** Mint Teal (`#00a896`)
  - **Comparison Curve 3:** Antique Gold (`#b7791f`)
  - **Comparison Curve 4:** Berry Wine (`#9d174d`)
- **Biomechanics & Climbing:**
  - **Climb VAM (`M/H`):** Copper (`#c85a17`)
  - **Quadrant Q1 (Sprint / Surge):** Rose Red (`#f43f5e`)
  - **Quadrant Q2 (Climb / Force):** Deep Violet (`#5b21b6`)
  - **Quadrant Q3 (Recovery):** Deep Slate (`#475569`)
  - **Quadrant Q4 (Tempo Spin):** Forest Green (`#15803d`)
- **Color Scope Boundaries:**
  - **Strict One-Color-Per-Metric Rule:** Never reuse an existing metric's hex for a different metric or status shift (for example, keep `Form (SB)` colored strictly with `#16a34a` even when negative; express risk via semantic status badges).
  - **Intensity Zones (Z1–Z7) & 3-Tier Polarization:** Discrete training-zone bands (`Z1`–`Z7`) and the 3-tier polarization summary (`Base Z1–Z2`, `Tempo/Threshold Z3–Z4`, `High Z5+`) use a traffic-light progression scale (`emerald-500` / `amber-500` / `red-500`) rather than metric identity colors.
  - **Semantic Status Badges:** Threshold states (e.g., Decoupling `<5% / 5–10% / >10%`, `ACWR` risk bands, Readiness tiers, or Sleep Score quality tiers) indicate physiological pass/caution/alert status.
  - **Sport Discipline Badges (`SPORT_CONFIG`):** Categorize workout activity types (Cycling, Running, Swimming, Strength, Rowing, Hiking, XC Skiing, Cross-Train) rather than individual numerical metrics.
  - **All-Time Reference Curve:** Theme-adaptive neutral ink (`#f8fafc` dark / `#1e293b` light) may be used for the All-Time Best dashed reference line.

---

## 12. Mobile Responsiveness & Patterns
- **Capsule Sliders:** For selection groups with many items (e.g., AI Providers), use a horizontal scroll pattern on mobile: `flex overflow-x-auto no-scrollbar whitespace-nowrap`. This maintains the "Capsule" aesthetic without breaking the layout or forcing awkward abbreviations.
- **Touch Targets:** Maintain a minimum height of `py-2.5` (approx 40-44px) for all interactive elements.
  - **Exception (Section Header Utility Pills):** Compact utility action pills placed in `SectionHeader` (e.g., **Collapse**/**Expand** and **Quick Log**) use `px-3 py-1.5 bg-app-card border border-app-border rounded-full text-[10px] font-bold uppercase tracking-widest text-orange-500/60 hover:text-orange-500 hover:border-orange-500/30` with `w-3 h-3` icons in both Light and Dark themes to maintain uniform header height and visual consistency.
- **Scroll Indication:**
  - **Horizontal Capsules:** Use `<ScrollableCapsules>` so overflowing pill rows automatically display a CSS edge fade (`mask-image`) and conditional left/right micro-chevrons (`w-5 h-5`, `ChevronLeft`/`ChevronRight`) only when content overflows in that direction.
  - **Vertical Dialogs & Lists:** Use `<ScrollableBody>` (or visible `custom-scrollbar`, never combining `no-scrollbar` on vertical scroll areas) so thin scrollbars remain visible alongside subtle top/bottom edge fades and a conditional bottom `ChevronDown` nudge cue that disappears at the bottom.

---

## 13. Documentation & Markdown Architecture
- **Bullet Marker Syntax:** All lists must use standard dash markers (`- `) exclusively. Never use asterisks (`* `) or mixed markers within the same document.
- **Indentation Standard:** Nested lists must use exactly 2 spaces of indentation per hierarchy level (`  - `). Never use 3 or 4 spaces.
- **Spacing Uniformity:** Exactly one blank line must separate headings, paragraphs, lists, code fences, and section dividers. Never use consecutive blank lines or trailing document whitespace.
- **Horizontal Dividers:** Separate major sections (`##` or `###`) with a standard Markdown horizontal divider (`---`) flanked by single blank lines.
- **Heading Hierarchy:**
  - `## [Topic Title]` for conceptual, architectural, or reference documentation.
  - `## 1. [Action Title]`, `## 2. [Action Title]` for procedural step-by-step installation and configuration guides.
  - No decorative or informal emojis in technical documentation headings.

---

## 14. Mathematical Formula Standards (Option A Unicode)
- **Universal Option A Standard:** Formulas in Markdown documentation must NEVER rely on raw LaTeX (such as `$`, `$$`, `\frac`, `\times`), which frequently fails to render in web viewports or third-party Markdown parsers.
- **Inline Monospace Blocks:** Mathematical expressions must be enclosed in inline code backticks with explicit Unicode symbols (`×`, `²`, `⁴`, `÷`, `τ`, `±`, `°`, `e`, `≤`, `≥`, `√`).
- **Standard Formula Block Structure:**
  - **Concept:** Concise definition of what the metric represents.
  - **Formula:** `` `Variable = Expression` ``
  - **Calculation:** Bulleted breakdown detailing variable definitions, windowing, and constants.
  - **Interpretation:** Performance context, physiological benchmark, and operational guidance.

---

## 15. Brand, Metric & Terminology Standards
- **BikeScore™:** Must include the trademark symbol (`BikeScore™`) on first occurrence per document; subsequent occurrences may use `BikeScore`.
- **W' Balance (W'bal) & Units:** Standardized name for the dynamic anaerobic battery. Internally, `manualWPrime` and `W' Balance` calculations are stored strictly in **Joules (`J`)**; UI overrides accept `J` with a live `(XX.X KJ)` conversion helper (`1 KJ = 1,000 J`), while chart axes and tooltips convert to `KJ`.
- **Critical Power (CP):** Always capital `CP` when abbreviated. Auto-Discover in `Settings → General` uses 2-parameter linear regression (`W = CP × t + W'`) with `R²` fit reporting across `90D` / `All-Time` cycling `powerCurve` peaks.
- **xPower:** Standardized normalized power notation with lowercase `x` and capital `P`.
- **Relative Intensity (RI):** Ratio of `xPower` to `CP`.
- **Efficiency Factor (EF):** Ratio of `xPower` to average Heart Rate.
- **Aerobic Decoupling (Pw:HR):** Percentage drift between first and second half efficiency.
- **Velo Readiness (VRS):** The 5-in-1 composite physiological readiness index.
- **Morning Briefing:** Deterministic offline-first daily synthesis combining Readiness tier, Sleep/HRV baselines, Form/ACWR, and 7-day zone polarization.
- **ACWR (Acute:Chronic Workload Ratio):** Ratio of `STS` to `LTS` (`STS ÷ LTS`) used for injury-risk and spike suppression guardrails.
- **Climb VAM (`M/H`):** Mean ascent velocity in vertical meters per hour across sustained detected climbs.
- **Quadrant Analysis (`Q1–Q4`):** Effective pedal force (`N·M`) versus cadence (`RPM`) scatter breakdown referenced to `CP` force and `85 RPM` (or session average cadence).
- **Training Load Metrics:** LTS (Fitness, 42-day rolling EMA), STS (Fatigue, 7-day rolling EMA), and SB (Form, LTS - STS).
- **File Format:** Always write as `.FIT` (uppercase with dot) or `FIT file`. Never write as `.fit` or `Fit file`.

---

## 16. Blockquotes & Alert Standards
- **Format:** Informational and caution callouts must use standard Markdown blockquotes with bold lead-ins:
  - `> **Note:** [Explanatory details]`
  - `> **Warning:** [Critical operational warnings]`
  - `> **Important:** [Vital requirements or prerequisites]`
- **No HTML Alerts:** Do not use custom raw HTML warning containers or non-standard markdown extensions.

---

## 17. Licensing, Attribution & Provenance Standards
- **License Model:** VeloAnalytics is Source-Available, non-commercial software (NOT open source). Commercial use requires a separate written license.
- **Coggan & Allen Attribution:** The conceptual framework of power-based training metrics (NP, IF, TSS) and **Quadrant Analysis** (`Q1–Q4`) is acknowledged to Dr. Andrew Coggan and Hunter Allen.
- **Skiba Attribution:** The `BikeScore™`, `xPower`, and W' balance dynamic continuous integral and exponential recovery models are attributed to Dr. Philip Friere Skiba (PhysFarm) et al.
- **Endurance & Load Modeling Attributions:** **Dr. Eric Banister** (`TRIMP` / `HRSS` / impulse-response `LTS`–`STS`–`SB`), **Alberto Minetti et al. (2002)** (Grade-Adjusted Pace), **Carl Foster et al.** (CR-10 `sRPE`), **Monod & Scherrer (1960)** (Critical Power), **Dr. Michele Ferrari** (`VAM`), **Dr. Stephen Seiler** (Polarized 80/20 distribution), **Dr. Tim Gabbett** (`ACWR`), **Joe Friel** (`EF` / `Pw:HR` decoupling benchmarks), and **Wakayoshi et al. (1992)** (`CSS`).
- **Author & Copyright:** Copyright © Bruce H. Kraus. All rights reserved.

---

## 18. Release & Version-Lock Checklist
When cutting a new release (e.g., `v2.2.0` → `v2.3.0`), update all version references in lockstep before tagging so Web, Desktop (Tauri v2), and documentation remain synchronized:

- **Application & Manifests:** `package.json`, `package-lock.json` (root and `packages[""]`), `src/hooks/useSharedSettings.ts`, and `src/components/modals/AboutModal.tsx`.
- **Native Desktop (Tauri v2):** `native-macos/src-tauri-templates/tauri.conf.json` and `native-macos/src-tauri-templates/Cargo.toml`.
- **Documentation & Help:** `README.md` (with `<details open>` release notes), `AGENTS.md`, `src/components/modals/faqData.ts`, `src/components/modals/FAQSection.tsx`, `src/content/inAppMethodology.md`, `docs/METHODOLOGY.md`, `docs/INTELLIGENCE.md`, `docs/LOCAL_BUILD.md`, and `docs/index.html`.

