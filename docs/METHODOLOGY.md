# VeloAnalytics Methodology & Scientific Foundation

## Overview

VeloAnalytics (`v2.6.0`) is built on the principle of **algorithmic transparency**. Unlike proprietary training platforms that treat performance metrics as "black boxes," VeloAnalytics utilizes open-science, peer-reviewed models across cycling, cross-country skiing, running, swimming, and strength training. This ensures that your data is analyzed using consistent, scientifically validated methods that you can inspect and verify.

---

## Core Metrics

### 1. Critical Power (CP)

- **Concept**: The highest power output an athlete can maintain in a quasi-steady state without progressive continuous fatigue (the boundary between heavy and severe exercise domains).
- **Formula**: `Work (Joules) = (CP × t) + W'`
- **Calculation**: Computed via ordinary least squares linear regression on maximal efforts across five durations (`60s` / `1M`, `180s` / `3M`, `300s` / `5M`, `600s` / `10M`, and `1200s` / `20M`) using the Monod and Scherrer 2-Parameter Linear Model, where `CP` is the slope of the Work-vs-Time line and `W'` is the y-intercept (`W = P_max(t) × t`).
- **Auto-Discover (`Settings → General`)**: Evaluates cached cycling `powerCurve` peaks over the trailing `90D` window first (when at least 2 recent rides yield a valid regression), falling back automatically to `All-Time Best Efforts`. Enforces `n ≥ 3`, non-zero denominator, `CP > 50 W`, and `W' ≥ 1,000 J` (`1.0 KJ`), alongside the coefficient of determination `R² = clamp(1 - (SS_res ÷ SS_tot), 0, 1)`. Single-activity estimates (`estimateCPWPrime()`) accept `n ≥ 2` and clamp negative values to `0`.
- **Units (`J` vs. `KJ`)**: `W'` and `W' Balance` (`W'bal`) are stored internally in **Joules (`J`)** (`1 KJ = 1,000 J`). **Manual W' Override** displays the `J` input unit with a live `(XX.X KJ)` helper conversion beneath the field; `WPrimeAnalysis` divides by `1,000` for `KJ` chart displays.
- **Interpretation**: Represents the athlete's true physiological threshold. Efforts above Critical Power draw on a finite anaerobic work battery (`W'`). Higher `R²` (closer to `1.00`) indicates clean linear alignment across sampled durations.

### 2. xPower (IsoPower)

- **Concept**: An estimate of the constant mechanical power that would elicit an equivalent physiological cost as the actual variable power output.
- **Formula**: `xPower = (Average of (25s EWMA Power⁴))^(1/4)`
- **Calculation**:
  1. Apply a 25-second Exponentially Weighted Moving Average (EWMA) to raw power data (reflecting the half-life of oxygen kinetics).
  2. Raise each smoothed power value to the 4th power to account for the non-linear metabolic cost of high-intensity efforts.
  3. Calculate the average of these 4th-power values across the moving duration.
  4. Take the 4th root of that average.
- **Interpretation**: Reflects the physiological strain of stochastic, surge-heavy efforts better than a simple arithmetic average.

### 3. Relative Intensity (RI)

- **Concept**: A dimensionless number that quantifies the intensity of a ride relative to the athlete's current fitness level (CP).
- **Formula**: `RI = xPower / CP`
- **Calculation**: Ratio of xPower to steady-state threshold (Critical Power).
- **Interpretation**:
  - `RI < 0.70`: Active recovery or basic endurance.
  - `0.75 - 0.85`: Steady-state tempo or long-distance racing.
  - `0.85 - 0.95`: Sweet-spot and threshold intervals.
  - `1.00+`: Maximal effort (typically sustainable for up to ~60 minutes).

### 4. BikeScore™

- **Concept**: A quantification of the total training dose of a session, accounting for both duration and intensity.
- **Formula**: `BikeScore = ((t × xPower × RI) / (CP × 3600)) × 100`
- **Calculation**: Since `RI = xPower / CP`, the formula can also be expressed as: `BikeScore = ((t × RI²) / 3600) × 100` (where `t` is elapsed duration in seconds).
- **Interpretation**: Because RI is squared in the underlying math, BikeScore rewards intensity exponentially. Doubling intensity results in 4x the stress score for the same duration. Exactly 100 points represents 1 hour of maximal steady-state threshold effort.

### 5. Efficiency Factor (EF)

- **Concept**: A measure of aerobic efficiency, representing the mechanical output produced per heartbeat.
- **Formula**: `EF = xPower ÷ Average Heart Rate`
- **Calculation**: Ratio of xPower (in Watts) to physiological cost (Average Heart Rate in bpm).
- **Interpretation**: An upward trend in EF over time during standardized steady-state efforts signifies expanding cardiovascular efficiency and aerobic conditioning.

### 6. Performance Management (LTS, STS, SB)

- **Concept**: Based on the Banister Impulse-Response Model, these metrics track the accumulation of training load across selected sports (`All Sports` or adaptive single-sport filters) and its cumulative effect on fitness, fatigue, and form.
- **Formula**:
  - `Fitness (LTS)`: `LTS(today) = LTS(yesterday) + (Load(today) - LTS(yesterday)) ÷ 42`
  - `Fatigue (STS)`: `STS(today) = STS(yesterday) + (Load(today) - STS(yesterday)) ÷ 7`
  - `Form (SB)`: `SB(today) = LTS(yesterday) - STS(yesterday)`
- **Calculation**: Rolling exponentially weighted moving averages of daily training dose (`BikeScore™`, `PaceLoad`, `HRSS`, or `sRPE`, all normalized to 100 pts/hr at threshold) using standard time constants (42 days for LTS, 7 days for STS).
- **Interpretation**:
  - `LTS (Long Term Stress / Fitness)`: Multi-week chronic training base.
  - `STS (Short Term Stress / Fatigue)`: Acute training strain from recent days.
  - `SB (Stress Balance / Form)`: Freshness indicator. Positive numbers indicate freshness and race readiness; negative numbers indicate productive overload.

### 7. Fatigue-Adjusted W' Balance (W'bal)

- **Concept**: A real-time dynamic model tracking remaining anaerobic work capacity battery above Critical Power.
- **Formula**:
  - Depletion (`Power > CP`): `W'bal(t) = W'bal(t-1) - (Power - CP) × dt`
  - Recovery (`Power ≤ CP`): `W'bal(t) = W'bal(t-1) + (W'ceiling - W'bal(t-1)) × (1 - exp(-dt / τ_adjusted))`
- **Calculation**: Implements the Skiba Differential Model with fatigue non-stationarity adjustments:
  1. Recovery time constant (τ) slows by approx. 15% per 1000 kJ of cumulative mechanical work.
  2. Maximum anaerobic capacity ceiling (W'ceiling) decays by approx. 5% per 1000 kJ of cumulative mechanical work.
- **Interpretation**: Quantifies matches burned and dynamic recharge during surges, accounting for long-ride fatigue.

### 8. Aerobic Decoupling (Pw:HR & Pa:HR)

- **Concept**: Measures physiological drift between mechanical/locomotor output and cardiovascular strain during a steady-state effort (`Pw:HR` using Power in cycling; `Pa:HR` using Speed/Pace in running, rowing, hiking, and XC skiing).
- **Formula**: `Decoupling % = ((Ratio_Half1 - Ratio_Half2) ÷ Ratio_Half1) × 100%`
- **Calculation**: Ratio of Average Power or Speed to Average Heart Rate in the first half of a session compared to the second half (`Ratio = Output ÷ HR`).
- **Interpretation**: A decoupling rate greater than 5% signals cardiovascular drift, aerobic fatigue, or thermal/hydration strain.

---

## Multisport Open-Science Load, XC Skiing & Strength

Every sport in VeloAnalytics normalizes training dose onto a unified **100 points per hour at threshold** scale without proprietary black-box terms, enabling accurate combined and per-sport **Performance Management (LTS / STS / SB)** curves.

### 9. PaceLoad (Running & Swimming)

- **Running (Minetti Grade-Adjusted Pace)**:
  - **Concept**: Normalizes variable hill running speed against metabolic gradient cost relative to flat running (`3.6 J/kg/m`) using the Minetti et al. (2002) polynomial.
  - **Formula**: `Cost(g) = 155.4g⁵ - 30.4g⁴ - 43.3g³ + 46.3g² + 19.5g + 3.6`, `GAP_Speed = Speed × clamp(Cost(g) ÷ 3.6, 0.55, 3.2)`, `PaceLoad = (t ÷ 3600) × (EWMA_25s_4thRoot(GAP_Speed) ÷ Threshold_Speed)² × 100`
  - **Calculation**: Smooths instantaneous GAP velocity with a 25-second EWMA, applies 4th-power metabolic weighting over moving duration, compares against configured Threshold Run Pace (`MIN/KM`), and scales quadratically.
- **Swimming (Critical Swim Speed Hydrodynamic Scaling)**:
  - **Concept**: Models water drag resistance, which scales approximately with the cube of velocity rather than quadratically.
  - **Formula**: `PaceLoad = Active_Hours × (Swim_Speed ÷ CSS)³ × 100`
  - **Calculation**: Evaluates active pool lengths (excluding rest intervals) against Critical Swim Speed (`CSS` in `MIN/100M`).

### 10. Heart Rate Stress Score (HRSS)

- **Concept**: Open-science Banister Heart-Rate Reserve (HRR) Training Impulse normalized to 100 points per hour at Lactate Threshold Heart Rate (~88% HRR).
- **Formula**: `HRR = (HR - RestingHR) ÷ (MaxHR - RestingHR)`, `TRIMP = Σ((dt ÷ 60) × HRR × 0.64 × e^(1.92 × HRR))`, `HRSS = (TRIMP ÷ TRIMP_LTHR_1hr) × 100`
- **Calculation**: Integrates second-by-second heart-rate samples (or scalar `Avg HR × Duration` when point streams are absent) and divides by the 60-minute reference TRIMP at 88% HRR. Primary telemetry load model for **Cross-Country Skiing**, hiking, rowing, strength sessions with HR telemetry, and rides without power meters.

### 11. Session RPE Load (sRPE) & Implied Relative Intensity

- **Concept**: Subjective training stress quantification based on Foster's CR-10 (`1–10`) Session-RPE scale when neither power nor heart rate telemetry is recorded.
- **Formula**: `sRPE = (t ÷ 3600) × (RPE ÷ 10)² × 100`, `Implied_RI = √(Load ÷ ((t ÷ 3600) × 100))`
- **Interpretation**: RPE 10 for 1 hour equals 100 points; RPE 7 for 1 hour equals 49 points. `Implied_RI` allows multisport `HRSS`, `PaceLoad`, and `sRPE` sessions to plot consistently alongside cycling `BikeScore™` on the daily intensity sub-lane.

### 12. Cross-Country Skiing (XC Skiing / XC SKI)

- **Classification**: Automatically mapped from `.FIT` sport enums (`sport = 12` or `cross_country_skiing`, `skate_skiing`, `classic_skiing`, `nordic`, `roller_skiing`) and Garmin Connect sync.
- **Snow-Adjusted Modeling**: Because snow friction varies widely with ambient temperature, moisture, and wax, VeloAnalytics intentionally prioritizes **HRSS** (with `sRPE` fallback) rather than running `PaceLoad`, while reporting dual speed (`KM/H`) and pace (`MIN/KM`), elevation gain, `Efficiency Factor (Speed ÷ Avg HR)`, and `Pa:HR` aerobic decoupling.

### 13. Strength & Sets Biomechanical Modeling

- **Tonnage & Sequential Set Architecture**: Active working sets from `.FIT` set messages or manual templates are numbered chronologically (`1..N`) alongside `Exercise`, conditional `.FIT` `Time` and `Rest` columns, `Reps`, `Weight` (`KG` or `LBS`), and `Volume`.
- **Formula**: `Total Tonnage = Σ(Reps × Weight)` across all active sets (`setType ≠ 'rest'`).
- **Movement-Pattern Analysis**: Velo Coach groups sets automatically into `lowerCompound`, `upperPull`, `upperPush`, `coreStability`, and `conditioning` distributions and evaluates balance against the athlete's **Multisport Coaching Context ("Sport CV")**.

---

## Health, Wellness & Biomechanics

### 14. Wellness & Physiological Recovery

- **Concept**: Integrating life-stress, sleep telemetry, and autonomic recovery data into performance analysis.
- **Metrics Tracked**:
  - `Initial Readiness`: Standard readiness metric provided by source sensors (Garmin/Oura).
  - `Sleep Quality`: A multi-parametric index (0-100) combining duration, quality, and sleep stages.
  - `Overnight HRV`: Root Mean Square of Successive Differences (RMSSD) between heartbeats, evaluated against a rolling 7-day baseline.

#### Garmin Connect Ingestion Architecture & Supported Formats

VeloAnalytics implements an automated multi-range ingestion pipeline that accepts official Sleep and HRV Status CSV exports from Garmin Connect:

1. **1-Day Vertical Key-Value Exports**: Contains granular single-night telemetry including overall Sleep Score, sleep stages (deep, light, REM, awake), resting heart rate, pulse oximetry (SpO₂ average and minimum), awake respiration rate, and overnight HRV status.
2. **7-Day & 4-Week Tabular Exports**: Chronological daily rows recording continuous metrics (sleep scores, total sleep time, deep sleep percentages, awake times, and daily overnight HRV readings).
3. **1-Year Macro Aggregates (Weekly Averages)**: Multi-month reporting where each entry represents a 7-day rolling period. The engine parses the date bounds and anchors the weekly aggregate values to the interval end-date, enabling long-term baseline history.
4. **Non-Destructive Metric Merging**: Importing overlapping files merges data safely by date. Uploading a 1-year macro file establishes baseline continuity, while subsequent uploads enrich existing dates without overwriting them with blank values.
5. **Robust Date Normalization**: Standardizes all timestamps to ISO `YYYY-MM-DD` with defensive parsing guards preventing runtime exceptions across locale variations.

### 15. Experimental Velo Readiness (Opt-in)

- **Concept**: A hypothesized weighted algorithm designed to approximate aggregate physiological readiness by combining sleep quality, autonomic status, and chronic training load using Non-Linear Multiplicative Inhibitors.
- **Component Scoring**:
  - `Weighted Base`: `(Sleep × 0.35) + (Recovery × 0.25) + (HRV × 0.20) + (Load × 0.20)`
  - `Pillar Suppression`: The Weighted Base is modified by your weakest metric using a 30/70 mix: `Final = (Base × 0.30) + (Base × 0.70 × (WorstPillar ÷ 100))`. This reflects "Veto Logic" where one failure point suppresses but does not erase success points.
- **Multiplicative Inhibitors & Suppressors**:
  - `HRV Status Warning`: If overnight HRV is below your 7-day baseline minimum, it acts as a primary suppression pillar.
  - `Sleep Debt Deduction`: If last night's sleep was less than 6 hours, a flat 15-point deduction is applied.
  - `Recovery Hard Caps`: Estimated Recovery > 48h compresses score toward a floor of 25; > 24h caps score at 55.
  - `ACWR Interpretation`: If Acute:Chronic Workload Ratio > 1.4, score is capped at 40 to reflect heightened overtraining risk.
  - `Relative Intensity Spike Suppression`: If a single session's Training Load (`BikeScore™`, `PaceLoad`, `HRSS`, or `sRPE`) exceeds 5.0× your current CTL (`LTS`), the Load Pillar drops to 0 to prevent excessive load from presenting as positive readiness.

> **Note:** Experimental Velo Readiness must be enabled in **Settings > General → Velo Readiness (VRS)**.

### 16. Health & Systemic Metrics (PulseOX & Respiration)

- **Concept**: Tracking fundamental physiological indicators to detect early signs of illness, high-altitude adaptation, or systemic stress.
- **Metrics Tracked**:
  - `PulseOX (Oxygen Saturation)`: Percentage of oxygen-saturated hemoglobin in the blood. Significant deviations from personal baselines (typically 94-99% at sea level) indicate respiratory strain or poor recovery.
  - `Respiration Rate`: Measured in breaths per minute (bpm). Elevated resting respiration rate is an early indicator of sympathetic nervous system dominance, often preceding HRV drops during onset of illness or overtraining.

### 17. Cycling Dynamics & Biomechanical Modeling

- **Concept**: Comprehensive per-stroke biomechanical analysis, bilateral kinetic asymmetry, and pedal cleat pressure distribution derived from dual-sided pedal telemetry (Garmin Rally/Vector, Favero Assioma DUO/PRO).

#### 17.1 Three-Tier Synchronized Architecture

1. **Tier 1 (Metric Analysis Timeline)**: Continuous physiological and environmental time-series (Power, Cadence, Heart Rate, Speed, Elevation, Temperature) with unified cross-hair scrubbing.
2. **Tier 2 (Cycling Dynamics Timeline)**: High-resolution continuous scatter streams organized by canonical biomechanical hierarchy:
   - Left/Right Balance (0–100% with a central 50/50 reference line).
   - Platform Center Offset (Cartesian scatter channels centered at 0 mm with whole-ride averages).
   - Power Phase Start & End (angular stroke sectors relative to Top Dead Center 0°).
   - Rider Position (seated vs. standing transitions).
   - Torque Effectiveness & Pedal Smoothness percentages.
   - Dual-mode controls: Time vs. Distance modes, Metric vs. 6-Zone Intensity mapping, and 30-Second Rolling Trend Baseline.
3. **Tier 3 (Cycling Dynamics Biomechanical Overview)**: Structural polar vector dials and anatomical pedal models:
   - 360° Circular Crank Dials with cardinal clock references (TDC 0°, 90°, BDC 180°, 270°), drive start/end badges, and peak torque range badges.
   - Anatomical Pedal PCO diagrams with bilateral lateral force translation.
   - Position & Power Breakdown (seated vs. standing durations, percentages, and mean power).
   - Peak sliding window dynamics (5s, 1m, 5m, 20m).
4. **Global Scrubber Synchronization & State Locking**: A centralized root state cross-wires all three tiers with the GPS Route Map. Freezing the scrubber pins the athlete's exact geographic coordinate and renders single-stroke polar dials.

#### 17.2 30-Second Rolling Trend Baseline Model

- **Concept**: Low-pass filtered baseline trend analysis that filters out stochastic pedaling noise from road micro-variations and gear shifts.
- **Formula**: `Trend_30s(t) = Mean of metric values within [t - 15s, t + 15s] (Window = 30 seconds)`
- **Biomechanical Significance**: Superimposes smoothed trendlines across L/R Balance, PCO, and Power Phase to identify progressive balance decay or outward cleat drift during sustained threshold intervals.

#### 17.3 Instantaneous Live Stroke vs. Habitual Baseline Overlay

- **Live Stroke Mode**: Renders the exact propulsive Power Phase and Peak Power Phase sectors executed during that specific crank revolution along with instantaneous power, cadence, and rider position.
- **Habitual Baseline Overlay**: Simultaneously projects the whole-ride mean propulsive arc (mean θ_start to mean θ_end) as a dashed circular baseline along the dial track, enabling immediate visual comparison between transient bursts and habitual baseline pedaling.

#### 17.4 Platform Center Offset (PCO) & Anatomical Coordinate System

- **Concept**: Measures the lateral deviation of applied force relative to the geometric center of the pedal spindle (in millimeters, mm).
- **Directional Standard**:
  - `Positive (+ mm)`: Force biased Outboard (laterally away from bicycle frame center line).
  - `Negative (- mm)`: Force biased Inboard (medially toward bicycle frame and crank arm).
- **Anatomical Geometry**:
  - Left Pedal: Outboard (+) translates laterally outward; Inboard (-) translates medially inward.
  - Right Pedal: Outboard (+) translates laterally outward; Inboard (-) translates medially inward.
- **Safety Clamping**: `PCO_visual = max(-15, min(15, PCO_raw))` restricts indicator translation to ±15 mm to prevent visual distortion while preserving 100% numerical fidelity in readouts. Neutral target is 0 ± 2 mm.

#### 17.5 Angular Power Phase (PP) & Peak Power Phase (PPP)

- **Power Phase (PP)**: The angular arc of the crank revolution (0°–360° clockwise from Top Dead Center at 0°) where positive propulsive drive torque is produced (typically 10°–25° to 200°–220°).
- **Peak Power Phase (PPP)**: The angular sector where the concentrated top 50% of propulsive drive torque is produced (typically 65°–115°).

#### 17.6 Torque Effectiveness (TE) & Pedal Smoothness (PS)

- **Torque Effectiveness (TE)**: `TE = ((Torque_positive + Torque_negative) / Torque_positive) × 100%`. Quantifies the ratio of propulsive torque to gross torque generated per revolution (100% indicates zero resistive backstroke drag).
- **Pedal Smoothness (PS)**: `PS = (Power_average / Power_peak) × 100%`. Quantifies mechanical uniformity of power production throughout the 360° rotation (typical road cyclists: 15–25%).

#### 17.7 Conditional Visibility & Graceful Fallback

- Cycling Dynamics requires dual-sided pedal telemetry. When a ride is recorded using single-sided meters or indoor smart trainers, the parser sets `hasDynamics = false`, preserving an uncluttered interface by leaving dynamics charts and lanes unrendered.

#### 17.8 Cycling Dynamics Data Export Architecture

VeloAnalytics provides a native export engine that extracts raw biomechanical data into standard RFC 4180 CSV files and high-resolution PNG imagery:

1. **Dynamics Time-Series Data (`CyclingDynamicsCharts.tsx`)**:
   - `Purpose`: Second-by-second continuous stroke telemetry for Python, R, or GoldenCheetah analysis.
   - `Filename`: `veloanalytics_dynamics_timeseries_[activity_name]_[timestamp].csv`
   - `Schema`: Timestamp, Elapsed Seconds, Distance, Power, Cadence, L/R Balance, Left/Right PCO, Left/Right Power Phase Start/End/Arc, Left/Right Peak Power Phase Start/End/Arc, Rider Position.
2. **Dynamics Rolling Trends (`CyclingDynamicsCharts.tsx`)**:
   - `Purpose`: Low-pass filtered 30s trend analysis isolating macro biomechanical drift.
   - `Filename`: `veloanalytics_dynamics_trends_[activity_name]_[timestamp].csv`
   - `Schema`: Timestamp, Elapsed Seconds, Distance, Power, Cadence, L/R Balance 30s Trend, Left/Right PCO 30s Trend, Left/Right PP Start/End 30s Trend.
3. **Dynamics Summary & Position Breakdown (`CyclingDynamicsSection.tsx`)**:
   - `Purpose`: Macroscopic whole-ride summary paired with seated vs. standing posture partitioning.
   - `Filename`: `veloanalytics_dynamics_summary_[activity_name]_[timestamp].csv`
   - `Schema`: Global baselines (duration, distance, mean power, cadence, balance, PCO) and seated vs. standing comparative breakdowns.
4. **Peak Power Window Dynamics (`CyclingDynamicsSection.tsx`)**:
   - `Purpose`: Biomechanical execution under maximal anaerobic, glycolytic, and aerobic strain across Mean Maximal Power duration windows (5s, 1m, 5m, 20m, 60m).
   - `Filename`: `veloanalytics_peak_power_dynamics_[window]_[activity_name]_[timestamp].csv`
   - `Schema`: Window duration, timestamps, mean power, windowed balance, PCO, and angular power phase metrics.
5. **High-Resolution Visual PNG Export Pipeline**:
   - High pixel ratio vector rasterization for coaching dossiers, bike fitting reports, and clinical analysis.

### 18. Longitudinal Efficiency, Time-in-Zone &amp; Seasonal Peak Trends

- **Aerobic Efficiency Trends (`EF` &amp; `Pace EF`)**:
  - **Concept**: Tracks session-level aerobic output per heartbeat over 30D, 90D, 180D, and ALL-time windows alongside a 5-session trailing trendline and `Pw:HR` / `Pa:HR` decoupling percentages (`<5%` nominal, `5–10%` moderate drift, `>10%` elevated strain).
  - **Formula**: `Power EF = xPower ÷ Avg HR` (`W/BPM`); `Pace EF = Speed (M/MIN) ÷ Avg HR`
- **Weekly &amp; Monthly Time-in-Zone Distribution**:
  - **Concept**: Quantifies training intensity distribution across `Power (Z1–Z7)`, `Heart Rate (Z1–Z5)`, and `Pace (Z1–Z5)` in `Hours` or `% Share` to track polarized endurance ratios (`Base Z1–Z2`, `Tempo/Threshold Z3–Z4`, `High Intensity Z5+`).
  - **Calculation**: Sums per-second zone allocations (`powerZoneSeconds`, `hrZoneSeconds`, `paceZoneSeconds`) indexed cleanly per session in IndexedDB with adaptive sport filtering. In multisport views (including strength sessions recorded with HR straps), the chart defaults to `Heart Rate` zones so every sport contributes on a unified intensity scale.
- **Seasonal Peak Power &amp; Interval Slice Analysis**:
  - **Concept**: Evaluates longitudinal `1M` (`60s`), `5M` (`300s`), and `20M` (`1200s`) Mean Maximal Power progression alongside `Session CP` across months or individual sessions, paired with interactive drag-to-zoom **Interval Slice Summaries** in Metric Analysis (`Duration`, `Distance`, `Avg Power`, `xPower`, `KJ`, `HR`, `Cadence`, `Pace/Speed`, and `Ascent`) across both stacked **Lanes** and overlaid **Combined** multi-axis chart views.

### 19. Morning Briefing, ACWR Guardrails &amp; Readiness / VRS vs. Form (`SB`) Overlay

- **Morning Briefing (Offline-First Daily Synthesis)**:
  - **Concept**: Combines overnight Sleep Score, HRV baseline status, Resting Heart Rate, Banister `LTS`/`STS`/`SB`, **Acute:Chronic Workload Ratio (`ACWR`)**, and trailing 7-day Time-in-Zone polarization deterministically on-device without LLM calls.
  - **Formula**: `ACWR = STS ÷ LTS` (7-day acute EMA ÷ 42-day chronic EMA).
  - **Guardrails**: `ACWR > 1.35` triggers cautionary Z1/Z2 recovery consolidation guidance in Morning Briefing; `ACWR > 1.4` caps opt-in `VRS` at `40`.
- **Readiness / VRS vs. Form (`SB`) Correlation &amp; Recovery Overlay**:
  - **Concept**: Pairs your active daily readiness score (`0–100` — Standard Readiness by default, or opt-in 5-pillar `VRS` when enabled in Settings → General) directly against Banister Stress Balance (`Form (SB) = LTS - STS`) across 14D, 30D, and 60D horizons inside Recovery Status.
  - **Interpretation**: Positive `SB` paired with suppressed readiness indicates non-training life stress or sleep debt, whereas deeply negative `SB` paired with rebounding readiness confirms productive overload tolerance.

### 20. Torque-Cadence Quadrant Analysis &amp; Climb `VAM`

- **Crank Torque (Quadrant Analysis)**:
  - **Concept**: Separates power output into neuromuscular force (`Torque`, `N·M`) and contractile speed (`Cadence`, `RPM`) relative to threshold `CP` force crosshairs (`85 RPM` reference or session average cadence).
  - **Formula**: `Torque (N·M) = (Power × 60) ÷ (2 × π × Cadence)`; `CP Reference Torque = (CP × 60) ÷ (2 × π × RefCadence)`
  - **Classification**:
    - `Q1 Sprint / Surge`: `Cadence ≥ RefCadence` and `Torque ≥ RefTorque`
    - `Q2 Climb / Grinding`: `Cadence < RefCadence` and `Torque ≥ RefTorque`
    - `Q3 Recovery / Easy`: `Cadence < RefCadence` and `Torque < RefTorque`
    - `Q4 Tempo Spin`: `Cadence ≥ RefCadence` and `Torque < RefTorque`
- **Climb `VAM` (Velocità Ascensionale Media)**:
  - **Concept**: Measures sustained vertical climbing velocity in vertical meters climbed per hour (`M/H`).
  - **Formula**: `VAM = (Ascent_M ÷ Duration_s) × 3600`; `Avg Grade % = (Ascent_M ÷ Distance_M) × 100`
  - **Calculation**: Filters barometric/GPS altitude with a 5-point moving average, isolates continuous ascending climbs (`≥ 60s`, `≥ 15–25 M` ascent tolerating brief `≤ 15s` flat/dip interruptions), and computes `VAM (M/H)`, gradient, climbing power (`W`), and weight-normalized `W/KG`.

---

## Attributions & Legal Notes

### Scientific Credit

- **Dr. Philip Friere Skiba (PhysFarm)**: Developer of the `BikeScore™`, `xPower`, and `W' Balance` dynamic continuous integral and exponential recovery algorithms.
- **Dr. Eric Banister**: Developed the original `TRIMP` (Training Impulse) model in the 1970s, the mathematical foundation of `HRSS` and impulse-response (`LTS` / `STS` / `SB`) modeling.
- **Alberto Minetti et al. (2002)**: Authors of the gradient metabolic cost of running equation powering `PaceLoad` Grade-Adjusted Pace.
- **Carl Foster et al.**: Developers of the CR-10 Session-RPE (`sRPE`) training load scale.
- **Monod & Scherrer (1960)**: Proposed the original Critical Power two-parameter linear work-time model.
- **Dr. Andrew Coggan & Hunter Allen**: Pioneers of power-based training frameworks and **Quadrant Analysis** (`Q1–Q4` effective pedal force vs. cadence) whose conceptual contributions popularized quantitative endurance analysis.
- **Dr. Michele Ferrari**: Popularized **VAM** (*Velocità Ascensionale Media*, `M/H`) for standardized vertical climbing velocity evaluation.
- **Dr. Stephen Seiler**: Pioneer of the **Polarized 80/20 Training Intensity Distribution** model (`Z1–Z2` / `Z3–Z4` / `Z5+`) framing Time-in-Zone and Morning Briefing polarization metrics.
- **Dr. Tim Gabbett**: Developer of the **Acute:Chronic Workload Ratio (`ACWR = STS ÷ LTS`)** framework informing VeloAnalytics workload-spike guardrails (`> 1.35` caution, `> 1.4` VRS cap).
- **Joe Friel**: Popularized practical **Aerobic Decoupling (`Pw:HR` / `Pa:HR`)** and **Efficiency Factor (`EF`)** endurance benchmarks (`<5%`, `5–10%`, `>10%`).
- **Wakayoshi et al. (1992)**: Established **Critical Swimming Velocity / Critical Swim Speed (`CSS`)**, powering swimming `PaceLoad` hydrodynamic scaling.

### Open Source Heritage

VeloAnalytics acknowledges the **GoldenCheetah** project for its leadership in implementing open-science cycling metrics and providing a benchmark for transparent algorithm verification.

---

## Technical Implementation

The source code for these calculations lives in `src/services/metrics.ts`, `src/services/sportUtils.ts`, `src/services/biomechanicsService.ts`, and `src/services/intelligence/`. All calculations execute locally on your device; your raw `.FIT` telemetry is never uploaded to a server. Copyright © Bruce H. Kraus. All rights reserved.
