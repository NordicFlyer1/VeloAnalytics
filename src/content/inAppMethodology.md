# Performance Insights & Methodology

*VeloAnalytics v2.6.0 is built on the principle of **algorithmic transparency**. We utilize peer-reviewed, open-science models across cycling, cross-country skiing, running, swimming, and strength training so you can inspect and verify the math that defines your fitness.*

> **Reference Notice:** This in-app guide summarizes core concepts and calculation logic for practical athletic review. For complete mathematical proofs, algorithm specifications, and extended developer documentation, refer to `docs/METHODOLOGY.md` in the project repository.

---

## 1. Core Cycling & Endurance Metrics

### Critical Power (CP)

- **Concept**: The highest power output an athlete can sustain in a quasi-steady state without progressive continuous fatigue (typically 45–60 minutes).
- **Formula**: `Work (Joules) = (CP × t) + W'`
- **Calculation**: Solved via linear regression across your best efforts (`1M`, `3M`, `5M`, `10M`, and `20M`) using the Monod & Scherrer 2-Parameter Linear Model, where `CP` is the slope of the Work-vs-Time line and `W'` is the y-intercept.
- **Auto-Discover (`Settings → General`)**: Evaluates your trailing `90D` cycling `powerCurve` peaks first (falling back to `All-Time` if fewer than 2 recent rides yield a valid fit) alongside your active ride, enforcing `n ≥ 3`, `CP > 50 W`, and `W' ≥ 1,000 J`, and displaying curve-fit `R²` (`0.00–1.00`).
- **Units (`J` vs. `KJ`)**: `W'` and `W' Balance` are stored internally in Joules (`J`, where `1 KJ = 1,000 J`). **Manual W' Override** accepts `J` with a live `(XX.X KJ)` helper readout beneath the input.

### xPower (IsoPower)

- **Concept**: An estimate of the constant mechanical power that would elicit an equivalent physiological cost as the actual variable power output.
- **Formula**: `xPower = (Average of (25s EWMA Power⁴))^(1/4)`
- **Calculation**: Applies a 25-second Exponentially Weighted Moving Average (EWMA) to raw power (matching oxygen kinetics half-life), raises smoothed values to the 4th power to weight metabolic intensity, averages them across moving duration, and extracts the 4th root.

### Relative Intensity (RI)

- **Concept**: A dimensionless scalar quantifying effort intensity relative to Critical Power (or implied threshold pace/HRR in multisport sessions).
- **Formula**: `RI = xPower ÷ CP` (Cycling) or `RI = √(Load ÷ ((t ÷ 3600) × 100))` (Implied Multisport RI)
- **Interpretation**:
  - `RI < 0.70`: Active recovery or basic endurance.
  - `0.75 – 0.85`: Steady-state tempo or long-distance pacing.
  - `0.85 – 0.95`: Sweet-spot and threshold intervals.
  - `1.00+`: Maximal threshold effort (typically sustainable for up to ~60 minutes).

### BikeScore™ & Training Dose

- **Concept**: Quantifies total physiological training stress accounting for both duration and intensity.
- **Formula**: `BikeScore = ((t × xPower × RI) ÷ (CP × 3600)) × 100`
- **Substituted Formula**: `BikeScore = ((t × RI²) ÷ 3600) × 100` (where `t` is elapsed duration in seconds).
- **Insight**: Because RI is squared, high-intensity efforts are weighted exponentially over steady cruising. Exactly 100 points represents 1 hour at steady-state CP.

### Efficiency Factor (EF)

- **Concept**: Aerobic engine output produced per heartbeat.
- **Formula**: `EF = xPower ÷ Average Heart Rate` (Cycling) or `EF = Speed (M/MIN) ÷ Average Heart Rate` (Pace-based sports)
- **Insight**: Upward longitudinal trends during standardized steady-state efforts indicate expanding cardiovascular stroke volume and aerobic conditioning.

### Performance Management (LTS, STS, SB)

Based on the **Banister Impulse-Response Model** with adaptive sport filtering (`All Sports` or individual sports):

- **Fitness (LTS)**: `LTS(today) = LTS(yesterday) + (Load(today) - LTS(yesterday)) ÷ 42` (42-day rolling exponential base).
- **Fatigue (STS)**: `STS(today) = STS(yesterday) + (Load(today) - STS(yesterday)) ÷ 7` (7-day rolling acute workload).
- **Form (SB)**: `SB(today) = LTS(yesterday) - STS(yesterday)`. Positive values denote freshness and tapering; negative values denote productive training overload.
- **Daily Impulse Tracking**: Discrete daily sessions are quantified by **Training Load** (`BikeScore™`, `PaceLoad`, `HRSS`, or `sRPE`) and **Relative Intensity (RI)**. Scaling daily inputs independently from multi-week rolling curves prevents scale distortion while preserving form resolution.

### Fatigue-Adjusted W' Balance (W'bal)

Real-time tracking of remaining anaerobic work capacity battery expendable above Critical Power:

- **Depletion** (`Power > CP`): `W'bal(t) = W'bal(t-1) - (Power - CP) × dt`
- **Recovery** (`Power ≤ CP`): `W'bal(t) = W'bal(t-1) + (W'ceiling - W'bal(t-1)) × (1 - e^(-dt ÷ τ_adjusted))`
- **Fatigue Adjustments**:
  - Recovery time constant (τ) slows by approx. 15% per 1,000 KJ of cumulative work.
  - Maximum capacity ceiling (W'ceiling) decays by approx. 5% per 1,000 KJ of cumulative work.

### Aerobic Decoupling (Pw:HR & Pa:HR)

- **Concept**: Measures output-to-heart-rate drift between the first and second halves of steady efforts (`Pw:HR` using Power on the bike; `Pa:HR` using Speed/Pace in running, rowing, hiking, and XC skiing).
- **Formula**: `Decoupling % = ((Ratio_Half1 - Ratio_Half2) ÷ Ratio_Half1) × 100%`
- **Insight**: A drift greater than 5% signals aerobic fatigue, thermal stress, or dehydration.

### Longitudinal Efficiency, Time-in-Zone &amp; Seasonal Peak Trends

- **Aerobic Efficiency (EF &amp; Pace EF) Trends**: Tracks session `EF` (`xPower ÷ Avg HR`) and `Pace EF` (`M/MIN ÷ Avg HR`) with a rolling 5-session trendline alongside `Pw:HR` / `Pa:HR` decoupling (`<5%` green, `5–10%` amber, `>10%` red) across `30D`, `90D`, `180D`, and `ALL` windows.
- **Time-in-Zone Distribution**: Aggregates per-session telemetry into `Weekly` or `Monthly` stacked bars across `Power (Z1–Z7)`, `Heart Rate (Z1–Z5)`, and `Pace (Z1–Z5)` in `Hours` or `% Share` to monitor polarized intensity balance (`Base Z1–Z2`, `Tempo/Threshold Z3–Z4`, `High Intensity Z5+`). In multisport views (including strength sessions with HR telemetry), it defaults to `Heart Rate` zones so every sport contributes on a unified scale.
- **Seasonal Peak Power &amp; CP**: Plots monthly or per-session `1M`, `5M`, and `20M` Mean Maximal Power peaks alongside `Session CP` across the season, complementing single-ride drag-to-zoom **Interval Slice Summaries** in Metric Analysis.

---

## 2. Multisport Open-Science Load, XC Skiing & Strength

Every sport in VeloAnalytics normalizes training dose onto the common **100 points per hour at threshold** scale without relying on proprietary trademarks:

### PaceLoad (Running & Swimming)

- **Running (Minetti GAP)**: Adjusts instantaneous speed for terrain gradient using the Minetti (2002) polynomial energy cost of running (`155.4g⁵ - 30.4g⁴ - 43.3g³ + 46.3g² + 19.5g + 3.6`, divided by flat cost `3.6 J/kg/m`), applies a 25s EWMA and 4th-power weighting, compares against Threshold Run Pace (`IR = Normalized_GAP ÷ Threshold_Speed`), and computes `PaceLoad = (t ÷ 3600) × IR² × 100`.
- **Swimming (CSS Cubic Hydrodynamic Scaling)**: Evaluates active pool lengths against Critical Swim Speed (`IR = Swim_Speed ÷ CSS`), applying cubic drag scaling: `PaceLoad = Active_Hours × IR³ × 100`.

### Heart Rate Stress Score (HRSS)

- **Concept**: Open-science Banister Heart-Rate Reserve (HRR) Training Impulse normalized to 100 points per hour at Lactate Threshold Heart Rate (~88% HRR).
- **Formula**: `HRR = (HR - RestingHR) ÷ (MaxHR - RestingHR)`, `TRIMP = Σ((dt ÷ 60) × HRR × 0.64 × e^(1.92 × HRR))`, `HRSS = (TRIMP ÷ TRIMP_LTHR_1hr) × 100`
- **Multisport Use**: Primary telemetry load engine for **Cross-Country Skiing**, hiking, rowing, strength sessions with HR straps, and rides without power meters.

### Session RPE Load (sRPE)

- **Concept**: Foster CR-10 subjective exertion model scaled to the 100 pts/hr baseline when power and heart rate telemetry are unavailable (such as gym strength sessions or Quick-Log workouts).
- **Formula**: `sRPE = (t ÷ 3600) × (RPE ÷ 10)² × 100`
- **Scale**: RPE 10 for 1 hour = 100 points; RPE 7 for 1 hour = 49 points.

### Cross-Country Skiing (XC Skiing / XC SKI)

- **Ingestion**: Automatically classified from Garmin `.FIT` sport enums (`cross_country_skiing`, `skate_skiing`, `classic_skiing`, `roller_skiing`, or sport ID `12`) and Garmin Connect sync.
- **Load & Metrics**: Prioritizes Banister **HRSS** (with `sRPE` fallback) rather than pace load because snow glide friction varies dramatically with temperature and wax. Displays dual speed (`KM/H`) and pace (`MIN/KM`), `Pa:HR` aerobic decoupling, and elevation gain.

### Strength & Sets Telemetry

- **Garmin-Aligned Table**: Organizes recorded `.FIT` set messages and manual templates into chronological active `Sets` (`1..N`), `Exercise`, conditional `Time` and `Rest` columns, `Reps`, `Weight` (`KG` or `LBS`), `Volume`, and `Action` controls.
- **Tonnage Formula**: `Total Tonnage = Σ(Reps × Weight)` across all active sets.
- **Coaching Context**: Classifies exercises into biomechanical movement patterns (`lowerCompound`, `upperPull`, `upperPush`, `coreStability`, `conditioning`) inside Velo Coach alongside your **Multisport Coaching Context ("Sport CV")**.

---

## 3. Wellness & Autonomic Recovery

### Sleep, HRV, and Garmin Connect Integration

- **Direct Garmin Connect Personal API Sync**: Direct 1-click sync imports multisport workouts in native `.FIT` format alongside granular sleep architecture (Deep, Light, REM, Awake) and overnight HRV data directly into local storage.
- **Overnight HRV (RMSSD)**: Evaluated continuously against your personal rolling **7-day baseline** to identify autonomic balance and systemic readiness.
- **Automated Ingestion & Merging**: Ingests 1-day, 7-day, 4-week, and 1-year Garmin Connect CSV exports cleanly with non-destructive date deduplication.

### Experimental Velo Readiness (Opt-in)

Approximates physiological readiness using a multi-pillar foundation modified by **Non-Linear Multiplicative Inhibitors**:

- **Weighted Base**: `(Sleep × 0.35) + (Recovery × 0.25) + (HRV × 0.20) + (Load × 0.20)`
- **Pillar Suppression**: `Final = (Base × 0.30) + (Base × 0.70 × (WorstPillar ÷ 100))`
- **Non-Linear Suppressors**:
  - `HRV Warning`: Overnight HRV below 7-day baseline minimum suppresses overall readiness.
  - `Sleep Debt`: Sleep under 6 hours incurs a flat 15-point deduction.
  - `Recovery Caps`: Estimated recovery > 48h compresses score toward 25; > 24h caps score at 55.
  - `ACWR Guard`: Acute:Chronic Workload Ratio > 1.4 caps score at 40 to protect against overtraining.
  - `Load Spike Guard`: Single-session Training Load > 5.0× CTL drops the load pillar to 0 to prevent illness flare-ups during recovery.
- **Readiness / VRS vs. Form (SB) Overlay**: Correlates your active daily readiness score (`0–100` — Standard Readiness by default, or `VRS` when enabled in Settings → General) against Banister `Form (SB)` (`LTS - STS`) on synchronized dual axes in Recovery Status to detect when training overload suppresses autonomic readiness.
- **Morning Briefing & ACWR Guardrails**: Synthesizes overnight Sleep Score, HRV baseline, Resting Heart Rate, Banister `LTS`/`STS`/`SB`, **Acute:Chronic Workload Ratio (`ACWR = STS ÷ LTS`)**, and trailing 7-day Time-in-Zone polarization completely offline on-device. Values of `ACWR > 1.35` trigger cautionary recovery guidance inside Morning Briefing, while `ACWR > 1.4` caps `VRS` at `40`.

### Health & Systemic Metrics (PulseOX & Respiration)

- **PulseOX (Oxygen Saturation)**: Percentage of oxygen-saturated hemoglobin in the blood. Sustained drops below personal baselines (typically 94–99% at sea level) signal respiratory strain or altitude adaptation.
- **Resting Respiration Rate**: Measured in breaths per minute. Elevated resting respiration indicates sympathetic nervous system dominance, often preceding HRV drops during early illness or overtraining.

---

## 4. Cycling Dynamics & Biomechanics

VeloAnalytics presents dual-sided pedal telemetry (Garmin Rally/Vector, Favero Assioma DUO) across a **Three-Tier Synchronized System**:

### Three-Tier Layout

- **Tier 1 (Metric Analysis Timeline)**: Continuous engine telemetry (Power, W' Balance, Pace, HR, Cadence, Speed, Elevation, Slope) viewable as stacked **Lanes** or an overlaid **Combined** multi-axis chart with synchronized time-series scrubbing and drag-to-zoom interval slicing.
- **Tier 2 (Cycling Dynamics Timeline)**: High-resolution scatter channels for L/R Balance (0–100% with 50/50 baseline), Left & Right PCO (centered at 0 mm with whole-ride averages), Power Phase Start & End (Drive vs. Peak toggles), Rider Position (seated vs. standing), Torque Effectiveness, and Pedal Smoothness, plus Time vs. Distance modes and 30-Second Rolling Trend baselines.
- **Tier 3 (Cycling Dynamics Biomechanical Overview)**: Structural 360° polar crank dials, anatomical pedal diagrams, seated vs. standing power distribution, and peak 5s, 1m, 5m, and 20m Max Avg Power sliding window analysis.

### Platform Center Offset (PCO), TE & PS

- **PCO**: Lateral pressure center relative to the spindle (`+ mm` = Outboard, `- mm` = Inboard; visual indicator clamped to `±15 mm` with exact numerical readout; neutral target `0 ± 2 mm`).
- **Torque Effectiveness (TE)**: `TE = ((Torque_positive + Torque_negative) ÷ Torque_positive) × 100%`
- **Pedal Smoothness (PS)**: `PS = (Power_average ÷ Power_peak) × 100%`
- **30s Rolling Trend Baseline**: `Trend_30s(t) = Mean of metric values within [t - 15s, t + 15s]`

### Quadrant Analysis &amp; Climb VAM

- **Crank Torque (Quadrant Analysis)**: Computes Mean Effective Crank Torque via `Torque (N·M) = (Power × 60) ÷ (2 × π × Cadence)` across threshold crosshairs (`CP Force` at `85 RPM` or Session Avg Cadence) to classify every pedal stroke into `Q1 Sprint/Surge`, `Q2 Climb/Force`, `Q3 Recovery`, and `Q4 Tempo Spin`.
- **Climb VAM (M/H)**: Detects sustained elevation climbs (`≥ 60s` and `≥ 15–25 M` ascent) and computes vertical ascent velocity `VAM = (Ascent_M ÷ Duration_s) × 3600` (`M/H`), average gradient `%`, and climbing power (`W` and `W/KG`).

---

## Scientific Attribution

- **Dr. Philip Friere Skiba (PhysFarm)**: Developer of the **BikeScore™**, **xPower**, and **W' Balance** dynamic continuous integral and exponential recovery algorithms.
- **Dr. Eric Banister**: Developer of the original **TRIMP** (Training Impulse) model, the mathematical foundation of `HRSS` and impulse-response (`LTS` / `STS` / `SB`) modeling.
- **Alberto Minetti et al. (2002)**: Authors of the gradient metabolic energy cost of running polynomial powering VeloAnalytics Grade-Adjusted Pace (`PaceLoad`).
- **Carl Foster et al.**: Developers of the CR-10 Session-RPE (`sRPE`) training load quantification methodology.
- **Monod & Scherrer (1960)**: Developers of the foundational **Critical Power** two-parameter linear work-time relationship.
- **Dr. Andrew Coggan & Hunter Allen**: Pioneers of power-based training frameworks and **Quadrant Analysis** (`Q1–Q4` effective pedal force vs. cadence) whose conceptual contributions popularized quantitative endurance analytics.
- **Dr. Michele Ferrari**: Popularized **VAM** (*Velocità Ascensionale Media*, `M/H`) for standardized vertical climbing velocity evaluation.
- **Dr. Stephen Seiler**: Pioneer of the **Polarized 80/20 Training Intensity Distribution** model (`Z1–Z2` / `Z3–Z4` / `Z5+`) framing Time-in-Zone and Morning Briefing polarization metrics.
- **Dr. Tim Gabbett**: Developer of the **Acute:Chronic Workload Ratio (`ACWR = STS ÷ LTS`)** framework informing VeloAnalytics workload-spike guardrails (`> 1.35` caution, `> 1.4` VRS cap).
- **Joe Friel**: Popularized practical **Aerobic Decoupling (`Pw:HR` / `Pa:HR`)** and **Efficiency Factor (`EF`)** endurance benchmarks (`<5%`, `5–10%`, `>10%`).
- **Wakayoshi et al. (1992)**: Established **Critical Swimming Velocity / Critical Swim Speed (`CSS`)**, powering swimming `PaceLoad` hydrodynamic scaling.
- **GoldenCheetah Project**: Pioneer in open-source performance modeling and transparent algorithm verification.
