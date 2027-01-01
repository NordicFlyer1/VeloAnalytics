export interface FAQItem {
  question: string;
  beginnerAnswer: string;
  technicalAnswer: string;
  keywords?: string[];
}

export interface FAQCategory {
  name: string;
  items: FAQItem[];
}

export const FAQ_DATA: FAQCategory[] = [
  {
    name: "Cycling Glossary: Basics",
    items: [
      {
        question: "What are Watts (W)?",
        beginnerAnswer: "Think of Watts as how hard you are pushing the pedals right now. It is your immediate 'energy output'—the intensity of your effort.",
        technicalAnswer: "Watts (W) are units measurement within the International System of Units (SI), representing the rate of energy expenditure (1 Joule per second). In cycling, it is calculated as Torque (how hard you push) × Cadence (how fast you spin).",
        keywords: ["power", "effort", "pushing", "intensity"]
      },
      {
        question: "What are Kilojoules (KJ)?",
        beginnerAnswer: "This is the total 'gas' you burned during the ride. It is the total amount of work you did. Due to human body inefficiency, it's roughly equal to the calories you burned.",
        technicalAnswer: "Kilojoules (KJ) represent mechanical work performed. Since the human body is roughly 20-25% efficient at converting energy to mechanical work, 1 KJ of work on the bike is approximately 1 Kcal of metabolic energy burned.",
        keywords: ["work", "calories", "energy", "burned", "gas"]
      },
      {
        question: "What does Ascent mean?",
        beginnerAnswer: "The total height you climbed, like walking up a giant set of stairs over the course of the whole ride.",
        technicalAnswer: "Total Ascent (Cumulative Elevation Gain) is the sum of every upward vertical gain in meters. It is distinct from 'Elevation' (your current height above sea level).",
        keywords: ["climbing", "uphill", "height", "stairs", "elevation"]
      },
      {
        question: "What is Heart Rate (HR)?",
        beginnerAnswer: "How fast your heart is beating in Beats Per Minute (BPM). It tells you how hard your internal 'engine' is working to keep up with your effort.",
        technicalAnswer: "Heart Rate (measured in Beats Per Minute) is a physiological response to exercise intensity. It is affected by stroke volume, oxygen demand, temperature, and fatigue.",
        keywords: ["pulse", "bpm", "engine", "cardio", "effort"]
      },
      {
        question: "What is Cadence (Revolutions Per Minute - RPM)?",
        beginnerAnswer: "How fast your legs are spinning the pedals. Like the 'revolutions' in a car engine.",
        technicalAnswer: "Cadence is the number of full revolutions of the crank per minute. Higher cadences (85-95) generally shift the load to the cardiovascular system, while lower cadences (60-70) put more strain on the muscular system.",
        keywords: ["spinning", "pedaling", "legs", "fast", "rpm"]
      }
    ]
  },
  {
    name: "Performance Modeling",
    items: [
      {
        question: "What is Critical Power (CP)?",
        beginnerAnswer: "Think of this as your personal speed limit for long efforts. It's the hardest you can push for about 45-60 minutes without blowing up.",
        technicalAnswer: "Critical Power (CP) represents the highest power output that can be maintained for a quasi-steady state without exhaustion. We calculate it using the 2-parameter linear model: Work = CP × t + W', where 'Work' is the total anaerobic work performed and 't' is time. It is the asymptote of the power-duration relationship.",
        keywords: ["fitness", "ftp", "limit", "threshold", "exhaustion", "calculation", "formula", "model"]
      },
      {
        question: "How does Auto-Discover CP & W' work (and where did the header Watts input go)?",
        beginnerAnswer: "To keep the top toolbar clean, the quick Watts input moved out of the header into Settings > General, where you now get a one-click 'Auto-Discover CP & W'' card. It automatically analyzes your best 1M, 3M, 5M, 10M, and 20M efforts from your recent 90-day cycling rides (or all-time history) plus your active ride—showing the fit score (R²) before you click 'Apply'. Your Manual W' Override input uses Joules (J) with a live KJ conversion right underneath.",
        technicalAnswer: "estimateFromHistoryCurves() in src/components/modals/settings/GeneralTab.tsx aggregates cycling powerCurve peaks across [60, 180, 300, 600, 1200]s (90D Best Efforts when ≥2 rides produce a valid fit, falling back to All-Time Best Efforts), runs ordinary least squares on W = CP × t + W' (requires n ≥ 3, rejects CP ≤ 50 W or W' < 1,000 J), and computes coefficient of determination R² = 1 - (SS_res ÷ SS_tot). Single-activity estimates reuse estimateCPWPrime(). manualWPrime is stored strictly in Joules (J) and displayed with a live (XX.X KJ) helper; clicking Apply updates setCP, setManualCP, and setManualWPrime.",
        keywords: ["auto discover", "auto-discover", "discover", "cp", "w'", "wprime", "w prime", "watts", "header", "joules", "kj", "r2", "r squared", "regression", "monod", "scherrer", "apply", "override", "settings"]
      },
      {
        question: "What does W' Balance represent?",
        beginnerAnswer: "This is your anaerobic 'battery'. It drops when you go really hard (above your speed limit/CP) and recharges when you back off.",
        technicalAnswer: "W' (pronounced 'W-prime') represents the finite amount of work that can be performed above Critical Power. W' Balance is a dynamic model (integrating discharge and recovery) of your remaining anaerobic capacity.",
        keywords: ["battery", "anaerobic", "matchbook", "capacity", "sprint"]
      },
      {
        question: "What is xPower?",
        beginnerAnswer: "A way of measuring how hard the ride 'felt'. It gives more credit for hard sprints than for coasting, which captures the physical cost better than a simple average.",
        technicalAnswer: "xPower (developed by Dr. Philip Skiba) accounts for the metabolic cost of highly variable efforts. It applies a 25-second Exponentially Weighted Moving Average (EWMA) raised to the 4th power to reflect the non-linear metabolic cost of high-intensity efforts.",
        keywords: ["xpower", "actual cost", "effort", "physiological cost"]
      },
      {
        question: "What is Relative Intensity (RI)?",
        beginnerAnswer: "RI is a scale of 0 to 1.0 (or higher) that tells you how hard your ride was compared to your absolute speed limit. 1.0 means you were riding at your limit (Critical Power).",
        technicalAnswer: "Relative Intensity (RI) is the ratio of xPower to Critical Power (CP). Formula: RI = xPower / CP. It is a dimensionless number representing the intensity of an effort relative to the athlete's physiological steady-state threshold.",
        keywords: ["ri", "intensity", "relative", "hard", "threshold"]
      },
      {
        question: "What is Efficiency Factor (EF)?",
        beginnerAnswer: "EF is a measure of your 'aerobic engine' efficiency. It tells you how much power you produce for every heartbeat. As you get fitter, your EF will go up because you can produce more power with less effort from your heart.",
        technicalAnswer: "Efficiency Factor (EF) is the ratio of xPower to physiological input (Average Heart Rate). EF = xPower ÷ Avg HR. It quantifies aerobic efficiency; mitochondrial improvements and increased stroke volume lead to higher EF values over time on standardized efforts.",
        keywords: ["ef", "efficiency", "aerobic", "engine", "heart rate", "power"]
      },
      {
        question: "What is BikeScore™?",
        beginnerAnswer: "A single number that tells you how stressful your ride was. A bigger number means you need more rest!",
        technicalAnswer: "BikeScore™ is a training load metric that combines duration, intensity (Relative Intensity), and xPower to quantify total physiological stress. 100 points represents roughly 1 hour of maximal effort.",
        keywords: ["stress", "load", "score", "recovery", "training stress"]
      },
      {
        question: "How do I switch layouts or zoom into an interval in Metric Analysis?",
        beginnerAnswer: "Use the 'Lanes | Combined' toggle next to Smoothing to view active metrics either stacked in separate synchronized lanes or overlaid on a single multi-axis chart. In either layout, click and drag horizontally to zoom into an effort and reveal the Interval Slice Summary strip (Duration, Distance, Avg/xPower & Kilojoules, Avg HR, Cadence, Speed/Pace, and Ascent). Drag again to inspect sub-intervals, click 'Zoom Out' or 'Reset Zoom', or double-click the chart to return to the full workout.",
        technicalAnswer: "MetricAnalysis manages a synchronized zoomRange and zoomHistory stack across both stacked MetricLane charts and the overlaid CombinedMetricChart (independent yAxisId per active metric, visible Left/Right axes for primary/secondary traces, hidden scaled axes for additional overlays, and shared syncId='activity-sync' scrubbing). Drag-selection slices smoothedData while offsetting localActivePoint indices so Hover/Lock scrubbing remains synced with ActivityMap and Cycling Dynamics panels.",
        keywords: ["zoom", "drag", "interval", "slice", "summary", "reset", "double click", "nested", "crop", "lanes", "combined", "overlay", "layout"]
      }
    ]
  },
  {
    name: "Training Load & Progress",
    items: [
      {
        question: "What is Fitness (LTS)?",
        beginnerAnswer: "Your long-term 'base'. It represents how much training you've done over the last 6 weeks. Higher fitness means you can handle harder rides.",
        technicalAnswer: "Long Term Stress (LTS) is an exponentially weighted moving average of your daily BikeScore, typically with a 42-day time constant. It reflects your long-term fitness base and training history.",
        keywords: ["lts", "fitness", "base", "long term"]
      },
      {
        question: "What is Fatigue (Short Term Stress - STS)?",
        beginnerAnswer: "How tired you are right now from your recent rides (last week or so).",
        technicalAnswer: "Short Term Stress (STS) is an exponentially weighted moving average of your daily BikeScore, typically with a 7-day time constant. It represents your current workload and recent efforts.",
        keywords: ["sts", "fatigue", "tired", "short term"]
      },
      {
        question: "What is Form (SB)?",
        beginnerAnswer: "Your 'freshness'. If it's a positive number, you're rested and ready to race. If it's deeply negative, you're very tired and need a break.",
        technicalAnswer: "Stress Balance (SB) is the difference between Fitness (LTS) and Fatigue (STS). A negative balance indicates a state of overload, while a positive balance indicates 'tapering', freshness, and recovery.",
        keywords: ["sb", "form", "freshness", "rested", "ready"]
      },
      {
        question: "How does the Performance Management Chart (PMC) display training load alongside fitness?",
        beginnerAnswer: "The chart separates your daily workouts from your long-term fitness trends. The main chart tracks your Fitness (LTS), Fatigue (STS), and Form (SB) over weeks and months. The lower chart displays your daily workout volume (BikeScore) and intensity (Relative Intensity), letting you see exactly how individual hard rides or rest days impact your overall fatigue and form.",
        technicalAnswer: "The PMC decouples continuous physiological state variables from discrete daily training impulses. Fitness (LTS), Fatigue (STS), and Form (SB) model the athlete's cumulative impulse-response using Banister exponentially weighted moving averages. Below, daily training dose (BikeScore) and session Relative Intensity (RI = xPower / CP) are charted chronologically on their own scale with a 1.00 threshold guideline, preventing single high-stress sessions from distorting the vertical scale of the multi-week fitness curves.",
        keywords: ["pmc", "performance management chart", "bikescore", "relative intensity", "ri", "impulse", "lts", "sts", "sb"]
      },
      {
        question: "What do the Efficiency & Decoupling Trends charts show?",
        beginnerAnswer: "Efficiency & Decoupling Trends tracks whether your aerobic engine is getting stronger over weeks and months. When your Efficiency Factor rises over time and your second-half heart rate drift (Pw:HR or Pa:HR) stays below 5%, your endurance fitness is improving.",
        technicalAnswer: "EfficiencyTrendsAnalysis (under Season & Load) charts chronological Power EF (xPower ÷ Avg HR) or Pace EF (M/MIN ÷ Avg HR) alongside a 5-session trailing trendline and Pw:HR / Pa:HR Aerobic Decoupling % with dynamic <5% (pass), 5–10% (caution), and >10% (strain) thresholds across 30D, 90D, 180D, and ALL windows with click-to-load session navigation.",
        keywords: ["ef", "efficiency", "decoupling", "pw:hr", "pa:hr", "trends", "longitudinal", "aerobic", "drift"]
      },
      {
        question: "How does Time-in-Zone Distribution track my training intensity balance?",
        beginnerAnswer: "Time-in-Zone Distribution stacks your weekly or monthly hours across easy base (Z1–Z2), moderate tempo/threshold (Z3–Z4), and high-intensity intervals (Z5+). Toggle between Power, Heart Rate, and Pace zones—and switch between Hours and % Share—to check if your training follows a polarized 80/20 base-to-intensity mix. When viewing multiple sports (including strength workouts recorded with a heart-rate strap), it defaults to Heart Rate zones so every sport contributes.",
        technicalAnswer: "TimeInZoneTrendsAnalysis aggregates persisted powerZoneSeconds (Z1–Z7), hrZoneSeconds (Z1–Z5), and paceZoneSeconds (Z1–Z5) per workout across Weekly or Monthly buckets (12W, 6M, ALL) with adaptive sport filters and automatic background IndexedDB zone backfill for historical libraries. In multisport windows (isMultisportWindow), the default active channel switches to HR so cycling, XC skiing, running, swimming, and HR-tracked strength sessions stack together on one unified intensity scale.",
        keywords: ["time in zone", "zones", "polarized", "polarization", "80/20", "weekly", "monthly", "z1", "z2", "z5", "hours", "multisport", "strength", "seiler"]
      },
      {
        question: "How do Seasonal Peak Power and CP Trends work in the Power Curve panel?",
        beginnerAnswer: "Switch the Power Curve panel from 'MMP Curve' to 'Seasonal Peak Trend' to see how your best 1-minute, 5-minute, 20-minute power, and Critical Power (CP) evolve across months or individual sessions.",
        technicalAnswer: "PowerCurveAnalysis supports two views: 'MMP Curve' (full duration-power profile with multi-ride and 90D/All-Time overlays) and 'Seasonal Peak Trend' (Monthly Best or Per Session aggregation across 90D, 180D, 1Y, or ALL for 60s, 300s, 1200s peak power and recorded CP, with click-to-load session selection).",
        keywords: ["seasonal", "peak power", "1m", "5m", "20m", "cp", "power curve", "mmp", "monthly best"]
      },
      {
        question: "What is ACWR (Acute:Chronic Workload Ratio)?",
        beginnerAnswer: "ACWR compares your recent 7-day training load (Fatigue / STS) against your 42-day base (Fitness / LTS). Staying around 0.8–1.3 signals steady, productive building. When ACWR climbs above 1.35, Morning Briefing flags caution; above 1.40, Velo Readiness caps your score to warn against sudden workload spikes.",
        technicalAnswer: "Based on Dr. Tim Gabbett's workload-ratio framework, VeloAnalytics calculates ACWR = STS ÷ LTS (7-day acute EMA ÷ 42-day chronic EMA). MorningBriefingCard applies a cautionary guardrail at ACWR > 1.35 (advising Z1/Z2 recovery consolidation), while calculateVeloReadiness() enforces a hard cap at 40 whenever ACWR > 1.4.",
        keywords: ["acwr", "acute", "chronic", "ratio", "workload", "spike", "injury", "sts", "lts", "gabbett", "guardrail"]
      }
    ]
  },
  {
    name: "Physics & Equipment",
    items: [
      {
        question: "What is CdA (Aero Drag)?",
        beginnerAnswer: "CdA describes how 'slippery' you are in the wind. A smaller number means you are more aerodynamic and can go faster for the same effort. It's why riding in the 'drops' is faster than sitting upright on the 'tops'.",
        technicalAnswer: "CdA is the product of the Drag Coefficient (Cd) and Projected Frontal Area (A). It represents the effective aerodynamic area of the rider and bike. In our model, changing your Riding Position (Tops, Hoods, Drops) adjusts this constant to estimate power losses due to air density and velocity.",
        keywords: ["cda", "drag", "aero", "wind", "aerodynamics", "position", "drops", "hoods"]
      },
      {
        question: "What is Crr (Rolling Resistance)?",
        beginnerAnswer: "Crr is how much your tires 'stick' to the ground. Rougher surfaces or knobby tires have higher resistance, making you work harder to maintain speed.",
        technicalAnswer: "The Coefficient of Rolling Resistance (Crr) quantifies the energy lost as a tire deforms while rolling. We adjust this based on your selected Surface Type (Road, Gravel, MTB) to account for varying friction and vibration losses in the virtual power engine.",
        keywords: ["crr", "tires", "resistance", "friction", "road", "gravel", "surface"]
      },
      {
        question: "How does Equipment weight affect speed?",
        beginnerAnswer: "Heavier bikes require more energy to accelerate and to pull uphill against gravity. On flat roads, weight matters much less than aerodynamics.",
        technicalAnswer: "Mass directly affects the Force of Gravity (Fg = m · g · sin(θ)) and the Force of Acceleration (Fa = m · a). By defining your Bike Weight and Body Weight in settings, we can accurately calculate the power required to overcome gravitational potential energy on gradients.",
        keywords: ["weight", "gravity", "climbing", "mass", "acceleration"]
      }
    ]
  },
  {
    name: "Cycling Dynamics & Biomechanics",
    items: [
      {
        question: "How are Cycling Dynamics presented in VeloAnalytics?",
        beginnerAnswer: "VeloAnalytics presents Cycling Dynamics across a synchronized three-tier architecture: (1) In Metric Analysis, core engine metrics (Power, Cadence, HR, Speed) scrub synchronously with your route. (2) In the Cycling Dynamics Timeline panel, dedicated scatter charts display your Left/Right Balance, Left and Right Platform Center Offset (PCO), Power Phase Start/End angles, and Seated vs. Standing status. (3) In the Cycling Dynamics Biomechanics panel below, 360° circular crank dials and anatomical pedal models provide visual readouts of your drive arcs and foot pressure.",
        technicalAnswer: "VeloAnalytics implements a three-tier synchronized architecture: Tier 1 (Metric Analysis) provides physiological and environmental streams; Tier 2 (Cycling Dynamics Timeline - CyclingDynamicsCharts) delivers high-resolution scatter channels for L/R Balance, Left/Right PCO (centered at 0 mm with Avg benchmarks), Power Phase Start/End (with Drive vs. Peak toggles), Rider Position, Torque Effectiveness, and Pedal Smoothness, featuring Time vs. Distance axes, Power Heatmap coloring, and 30s trendlines; Tier 3 (Cycling Dynamics Biomechanics - CyclingDynamicsSection) renders open 360° polar vector dials, anatomical pedal models with ±15 mm safety clamping, and Max Avg Power sliding windows (5s, 1m, 5m, 20m). All tiers are cross-wired via a global synchronized scrubber.",
        keywords: ["dynamics", "garmin", "scrubbing", "timeline", "max avg power", "pco", "power phase", "balance", "three-tier"]
      },
      {
        question: "What is Garmin / Favero Cycling Dynamics?",
        beginnerAnswer: "Cycling Dynamics is advanced pedaling telemetry recorded by dual-sided power pedals (like Garmin Rally/Vector or Favero Assioma DUO). It reveals how you pedal, where your feet apply pressure, and whether you are balanced.",
        technicalAnswer: "Cycling Dynamics is an ANT+ and Bluetooth protocol standard that streams per-stroke biomechanical telemetry inside FIT record messages. This includes Left/Right balance, Platform Center Offset (PCO), angular Power Phase (PP), Peak Power Phase (PPP), Torque Effectiveness (TE), Pedal Smoothness (PS), and seated vs. standing transitions.",
        keywords: ["dynamics", "pedals", "garmin", "assioma", "rally", "vector", "biomechanics", "pedaling"]
      },
      {
        question: "What is the purpose of the '30s Trend Baseline' button in the Dynamics Timeline?",
        beginnerAnswer: "Because human pedaling naturally fluctuates from stroke to stroke, raw scatter dots can look noisy. Turning on the '30s Baseline' draws a smooth dashed line through the middle of your points, making it easy to see if your leg balance or foot pressure is steadily drifting over time as you get tired.",
        technicalAnswer: "The 30s Trend Baseline calculates a centered 30-second moving average (TREND_WINDOW = 30) across each dynamics stream (Balance, Left/Right PCO, and Power Phase Start/End). By filtering out high-frequency stochastic variance, it isolates macro biomechanical trends—such as progressive unilateral balance decay or outward foot displacement during sustained threshold intervals.",
        keywords: ["trend", "baseline", "30s", "rolling average", "noise", "fatigue", "drift"]
      },
      {
        question: "How does the 'Lock Scrubber' button work across panels?",
        beginnerAnswer: "Normally, moving your mouse off a chart clears your selection and resets the dials to whole-ride averages. Clicking any point on a timeline (or clicking 'Lock Scrubber') freezes the vertical scrubber needle right there. This lets you freely scroll down to inspect your 360° crank dials or zoom into the GPS map without losing your place. Clicking it again unlocks the needle.",
        technicalAnswer: "VeloAnalytics maintains a unified global activePoint and isPointLocked state at the root level. When locked, the vertical reference line pins across Metric Analysis and the Dynamics Timeline, the lock badge turns red ('Scrubber Locked'), the circular crank dials switch to instantaneous 'Live Stroke Mode' displaying that exact stroke's power, cadence, and angles, and the Activity Map centers on the corresponding GPS coordinate.",
        keywords: ["lock", "scrubber", "freeze", "pin", "inspect", "hover", "synchronized", "map"]
      },
      {
        question: "What do the 'Live Stroke' badge and dashed 'Habitual Ride Avg' arc mean in the Power Phase dial?",
        beginnerAnswer: "When you hover or lock onto a point in the timeline, a blue 'Live Stroke' badge appears above the dials showing that single pedal stroke's watts, cadence, and seated/standing position. In the dial, the bright colored arc shows that specific stroke, while a faint dashed gray arc appears underneath showing your overall ride average. This lets you see if you started pedaling earlier or pushed through a wider sweep during that hard effort.",
        technicalAnswer: "In Live Stroke Mode (activePoint !== null), the dial transitions from ride-wide aggregates to single-stroke polar geometry. Telemetry (timestamp, instantaneous power, cadence, rider position) displays in the header badge. The solid arc renders the instantaneous Power Phase (PP) and Peak Power Phase (PPP) for that specific revolution, while the subtle dashed arc (Habitual Ride Avg) projects the athlete's entire-activity mean propulsive sector along the same angular track, providing instantaneous biomechanical benchmarking against the rider's baseline signature.",
        keywords: ["live stroke", "habitual", "average", "arc", "polar dial", "instantaneous", "power phase", "comparison"]
      },
      {
        question: "How does the 'Max Avg Power' selector work in Cycling Dynamics?",
        beginnerAnswer: "Clicking '5 sec', '1 min', '5 min', or '20 min' automatically locates your highest mean maximal power effort of that duration during the ride, and updates the crank clocks and pedal offset diagrams to show how your mechanics held up under that peak load.",
        technicalAnswer: "The Max Avg Power controller scans your ride's power time-series for the sliding window of maximal mean power (MMP). It extracts the subset of records for that window and dynamically recalculates Left/Right balance, average Left/Right PCO, and angular start/end arcs for both full and peak power phase.",
        keywords: ["max avg power", "peak", "effort", "5 min", "20 min", "window", "sprint", "power phase"]
      },
      {
        question: "What is Platform Center Offset (PCO) and how is it oriented?",
        beginnerAnswer: "PCO tells you where your foot presses down on the pedal relative to the exact center of the pedal spindle. A positive number (+) means your foot is pushing toward the outside (outboard), away from the bike. A negative number (-) means you are pushing toward the inside (inboard), toward the crank arm. Our pedal graphics accurately place the pedal spindle on the crank side for both left and right pedals.",
        technicalAnswer: "Platform Center Offset (PCO) is measured in millimeters (-30 mm to +30 mm) from the center of the pedal platform. Following the Garmin specification, positive values indicate outboard force (lateral force away from the frame), and negative values indicate inboard force (medial force toward the crank arm). In VeloAnalytics, pedal models reflect true anatomy: Left pedal spindle connects on the right (with + Outboard to the left and − Inboard to the right), while the Right pedal spindle connects on the left (with − Inboard to the left and + Outboard to the right). A safety clamp restricts visual needle translation to ±15 mm while reporting the true numerical offset.",
        keywords: ["pco", "cleat", "offset", "spindle", "inboard", "outboard", "anatomy", "bike fit"]
      },
      {
        question: "What are Power Phase (PP) and Peak Power Phase (PPP)?",
        beginnerAnswer: "Think of your pedal stroke as a clock (12 o'clock is 0° / TDC, 6 o'clock is 180° / BDC). Power Phase is the range of degrees where you push forward and down. Peak Power Phase is the 'sweet spot' where you produce more than 50% of your power.",
        technicalAnswer: "Power Phase defines the crank arc (in degrees from Top Dead Center at 0°) where positive propulsive torque is generated (typically starting around 10°-25° and ending around 200°-220°). Peak Power Phase represents the concentrated angular sector generating the top 50% of driving force (often 65°-115°).",
        keywords: ["power phase", "peak", "angle", "crank", "degrees", "stroke", "pedal clock", "tdc", "bdc"]
      },
      {
        question: "Why don't I see the Cycling Dynamics charts on my ride?",
        beginnerAnswer: "The Cycling Dynamics section and Dynamics metric lanes only appear automatically when your ride was recorded with dual-sided power pedals that support dynamics. If you ride on a smart trainer or single-sided crank arm, these charts remain completely hidden to keep your dashboard clean.",
        technicalAnswer: "VeloAnalytics inspects binary FIT record messages for dual-channel fields (left_right_balance, left_pco, left_power_phase). If no dual-sided dynamics fields exist, the parser flags hasCyclingDynamics as false, and both the dedicated Biomechanics section and the Metric Analysis dynamics lanes remain unrendered.",
        keywords: ["missing", "invisible", "hidden", "why", "single sided", "dual sided", "trainer"]
      },
      {
        question: "What are Torque Effectiveness and Pedal Smoothness?",
        beginnerAnswer: "Torque Effectiveness measures whether your relaxing leg is resting like dead weight on the pedal during the upstroke. Pedal Smoothness measures how evenly power is spread throughout the complete circular rotation.",
        technicalAnswer: "Torque Effectiveness (TE, in %) calculates (Positive Torque + Negative Torque) ÷ Positive Torque × 100. 100% means zero negative drag on the backstroke. Pedal Smoothness (PS, in %) calculates Average Power ÷ Peak Power × 100 across each revolution (typically 15-25% for road cyclists).",
        keywords: ["torque effectiveness", "pedal smoothness", "te", "ps", "efficiency", "upstroke"]
      },
      {
        question: "What CSV spreadsheets can I export from Cycling Dynamics?",
        beginnerAnswer: "You can export four dedicated CSV spreadsheets: Dynamics Time-Series Data (second-by-second stroke telemetry), Dynamics Rolling Trends (smoothed 30s balance and PCO baselines), Dynamics Summary & Position Breakdown (overall stats and seated vs. standing posture), and Peak Power Window Dynamics (biomechanics during your 5s, 1m, 5m, 20m, or 60m peak power efforts). Both panels also support day and dark mode high-resolution PNG image exports.",
        technicalAnswer: "From the Cycling Dynamics Timeline panel, you can export full second-by-second FIT dynamics time-series or 30-second rolling trend baselines (Balance, Left/Right PCO, and Power Phase start/end/arc angles). From the Cycling Dynamics Biomechanics panel, you can export the ride-wide aggregate and seated vs. standing posture telemetry, or the exact MMP-windowed biomechanics corresponding to the active peak power selection (5s, 1m, 5m, 20m, 60m). All CSV files format ISO timestamps, elapsed seconds, balance percentages, millimeter PCO offsets, and angular degree arcs.",
        keywords: ["csv", "export", "dynamics", "time-series", "trends", "peak power", "seated standing", "biomechanics", "spreadsheet"]
      },
      {
        question: "What is Quadrant Analysis (Torque vs. Cadence) in Biomechanics & Climb VAM?",
        beginnerAnswer: "Quadrant Analysis plots how hard you push on the pedals (Torque in N·M) versus how fast you spin (Cadence in RPM), split into 4 zones around your threshold CP force: Q1 Sprint/Surge (hard & fast), Q2 Climb/Grind (hard & slow), Q3 Recovery (easy & slow), and Q4 Tempo Spin (easy & fast). It works with any power meter plus cadence sensor—no dual-sided pedals required.",
        technicalAnswer: "SessionBiomechanicsCard calculates Mean Effective Crank Torque via (Power × 60) ÷ (2 × π × Cadence) across all valid power+cadence samples, centering ReferenceLine crosshairs on either 85 RPM or Session Avg Cadence alongside CP Threshold Torque ((CP × 60) ÷ (2 × π × RefCadence)), computing full-ride Q1–Q4 percentages and downsampling scatter points cleanly.",
        keywords: ["quadrant", "torque", "cadence", "nm", "rpm", "q1", "q2", "q3", "q4", "grinding", "sprint", "biomechanics"]
      },
      {
        question: "What is Climb VAM (M/H) and how are climbs detected?",
        beginnerAnswer: "VAM (Velocità Ascensionale Media) measures your vertical climbing speed in meters gained per hour (M/H). VeloAnalytics automatically finds sustained climbs in any workout with elevation data and shows each climb's duration, vertical meters, distance, average grade %, VAM, and climbing watts (W and W/KG).",
        technicalAnswer: "The Climb VAM detector applies a 5-point moving average filter on barometric/GPS altitude, groups continuous ascending segments tolerating brief <=15s flat/dip interruptions (<8m drop), filters sustained ascents (>=60s and >=25 M, with a 15 M fallback on rolling terrain), and calculates VAM = (Ascent_M ÷ Duration_s) × 3600, average gradient, mean power, and W/KG.",
        keywords: ["vam", "climb", "climbs", "ascent", "elevation", "grade", "w/kg", "m/h", "hills", "climbing"]
      }
    ]
  },
  {
    name: "AI Intelligence",
    items: [
      {
        question: "How do I use Siri, Type to Siri, and Spotlight with VeloAnalytics?",
        beginnerAnswer: "You can ask Siri with your voice or type directly using Command + Spacebar (⌘ Space) by saying or typing: 'What is my Velo Readiness?', 'What was my last ride?', 'How much did I ride this week?', 'Check my 28-day training load', or 'Ask Velo Coach'. You can also search 'velo readiness' directly in Spotlight!",
        technicalAnswer: "VeloAnalytics synchronizes an AppleSiriSnapshot payload into macOS AppIntents containing your Readiness score, latest ride metrics, and rolling 7-day and 28-day historical aggregates. In the desktop Tauri build, this writes to the local Application Support cache (~/Library/Application Support/com.bruce.veloanalytics/) where native Swift AppIntents read the state with zero cloud latency. In browser mode, you can copy or download the JSON schema into the Apple Shortcuts.app.",
        keywords: ["siri", "apple", "mac", "voice", "type to siri", "spotlight", "shortcuts", "readiness", "coach", "hotkey", "last ride", "week", "28 days", "command space"]
      },
      {
        question: "Can Siri tell me about my latest ride and rolling weekly/monthly mileage?",
        beginnerAnswer: "Yes! Siri can read your most recent ride (date, distance, xPower, BikeScore™) and calculate your real rolling 7-day and 28-day training blocks (total rides, kilometers, hours, and BikeScore™) directly from your activity history.",
        technicalAnswer: "The AppleBridge aggregates the user's IndexedDB activity history across 7-day and 28-day sliding windows, formatting them into source-available VeloRideSnapshot and VeloTrainingBlock payloads available to both Web Shortcuts and native AppIntents (GetVeloLatestRideIntent & GetVeloTrainingLoadIntent).",
        keywords: ["latest ride", "workout", "7 days", "week", "28 days", "month", "mileage", "distance", "bikescore", "xpower", "hours", "siri", "shortcuts"]
      },
      {
        question: "Does Siri work if I type instead of using my voice?",
        beginnerAnswer: "Yes! macOS treats typing and voice Siri identically. If you prefer typing silently, simply press Command + Spacebar (⌘ Space) and type 'Velo Readiness' or 'Ask Velo Coach'.",
        technicalAnswer: "Under macOS Sequoia and Sonoma, Apple's AppIntents subsystem unifies voice input, keyboard-driven Type-to-Siri / Spotlight queries under the same AppShortcut protocol.",
        keywords: ["type", "typing", "keyboard", "silent", "type to siri", "text", "macbook", "command", "space"]
      },
      {
        question: "How do I set up Siri in the Browser vs. Tauri Desktop App?",
        beginnerAnswer: "In the Web App: Go to Settings > Platforms (or Settings > Intelligence > Apple Intelligence & Siri), click 'View Siri Setup', and copy the payload into Apple Shortcuts. In Tauri Desktop: Simply run the app, or drag VeloAppIntents.swift into your Xcode build following the step-by-step guide in /native-macos/STEP-BY-STEP-GUIDE.md.",
        technicalAnswer: "For Web: The app supports deep linking (e.g. ?action=coach, ?action=readiness) and exports ready-to-import Shortcuts JSON payloads. For Tauri: Native Swift bindings in /native-macos/VeloAppIntents.swift and Rust IPC handlers in /native-macos/TauriCommands.rs provide fully local, offline AppIntent resolution.",
        keywords: ["setup", "tauri", "browser", "xcode", "shortcuts", "guide", "swift", "rust", "desktop", "mac"]
      },
      {
        question: "How do I set up External API Keys (Maps/Weather)?",
        beginnerAnswer: "Paste your OpenWeatherMap key in Settings > General (for route weather conditions) and your Google Maps key in Settings > Intelligence (for interactive maps). Both keys stay strictly on your device.",
        technicalAnswer: "VeloAnalytics implements a priority-based waterfall for secrets. It first looks in the Settings Panel (localStorage). If empty, it falls back to build-time environment variables (VITE_GOOGLE_MAPS_API_KEY, VITE_OPENWEATHERMAP_API_KEY). This allows for easy local development while maintaining flexible BYOK (Bring Your Own Key) capabilities.",
        keywords: ["api", "keys", "google maps", "weather", "secrets", "environment"]
      },
      {
        question: "What is the Velo Coach?",
        beginnerAnswer: "The coach has a complete view of your multisport fitness 'engine'. It sees your Critical Power, anaerobic battery (W'), and your Personal Coaching Profile ('Sport CV')—including your primary sports, strength training goal, training phase, and custom notes—plus session metrics across cycling, XC skiing, running, swimming, and strength (including movement patterns and tonnage), 7-day and 28-day volume rollups, sleep, HRV trends, and 6-week fitness base.",
        technicalAnswer: "The coach context (buildCoachContext) serializes a structured JSON schema containing: 1) Multisport Coaching Profile ('Sport CV': primarySports, strengthGoal, trainingPhase, athleteNotes); 2) Thresholds (CP/W', threshold pace, CSS, max/resting HR); 3) Active session telemetry (cycling xPower/BikeScore/RI, XC ski or run Pace/Speed/HRSS/Pa:HR, or strength tonnage/sets/movement-pattern breakdown without cycling-zero clutter); 4) Pre-computed rolling 7-day and 28-day block rollups including sportBreakdown; 5) Wellness timelines (Sleep stages, HRV baselines); 6) Performance indices (LTS, STS, SB) with 14-day projections; and 7) Up to 40 recent activities.",
        keywords: ["intelligence", "coach", "data", "access", "privacy", "metrics", "cp", "wprime", "xpower", "kj", "ascent", "json", "7 days", "28 days", "7d", "28d", "weeklyavg", "training block", "rollup", "history", "40", "sport cv", "multisport", "coaching context", "strength"]
      },
      {
        question: "Can I use different system prompts and editable presets for local vs. cloud AI models?",
        beginnerAnswer: "Yes! Under Settings > Intelligence > Coach Persona, each AI provider saves its own system prompt automatically. Local options (Apple FM, oMLX, Ollama, LM Studio) default to a concise 'Local Analyst (8GB)' prompt, while cloud APIs (Gemini, OpenAI, Claude, Groq) default to 'Cloud Senior Coach'. Every preset is completely editable: modify text in place, click 'Update Preset' or 'Rename', create new ones with 'Save As', restore built-in defaults, or delete custom presets.",
        technicalAnswer: "AISettings stores independent per-provider prompts in providerPrompts and user-editable templates in promptPresets (plus activePresetByProvider). Local providers default to a zero-math narrative translator anchored on pre-computed trainingBlock7Days, trainingBlock28Days, readiness, and activityContext fields to minimize arithmetic drift on smaller on-device models (including Apple FM system and 4B-14B local weights). Cloud providers—and Apple FM when switched to pcc—pair well with the multi-week Cloud Senior Coach synthesis prompt. All per-provider overrides and custom presets persist in localStorage and export/import inside Config JSON bundles.",
        keywords: ["preset", "presets", "system prompt", "persona", "per-provider", "local", "8gb", "apple fm", "omlx", "ollama", "lm studio", "gemini", "openai", "anthropic", "groq", "edit", "custom", "save as", "rename", "reset", "restore"]
      },
      {
        question: "How do I ask questions with my voice and hear verbal responses?",
        beginnerAnswer: "Click the microphone icon in the Velo Coach input bar to speak your question directly. Your words appear live on screen. To hear responses read aloud, click the speaker icon on any message, or turn on the 'Voice: Auto' toggle in the drawer header for automatic hands-free reading.",
        technicalAnswer: "Voice interaction is powered natively by the browser Web Speech API (SpeechRecognition and SpeechSynthesis). It is 100% private, free, and runs entirely on your device with zero cloud audio API costs. It works universally across all online providers (Gemini, OpenAI, Claude, Groq) and local offline models (Apple FM, oMLX, Ollama, LM Studio). When Auto-Speak is enabled, Velo Coach streams text live first and begins speaking cleanly once the full response completes.",
        keywords: ["voice", "speech", "microphone", "speak", "read aloud", "audio", "verbal", "hands free", "coach"]
      },
      {
        question: "Is my performance data sent to AI companies?",
        beginnerAnswer: "Only when you use the 'Velo Coach' feature. Your raw ride files are never sent; only a summary of your stats in a standard data format is shared with the AI provider (like Google or OpenAI) to generate your coaching response.",
        technicalAnswer: "Data is processed locally. When a chat message is sent, the app generates a structured JSON summary and sends it via client-side HTTPS to the selected AI vendor. If using Apple FM (system), oMLX, Ollama, or LM Studio, telemetry never leaves your Mac; if using Apple FM (pcc), prompts route through Apple's encrypted Private Cloud Compute. Your raw binary .FIT files never leave your device.",
        keywords: ["security", "privacy", "sharing", "google", "openai", "anthropic", "groq", "apple fm", "pcc", "json"]
      },
      {
        question: "How do I export the data that is sent to the AI?",
        beginnerAnswer: "You can download the exact context file that our AI Coach sees! Open the Velo Coach sidebar and click the 'Download' icon in the header. This saves a JSON file to your computer.",
        technicalAnswer: "The 'Export Internal AI Context' feature serializes the active Coaching Context (the exact JSON blob provided to the LLM) into a download. This is useful for cross-referencing your calculated metrics, debugging prompts, or performing offline analysis with other research tools.",
        keywords: ["export", "download", "ai", "context", "json", "data", "debug"]
      },
      {
        question: "How do I use Groq for faster AI responses?",
        beginnerAnswer: "Groq is a high-speed AI provider that works with your own API key. It's often much faster than other cloud options. You can set it up in the Intelligence tab by selecting 'Groq' and pasting your key.",
        technicalAnswer: "Groq uses specialized LPU (Language Processing Unit) hardware to provide industry-leading inference speeds. VeloAnalytics connects to Groq's OpenAI-compatible API endpoint using your provided key and model selection (e.g., Llama 3.3).",
        keywords: ["groq", "fast", "llama", "speed", "performance"]
      },
      {
        question: "How do I set up Apple FM (Apple Foundation Models) on macOS?",
        beginnerAnswer: "Apple FM is a Mac-only feature that connects Velo Coach directly to Apple Intelligence via macOS's built-in 'fm serve' command—no API keys or extra model downloads required. Open Terminal on your Mac, run 'fm serve', pick 'Apple FM' in Settings > Intelligence, choose 'system (On-Device)' or 'pcc (Apple Cloud)', and chat in the VeloAnalytics macOS Desktop app.",
        technicalAnswer: "Requires an Apple Silicon Mac running macOS 27 or later with Apple Intelligence enabled. Run `fm models` to verify available targets (`system` for AFM 3 Core on-device with a strict 4,096-token limit, offline and unlimited; `pcc` for AFM 3 Cloud Private Cloud Compute with ~32K context and Apple daily quotas), then start the local OpenAI-compatible listener with `fm serve` (default http://127.0.0.1:1976). When `system` is active, `buildCoachContext()` and `callLocalAIStream()` automatically engage Compact Context Mode (minified JSON, 3-day wellness slice, 5 recent rides while keeping full 7d/28d rollups, and a sliding 4-message conversation window) so multi-turn chats stay under 4,096 tokens without lowering your 28-day Lookback setting. In the VeloAnalytics Tauri macOS app, local AI calls route through `@tauri-apps/plugin-http` on the Rust side with zero WebView Origin headers, avoiding `fm serve`'s built-in 403 cross-site block.",
        keywords: ["apple fm", "apple foundation models", "fm serve", "fm models", "system", "pcc", "private cloud compute", "macos", "mac only", "apple silicon", "1976", "403", "cross-site", "cors", "tauri", "compact", "context size"]
      },
      {
        question: "What is the difference between Apple FM (system / pcc) and Siri in VeloAnalytics?",
        beginnerAnswer: "Siri gives instant, pre-written metric readouts outside the app (like 'What is my Velo Readiness?'), while Apple FM powers the interactive AI cycling coach inside Velo Coach so you can ask follow-up questions about your rides, HRV, and training blocks.",
        technicalAnswer: "Siri integration (`SiriModal`, `appleBridge.ts`, `VeloAppIntents.swift`) reads the atomic `siri_snapshot.json` cache and formats deterministic Swift dialog strings in under 50 ms without LLM inference. Apple FM (`apple-fm` provider via `fm serve`) runs full LLM reasoning over Velo Coach's JSON telemetry context: `system` runs offline on Apple Silicon (~4K context with automatic Compact Context Mode; best paired with Local Analyst (8GB)), whereas `pcc` runs on Apple's Private Cloud Compute (~32K full-context window with 40-ride history and up to 28-day wellness lookback; best paired with Cloud Senior Coach).",
        keywords: ["apple fm", "siri", "difference", "pcc", "system", "apple intelligence", "appintents", "snapshot", "coach", "compact"]
      },
      {
        question: "Can I use my own local LLM (Apple FM, oMLX, Ollama, or LM Studio)?",
        beginnerAnswer: "Yes! If you run AI locally on your Mac or PC, you can connect VeloAnalytics to Apple FM (macOS 27+), oMLX (Apple Silicon MLX), Ollama, or LM Studio in Settings > Intelligence. This keeps 100% of your coaching conversations offline on your own machine.",
        technicalAnswer: "VeloAnalytics supports OpenAI-compatible local `/v1/chat/completions` endpoints: Apple FM (`fm serve`, default http://127.0.0.1:1976, Mac-only), oMLX (default http://127.0.0.1:8000, with optional Bearer API key support and continuous KV prefix caching on Apple Silicon), Ollama (http://127.0.0.1:11434), and LM Studio (http://127.0.0.1:1234). Athlete telemetry context is placed in the system prompt so oMLX can reuse its KV prefix cache across follow-up turns. Native Tauri desktop builds connect via Rust HTTP (`@tauri-apps/plugin-http`) over loopback with zero browser CORS or cross-site blocks; HTTPS browser deployments require CORS enabled (or a local reverse proxy for `fm serve`).",
        keywords: ["apple fm", "fm serve", "omlx", "mlx", "ollama", "lm-studio", "local", "privacy", "offline", "apple silicon", "kv cache", "cors"]
      },
      {
        question: "Does Velo Coach stream AI responses in real time?",
        beginnerAnswer: "Yes! Responses appear word-by-word as the AI thinks across every supported provider—including Apple FM, oMLX, Ollama, LM Studio, Gemini, OpenAI, Anthropic, and Groq. You can also click the red Stop button anytime to halt a long answer.",
        technicalAnswer: "streamCoachResponse() implements true token-level streaming across all 8 providers: Gemini uses generateContentStream(), Anthropic parses Server-Sent Events (content_block_delta), and OpenAI, Groq, Apple FM, oMLX, Ollama, and LM Studio stream OpenAI-compatible SSE chunks (`stream: true`) with AbortController cancellation and automatic JSON fallback if a local server returns a single payload.",
        keywords: ["stream", "streaming", "tokens", "live", "stop", "abort", "sse", "apple fm", "omlx", "latency", "speed"]
      },
      {
        question: "How do I ask about a specific ride from the past?",
        beginnerAnswer: "Just tell the coach which ride you mean! You can say 'Analyze my MyWhoosh ride' or use the date like 'How was my ride on 2026_04_13?'.",
        technicalAnswer: "The coach context includes an index of historical rides with their 'originalFileName'. Because the app follows a YYYY_MM_DD naming convention, the AI can correlate your text query to specific data summaries in the context index.",
        keywords: ["search", "history", "naming", "whoosh", "date"]
      }
    ]
  },
  {
    name: "Platform",
    items: [
      {
        question: "How do I upload activities?",
        beginnerAnswer: "Just click the 'Upload' button in the top bar and pick your ride files from your computer or phone.",
        technicalAnswer: "Select industry-standard .FIT files via the Upload screen. Our parser extracts Global Positioning System (GPS), Power, Heart Rate, and Cadence data for local browser storage.",
        keywords: ["import", "files", "fit", "uploading"]
      },
      {
        question: "What is the Activity History search syntax?",
        beginnerAnswer: "You can find specific rides instantly using prefixes! Try typing 'score:100' to see only rides with that stress score, 'watts:250' for specific power efforts, or 'time:1h' for ride length. You can also search by 'date:2026' or 'file:Lunch'.",
        technicalAnswer: "The history search engine uses strict field-mapping. Supported prefixes include: score: (BikeScore), watts: (Avg Power), time: (Duration), date: (Activity Date), file: (Original Filename), and name: (Activity Name). Combinations like 'MyWhoosh score:120' are supported using AND logic.",
        keywords: ["search", "filter", "syntax", "how to", "commands", "prefix", "format", "find", "score", "watts", "time", "date"]
      },
      {
        question: "How do I find a specific ride in my long history?",
        beginnerAnswer: "Use the search bar in the Activity History panel! You can search generally by name, or use strict commands like 'score:90', 'watts:250', or 'time:1h' to be more precise.",
        technicalAnswer: "The search supports a tokenized syntax. You can use prefixes like score:, bikescore:, watts:, p:, w:, date:, name:, file:, and time: to filter specific data fields without ambiguity.",
        keywords: ["search", "filter", "find", "history", "bikescore", "power", "wattage", "duration", "time", "syntax"]
      },
      {
        question: "Can I search for metrics like BikeScore or Power?",
        beginnerAnswer: "Yes! High-performance search is built-in. If you want to find all rides where you hit a certain stress level or power average, just type the number into the history search bar.",
        technicalAnswer: "The activity filter performs string-based matching across numerical fields (BikeScore, AvgPower) and temporal fields. This allows users to cross-reference performance peaks without manually scrolling through months of data.",
        keywords: ["bikescore", "power", "search", "filter", "metrics", "stats"]
      },
      {
        question: "Is my data stored securely?",
        beginnerAnswer: "Yes. Your data stays on your device in your browser's private storage. We do not see, store, or sell your ride data.",
        technicalAnswer: "VeloAnalytics uses a local-first architecture. Data is persisted in your browser's IndexedDB storage (a secure, browser-based database). No Personally Identifiable Information (PII) or ride telemetry is transmitted to our servers beyond the initial application load.",
        keywords: ["privacy", "security", "database", "storage"]
      },
      {
        question: "Is VeloAnalytics open source or source available?",
        beginnerAnswer: "VeloAnalytics is source-available under a non-commercial license. Anyone can inspect the code and use it for their personal training, but commercial reuse and distribution are restricted.",
        technicalAnswer: "The project is licensed under the VeloAnalytics Software License Version 1.1 (Source-Available, Non-Commercial). Users and athletes are granted the right to inspect, build, modify, and audit the source code locally for non-commercial personal analysis. Commercial exploitation and unauthorized third-party redistribution are strictly prohibited without written consent from the author.",
        keywords: ["license", "source available", "open source", "commercial", "terms", "legal", "copyright"]
      },
      {
        question: "How does the FAQ search in Performance Insights work?",
        beginnerAnswer: "Type multiple words in any order—like 'omlx cors', 'quadrant torque', or 'garmin sleep'—and VeloAnalytics finds every FAQ containing all of your words, putting the closest title and keyword matches at the top.",
        technicalAnswer: "FAQ search uses multi-word AND token matching with punctuation normalization and weighted relevance ranking across question titles (+10), exact keywords (+12), partial keywords (+6), category names (+4), plain-English answers (+2), technical deep dives (+1), and multi-word exact phrases (+15), then sorts matching categories by highest top item score.",
        keywords: ["faq", "search", "help", "performance insights", "find", "keywords", "multi-word", "ranking", "guide"]
      },
      {
        question: "How do Workspaces and Keyboard Navigation speed up daily review?",
        beginnerAnswer: "Use the Workspace capsule bar above the dashboard to focus on 'Morning / Today', 'Session', 'Season & Load', or 'Recovery & Health' without losing any panels—and use Left/Right Arrow keys on your keyboard to step backward or forward through saved workouts, or press Escape to unlock a pinned chart scrubber or close modals.",
        technicalAnswer: "useDashboardState persists activeWorkspace ('all' | 'morning' | 'session' | 'season' | 'recovery') and all panel collapse states in localStorage, while SettingsModal organizes Apple FM, oMLX, Siri AppIntents, and Desktop/Web integrations under the dedicated Platforms tab. Global window keyboard listeners handle ArrowLeft/ArrowRight history traversal and Escape dismissal.",
        keywords: ["workspace", "workspaces", "morning", "session", "season", "recovery", "keyboard", "shortcuts", "arrow", "escape", "platforms"]
      },
      {
        question: "How do I expand an individual panel, the Activity Map, or a dialog to full screen (Focus mode)?",
        beginnerAnswer: "Click the 'Focus' pill button in the header of any dashboard panel—including charts, tables, summaries, Morning Briefing, the Activity Map, desktop Activity History, Velo Coach, Settings, Garmin Sync, and Help—to expand it across the full screen. On the Activity Map, the floating expand button and header Focus button stay synced. Click 'Exit' or press the Escape key to return.",
        technicalAnswer: "Shared PanelFrame, usePanelFullscreen, useDialogFullscreen, and DialogFocusButton primitives (src/components/ui/PanelFrame.tsx) power uniform Focus/Exit overlays (m-0! w-screen h-screen z-[90]/z-[105]) with body scroll lock and capture-phase Escape dismissal across all dashboard panels, ActivityMap, HistorySidebar, IntelligenceDrawer, SettingsModal, GarminSyncModal, and AboutModal. Focus layouts scale chart heights dynamically via flex flex-col flex-1 min-h-0, keep nested KPI cards balanced with centered readable max-widths, and adjust container-query grids smoothly.",
        keywords: ["focus", "full screen", "fullscreen", "expand", "maximize", "zoom", "map", "activity map", "settings", "help", "coach", "history", "dialog", "readability", "accessibility", "escape", "esc", "tables", "charts", "panel"]
      },
      {
        question: "How do the centered icon toolbar and auto-hiding top slider work?",
        beginnerAnswer: "The VeloAnalytics logo stays anchored on the left while a single compact icon-only pill toolbar stays centered right above your dashboard panels—even when sidebars are pinned! Hover any icon for an instant tooltip label, grouped cleanly into Navigation (History, Velo Coach), Data Input (Upload, Quick Log, Garmin Sync), and Workspace (Collapse All, Theme, Settings, Help). On desktop, click the Pin button at the right end of the capsule to switch between always-visible and a sleek auto-hiding top slider.",
        technicalAnswer: "Header.tsx pins the brand logo left and mirrors exact docked sidebar widths (History: 280px/300px, Velo Coach: 320px/350px) on lg+ viewports so the icon capsule remains centered over the workspace content. HeaderIconButton renders instant glassmorphic hover/focus tooltips via var(--app-tooltip-bg). headerAutoHide persists via usePanelPin('header_autohide') (pinned open by default; always pinned below 1024px) with a centered top-edge grab handle, 260ms hide delay, keyboard onFocusCapture reveal, and automatic lock-open during Upload or Garmin Sync.",
        keywords: ["toolbar", "header", "title bar", "icons", "icon bar", "tooltip", "tooltips", "auto hide", "auto-hide", "autohide", "slider", "pin", "unpin", "grab handle", "centered", "watts"]
      },
      {
        question: "How do I dock (pin) Activity History and Velo Coach beside the dashboard?",
        beginnerAnswer: "On wider desktop screens, click the Pin button inside the Activity History (left) or Velo Coach (right) header to lock it beside your dashboard instead of floating on top. Your charts and KPI cards automatically reflow to fit the space cleanly—and when you hide the top toolbar too, docked sidebars stretch to full screen height.",
        technicalAnswer: "HistorySidebar (w-[280px] 2xl:w-[300px]) and IntelligenceDrawer (w-[320px] 2xl:w-[350px]) use usePanelPin() backed by localStorage. One sidebar can dock at ≥1280px (xl), and both can dock simultaneously at ≥1536px (2xl) in a 3-column flex shell. Center KPI strips in SummaryCards and RecoveryAnalysis use Tailwind v4 @container queries so column counts adapt to actual center column width. Passing isHeaderPinned toggles docked sticky geometry between top-16 h-[calc(100vh-4rem)] and top-0 h-screen.",
        keywords: ["dock", "docked", "pin", "pinned", "sidebar", "sidebars", "split", "dual", "3 column", "history", "coach", "velo coach", "layout", "widescreen", "container"]
      },
      {
        question: "What lives in Settings > Platforms?",
        beginnerAnswer: "Settings > Platforms appears only when your operating system has OS-specific integrations—keeping Linux, Windows, and non-Mac browsers completely clean and platform-agnostic. On macOS (Web and Desktop), it groups Siri & Shortcuts setup, Apple FM, and oMLX; the Native macOS Speech Synthesis note appears exclusively inside the macOS Desktop app.",
        technicalAnswer: "src/lib/platform.ts detects host OS ('macos' | 'windows' | 'linux' | 'other') separately from the Tauri runtime (isTauri). SettingsModal hides the Platforms tab unless platform.hasPlatformIntegrations is true, PlatformsTab strictly gates the Apple & macOS Ecosystem card on platform.isMacOS (and Native macOS TTS on platform.isTauri), and VoiceAndSiriSection hides the Apple Intelligence & Siri block on non-macOS systems.",
        keywords: ["platforms", "settings", "macos", "windows", "linux", "web", "apple", "siri", "omlx", "apple fm", "desktop", "tauri"]
      },
      {
        question: "Why does every metric keep the exact same color across all charts?",
        beginnerAnswer: "VeloAnalytics assigns one globally unique color to each of its 58 metrics—for example Power is always orange, Heart Rate is red, W' Balance is purple, Cadence is green, and Velo Readiness is gold—so you can scan any chart or KPI card instantly in both Light and Dark modes.",
        technicalAnswer: "All telemetry, cycling dynamics, training load, multisport, and recovery indicators reference src/constants/metricColors.ts (METRIC_COLORS), enforcing 58 unique, collision-free hex values balanced for Light (#f8f9fa) and Dark (#0a0a0a) contrast. Intensity zones (Z1–Z7), semantic status badges, and sport badges maintain separate scopes.",
        keywords: ["color", "colors", "palette", "legend", "metric colors", "hex", "58", "unique", "dark mode", "light mode", "consistency"]
      }
    ]
  },
  {
    name: "Garmin Connect Sync",
    items: [
      {
        question: "How does Garmin Connect direct sync work across sports?",
        beginnerAnswer: "With one click on 'Sync Garmin' in the top bar, VeloAnalytics pulls your recent rides, XC ski workouts, runs, swims, strength sessions (including sets and reps), and overnight sleep and HRV automatically—no manual .FIT file exporting needed.",
        technicalAnswer: "VeloAnalytics connects directly to the Garmin Connect Personal API (via Rust HTTP in Tauri Desktop or the /api/garmin proxy on Web). All multisport activities are downloaded in native binary .FIT format and classified by classifyFitSport() / classifyGarminActivityType() into Cycling, XC Skiing, Running, Swimming, Strength, Rowing, Hiking, or Cross-Train alongside dailySleepData and dailyHrvData health endpoints.",
        keywords: ["garmin", "sync", "connect", "direct", "automatic", "activities", "fit", "sleep", "hrv", "multisport", "xc ski", "strength", "running", "swimming"]
      },
      {
        question: "How do I get a Garmin Personal API Key?",
        beginnerAnswer: "Go to developer.garmin.com and sign up for the Garmin Connect Developer Program (Personal API Key). Once approved, copy your generated Personal API Key and paste it into Settings > Garmin Connect in VeloAnalytics.",
        technicalAnswer: "Garmin Connect Personal API keys are issued via the Garmin Developer Portal (developer.garmin.com/gc-developer-program/personal/). In Settings > Garmin Connect, paste your Personal API Key into the single input field and click 'Test Connection'. The app directly exchanges your key for a short-lived bearer token via Garmin's token service. For detailed instructions, refer to 'docs/GARMIN_CONNECT_SETUP.md'.",
        keywords: ["garmin", "api", "key", "token", "setup", "developer", "credentials"]
      },
      {
        question: "Will syncing Garmin activities duplicate rides I already uploaded?",
        beginnerAnswer: "No! VeloAnalytics checks every ride's unique Garmin ID and file fingerprint before importing. If you already dragged in that ride file earlier, it will be skipped safely without creating doubles.",
        technicalAnswer: "Duplicate prevention uses a two-tier strategy: 1) External ID checking: The activity's Garmin activityId is cross-referenced against previously synced records in IndexedDB. 2) Content Fingerprinting: The raw binary payload hash and timestamp match existing local activity records, ensuring idempotent synchronizations without duplicate database entries.",
        keywords: ["duplicate", "deduplication", "garmin", "import", "skip", "idempotent", "clean"]
      },
      {
        question: "How do Garmin Sleep and HRV metrics sync and integrate with my Readiness Score?",
        beginnerAnswer: "When you sync, VeloAnalytics requests your latest sleep and overnight HRV data alongside your rides. Your deep, light, and REM sleep hours, sleep score, resting heart rate, and HRV balance flow straight into your daily Recovery and Experimental Velo Readiness calculations.",
        technicalAnswer: "During synchronization, the app calls the Garmin Personal Health endpoints (/wellness-service/wellness/dailySleepData, /hrv-service/hrv/dailyHrvData, and dailyHeartRate for resting HR). Timestamps are normalized into local ISO calendar dates and merged non-destructively into the wellness store. The Readiness engine immediately computes rolling 7-day HRV baselines and adjusts the 4-pillar readiness index.",
        keywords: ["sleep", "hrv", "wellness", "readiness", "stages", "rem", "deep", "recovery", "garmin", "baseline"]
      },
      {
        question: "Is my Garmin Connect data private and secure?",
        beginnerAnswer: "Yes, 100%. Your Garmin API credentials and ride files stay strictly on your device. We do not operate external tracking servers or store your passwords. Your tokens are saved only in your own device's private storage.",
        technicalAnswer: "All Garmin Personal API keys and session tokens are stored exclusively in client-side localStorage or Tauri's native secure app storage. In desktop Tauri builds, requests talk directly from your machine to connectapi.garmin.com over TLS. No telemetry, third-party relays, or intermediary data harvesting occurs.",
        keywords: ["privacy", "security", "credentials", "local", "secret", "token", "encryption", "safe"]
      },
      {
        question: "What should I do if Garmin sync fails or hits a rate limit?",
        beginnerAnswer: "Garmin limits how many requests you can make each minute. If you see a warning about rate limits, wait a few minutes before trying again. You can also test your connection anytime in Settings > Garmin Connect using the 'Test Connection' button.",
        technicalAnswer: "Garmin Connect Personal API imposes standard per-minute and daily rate limits (HTTP 429 Too Many Requests). The VeloAnalytics sync client implements exponential backoff and inspects HTTP response status codes. The 'Test Connection' button in Settings verifies your API key by exchanging it for a token and testing activity discovery before running bulk downloads.",
        keywords: ["rate limit", "429", "error", "failed", "test connection", "troubleshoot", "garmin"]
      }
    ]
  },
  {
    name: "Wellness & Recovery",
    items: [
      {
        question: "What is Sleep Quality?",
        beginnerAnswer: "A single number (0-100) that summarizes how well you slept. It looks at your heart rate, how much you moved, and how long you were in different sleep stages.",
        technicalAnswer: "The VeloAnalytics Sleep Quality metric integrates pulse oximetry, heart rate variability, respiration rate, and movement data to quantify sleep architecture (Light, Deep, REM) and overall quality.",
        keywords: ["sleep", "quality", "recovery", "rest", "night"]
      },
      {
        question: "What is Readiness Score?",
        beginnerAnswer: "Think of this as your body's daily 'energy tank' status. It tells you how prepared you are for a hard workout vs. when you should take it easy, based on your sleep and recovery patterns.",
        technicalAnswer: "The Readiness Score is a composite metric derived from overnight recovery indicators. It models the body's autonomic state using heart rate variability (HRV), resting heart rate, and sleep architecture data to estimate current physiological work capacity.",
        keywords: ["readiness", "score", "energy", "tank", "battery", "recovery", "prep"]
      },
      {
        question: "What is the Experimental Velo Readiness score?",
        beginnerAnswer: "This is a custom calculation that combines your sleep, recovery time, HRV, and training load into one mega-score. Unlike standard averages, it is 'pessimistic'—if even one thing like your HRV or recovery is in the red, it will slash your total score to prevent overtraining. We also include a 'Spike Guard' that detects if you worked significantly harder than your recent average, which is critical if you are recovering from illness.",
        technicalAnswer: "Experimental Velo Readiness uses a non-linear mixed suppression model: (Base * 30%) + (Base * 70% * SuppressionRatio). It includes a Relative Intensity Spike Suppression rule: If a single session's BikeScore exceeds 5.0x your current CTL (LTS), the Load Pillar is force-dropped to 0 (Red). This accounts for inflammatory risk in illness-recovery periods. It also applies a -15 deduction for sleep debt (<6h) and hard caps based on estimated recovery time and ACWR peaks.",
        keywords: ["readiness", "experimental", "calculation", "formula", "weighting", "penalties", "algorithm", "custom", "garmin", "spike", "illness", "recovery", "lts", "ctl", "velo-readiness"]
      },
      {
        question: "What is PulseOX (Oxygen Saturation)?",
        beginnerAnswer: "This measures how much oxygen is in your blood. It's usually between 95% and 100%. If it drops significantly, it can be an early sign that you're getting sick or struggling with high altitude.",
        technicalAnswer: "Pulse Oximetry (PulseOX) measures the percentage of hemoglobin in the blood that is saturated with oxygen. Deviations from an athlete's personal baseline can indicate respiratory stress, altitude acclimatization issues, or acute illness.",
        keywords: ["pulseox", "oxygen", "spo2", "blood", "altitude", "sickness"]
      },
      {
        question: "What is Respiration Rate?",
        beginnerAnswer: "How many breaths you take per minute while resting. If your breathing speeds up for no reason, it often means your body is working hard to fight off stress or illness, even before you feel symptoms.",
        technicalAnswer: "Respiration Rate represents the number of breaths per minute (bpm). In VeloAnalytics, we track resting respiration trends; an increase in resting bpm is a high-confidence indicator of sympathetic nervous system activation and systemic physiological stress.",
        keywords: ["breathing", "respiration", "breath", "lungs", "illness", "bpm"]
      },
      {
        question: "What is Heart Rate Variability (HRV)?",
        beginnerAnswer: "HRV measures the tiny differences in time between your heartbeats. When you're well-recovered, these differences are higher. When you're tired or stressed, your heart beats more like a metronome (lower HRV).",
        technicalAnswer: "HRV measures the variation in the R-R interval (the time between heartbeats). High HRV indicates a healthy balance between the Sympathetic and Parasympathetic nervous systems. A significant drop in overnight HRV relative to your baseline is a strong indicator of systemic fatigue or impending overtraining.",
        keywords: ["hrv", "recovery", "autonomic", "nervous system", "readiness", "readiness score"]
      },
      {
        question: "How do I import my Garmin health data?",
        beginnerAnswer: "You can sync it automatically in one click with the new 'Sync Garmin' button in the top bar! Alternatively, you can still manually export your Sleep and HRV Status as CSV files from Garmin and upload them in Settings > Maintenance under 'Wellness Data'.",
        technicalAnswer: "VeloAnalytics supports both automated retrieval via the Garmin Connect Personal API (syncing activities, sleep stages, and overnight HRV) and manual offline CSV exports. Data is stored locally in IndexedDB and correlated by date with your activities to provide physiological recovery context for your coaching analysis.",
        keywords: ["import", "garmin", "csv", "wellness", "health", "data", "upload", "sync"]
      },
      {
        question: "Which Garmin CSV export formats are supported?",
        beginnerAnswer: "Standard Garmin Sleep and HRV CSV exports across daily, weekly, and yearly views are supported. The parser detects the format automatically when uploaded.",
        technicalAnswer: "VeloAnalytics automatically parses standard Garmin CSV exports, normalizing timestamps into ISO dates and storing records locally in your browser.",
        keywords: ["garmin", "csv", "format", "sleep", "hrv", "wellness"]
      },
      {
        question: "How do I read the Readiness / VRS vs. Form (SB) overlay in Recovery Status?",
        beginnerAnswer: "Inside the Recovery Status panel, click 'Readiness vs Form (SB)' (or 'VRS vs Form (SB)' when experimental Velo Readiness is enabled in Settings → General) to plot your daily readiness score (0–100) alongside your Training Stress Balance / Form SB (green line) over 14, 30, or 60 days. It makes it easy to spot when heavy training load is pulling your morning recovery down or when a taper brings both freshness and readiness up.",
        technicalAnswer: "RecoveryAnalysis honors aiSettings.useExperimentalReadiness: by default it plots Standard Readiness (Garmin readinessScore when present, otherwise calculateStandardReadiness(), cyan #0891b2); when VRS is enabled it plots calculateVeloReadiness() (gold #ca8a04) in a dual-axis ComposedChart (Readiness Area on left 0–100 axis, Form SB Line on right axis with y=0 freshness reference line).",
        keywords: ["vrs", "sb", "form", "overlay", "recovery status", "readiness", "standard readiness", "dual axis", "fatigue", "taper"]
      },
      {
        question: "How does Morning Briefing synthesize my readiness, load, and zone polarization?",
        beginnerAnswer: "Morning Briefing sits in your Morning / Today workspace and gives you a fast, 100% offline daily readout. It pulls together your overnight Sleep Score, HRV baseline, Resting Heart Rate, Fitness/Fatigue/Form (LTS/STS/SB), ACWR spike check, and your trailing 7-day Time-in-Zone mix—then highlights whether to push, stay steady, or focus on recovery. Click 'Ask Coach Briefing' anytime to send those signals straight into Velo Coach.",
        technicalAnswer: "MorningBriefingCard executes deterministically on-device without LLM calls: it combines standard Readiness or opt-in Velo Readiness (VRS) with penalty badges, Banister PMC metrics (LTS, STS, SB), ACWR = STS ÷ LTS (cautionary threshold > 1.35), and trailing 7-day polarized zone percentages (Base Z1–Z2, Tempo/Threshold Z3–Z4, High Z5+ using Power, HR, or Pace channels). Triggering 'Ask Coach Briefing' routes the live telemetry snapshot into Velo Coach's Phase 2-aware prompt.",
        keywords: ["morning", "briefing", "morning briefing", "today", "daily", "readiness", "acwr", "polarization", "offline", "coach briefing", "sleep", "hrv"]
      }
    ]
  },
  {
    name: "Maintenance & Portability",
    items: [
      {
        question: "How do I deploy VeloAnalytics to Vercel?",
        beginnerAnswer: "You can host your own private version of VeloAnalytics on Vercel for free. It involves connecting your GitHub account and pasting your sensitive API keys into Vercel's secure settings.",
        technicalAnswer: "Vercel is the recommended hosting provider for this Vite/React application. You can find a detailed Step-by-Step guide in the 'docs/DEPLOY_VERCEL.md' file in the project root. It covers environment variable configuration and CI/CD setup.",
        keywords: ["vercel", "deploy", "host", "online", "private", "website"]
      },
      {
        question: "Can I build VeloAnalytics as a desktop app with Tauri?",
        beginnerAnswer: "Yes! If you want a standalone app on macOS (Apple Silicon & Intel), Windows, or Linux (x64 & ARM64) that doesn't need a browser, you can download pre-built Tauri v2 installers from GitHub Releases or build it locally yourself for privacy and speed.",
        technicalAnswer: "Tauri v2 bundles this web application into native binaries for macOS (.dmg), Windows (.msi / .exe), and Linux x64 & ARM64 (.AppImage / .deb). Automated builds run on GitHub Actions (.github/workflows/release.yml), and local Rust/Tauri build instructions are available in 'docs/LOCAL_BUILD.md'.",
        keywords: ["tauri", "desktop", "app", "exe", "dmg", "appimage", "deb", "local", "rust", "windows", "mac", "linux", "arm", "arm64", "aarch64", "ubuntu"]
      },
      {
        question: "How do I backup my data and settings?",
        beginnerAnswer: "Go to Settings > Maintenance. You have two dedicated export tools: click 'Download Config' to save all your preferences, secret API keys (AI, Garmin, Maps), per-provider Coach Personas, your Multisport Coaching Context ('Sport CV'), strength templates, thresholds, and bike profiles as a JSON file. Click 'Export .FIT Archive (ZIP)' to batch-export all raw .FIT activity files stored in your local database into a compressed ZIP folder.",
        technicalAnswer: "VeloAnalytics separates configuration from binary activity data for maximal reliability: 'Download Config' serializes localStorage settings, providerPrompts, promptPresets, multisportCoaching ('Sport CV'), pmcIncludedSports, multisportThresholds, strengthTemplates, Garmin Connect credentials/sync rules, CP/HR thresholds, and equipment profiles into veloanalytics_config_backup.json. 'Export .FIT Archive (ZIP)' retrieves every original .FIT file from IndexedDB, compresses them in memory with fflate, and downloads veloanalytics_fit_archive.zip.",
        keywords: ["backup", "export", "download", "save", "config", "zip", "fit archive", "json", "presets", "prompts", "sport cv", "strength templates"]
      },
      {
        question: "How do I restore a backup from another device?",
        beginnerAnswer: "Migration is a simple 2-step process: First, go to Settings > Maintenance and select your Config JSON file to restore all your settings, API keys, and bike profiles in one second. Second, drag and drop your .zip archive (or original .FIT files) directly onto the app. VeloAnalytics will automatically unpack and parse all rides, instantly repopulating your detailed charts and database!",
        technicalAnswer: "First, import your veloanalytics_config_backup.json in Settings > Maintenance to restore application state, API secrets, and thresholds atomically. Second, drop the veloanalytics_fit_archive.zip file onto the application dropzone. The background uploader automatically decompresses the archive in memory via unzipSync(), runs batch Web Worker parsing across all .FIT files, and repopulates IndexedDB with full second-by-second telemetry, maps, and intervals.",
        keywords: ["restore", "import", "upload", "recovery", "migration", "zip", "unpack"]
      }
    ]
  },
  {
    name: "Apple & Siri",
    items: [
      {
        question: "How does Siri know my Velo Readiness and recent rides?",
        beginnerAnswer: "Whenever you record or look at your rides, VeloAnalytics writes a private snapshot file to your Mac. When you ask Siri or use Spotlight, macOS directly reads that file. It's fast, private, and works even when the app is closed.",
        technicalAnswer: "The app invokes the native Rust Tauri command `sync_siri_snapshot`, which writes JSON metrics to `~/Library/Application Support/com.bruce.veloanalytics/siri_snapshot.json`. The native Swift `VeloAppIntents` and macOS Shortcuts inspect this atomic cache directly with sub-50ms latency.",
        keywords: ["siri", "apple", "voice", "spotlight", "shortcuts", "readiness", "mac", "intents"]
      },
      {
        question: "What voice phrases can I ask Siri?",
        beginnerAnswer: "You can ask: 'What is my Velo Readiness?', 'What was my last ride?', 'How much did I ride this week?', and 'Check my 28-day training load'.",
        technicalAnswer: "Phrases are registered via `AppShortcutsProvider` in `native-macos/VeloAppIntents.swift`. Handled intents include `GetVeloReadinessIntent`, `GetVeloLatestRideIntent`, `GetVeloTrainingLoadIntent`, and `AskVeloCoachIntent`.",
        keywords: ["phrases", "commands", "voice", "ask", "speak", "prompts"]
      },
      {
        question: "Where are the Tauri and Xcode files to build this on my Mac?",
        beginnerAnswer: "In your project root under `native-macos/src-tauri-templates/`. You can copy them straight into your `src-tauri` folder to get full file permissions, microphone access, and Siri synchronization working immediately.",
        technicalAnswer: "The `native-macos` directory contains `src-tauri-templates/` with 7 pre-configured template files: `Cargo.toml`, `default.json` capability permissions, `lib.rs`, `main.rs`, `tauri.conf.json`, `Info.plist`, and `Entitlements.plist`, as well as `VeloAppIntents.swift` for Xcode.",
        keywords: ["tauri", "xcode", "swift", "build", "rust", "desktop", "native", "plist", "entitlements"]
      }
    ]
  },
  {
    name: "Velo Coach & Voice Intelligence",
    items: [
      {
        question: "How do I ask questions using my voice in Velo Coach?",
        beginnerAnswer: "Click the microphone button in the Velo Coach input box and speak your question naturally. Once you finish speaking, Velo Coach transcribes your question and automatically submits it to your coach.",
        technicalAnswer: "Voice input is powered by the browser-native Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) operating in single-utterance discrete mode (`continuous: false`). The speech recognition engine handles endpoint detection and streams interim and final transcription tokens into the prompt input with zero server latency.",
        keywords: ["voice", "microphone", "mic", "speak", "speech", "coach", "audio", "talk"]
      },
      {
        question: "Can Velo Coach speak its answers back to me?",
        beginnerAnswer: "Yes! You can click the speaker icon next to any coach message to hear it read aloud. You can also toggle the 'VOICE' capsule button to 'AUTO' in the coach header so every response is automatically spoken out loud.",
        technicalAnswer: "Speech synthesis utilizes the browser-native `window.speechSynthesis` engine. The audio output stream runs client-side, respecting user audio volume and pitch controls, and can be stopped instantly at any time by clicking the active speaker button or closing the drawer.",
        keywords: ["read aloud", "audio", "spoken", "speech synthesis", "tts", "auto speak", "listen", "speaker"]
      },
      {
        question: "How does the voice engine pronounce complex cycling terms and formulas?",
        beginnerAnswer: "Velo Coach includes an intelligent cycling dictionary. It automatically pronounces scientific terms naturally—saying 'X-Power' for xPower, 'W prime balance' for W'bal, 'Critical Power' for CP, and pronouncing units like Watts, Kilojoules, and Beats Per Minute.",
        technicalAnswer: "Before passing markdown to the SpeechSynthesisUtterance queue, text is processed through `sanitizeMarkdownForSpeech()`. This strips code fences, equations, and markdown artifacts, and expands sports science terminology and Option A Unicode symbols (e.g. `xPower` -> X-Power, `W'bal` -> W prime balance, `BikeScore™` -> BikeScore, `Pw:HR` -> aerobic decoupling, `VRS` -> Velo Readiness Score, and SI unit symbols like `KJ`, `W`, `BPM`, `RPM`).",
        keywords: ["pronounce", "pronunciation", "dictionary", "wbal", "xpower", "cp", "kilojoules", "watts", "bpm", "terms"]
      },
      {
        question: "Is my voice data sent to external cloud speech servers?",
        beginnerAnswer: "No. VeloAnalytics uses the native speech engine already built into your browser and operating system (such as Apple Speech on macOS or Chrome Speech). Your voice audio is not recorded or stored on any VeloAnalytics server.",
        technicalAnswer: "Speech transcription and synthesis are executed locally via standard W3C Web Speech API interfaces. In native macOS Tauri builds, audio is piped through macOS CoreAudio and Apple's native Speech framework with explicit NSMicrophoneUsageDescription and NSSpeechRecognitionUsageDescription privacy protections.",
        keywords: ["privacy", "offline", "security", "cloud", "recording", "data", "mic permission"]
      }
    ]
  },
  {
    name: "Multisport, XC Ski & Strength",
    items: [
      {
        question: "How does VeloAnalytics calculate training load across cycling, XC skiing, running, swimming, and strength?",
        beginnerAnswer: "VeloAnalytics uses transparent, open-science load models for every sport—never proprietary black-box scores—and puts everything onto the same 100-points-per-hour-at-threshold scale: BikeScore™ for power rides, PaceLoad for running and swimming, HRSS (heart-rate reserve) for XC skiing and HR-only cardio, and sRPE (1–10 effort rating) for gym strength or quick-logged sessions.",
        technicalAnswer: "All sports normalize to a unified 100 pts/hr threshold dose: 1) Cycling uses BikeScore™ ((t × xPower × RI) ÷ (CP × 3600)) × 100; 2) Running uses PaceLoad via Minetti (2002) Grade-Adjusted Pace polynomial with 25s EWMA and 4th-power weighting; 3) Swimming uses PaceLoad via Critical Swim Speed (CSS) hydrodynamic cubic scaling (ActiveHours × IR³ × 100); 4) XC Skiing, hiking, rowing, and non-power cardio use Banister HR-Reserve TRIMP normalized at LTHR (~88% HRR) into HRSS; 5) Strength and heart-rate-free sessions use Foster CR-10 Session-RPE: sRPE = Hours × (RPE ÷ 10)² × 100. Implied RI derives as √(Load ÷ (Hours × 100)).",
        keywords: ["open science", "paceload", "hrss", "srpe", "bikescore", "minetti", "gap", "css", "banister", "trimp", "foster", "rpe", "load", "multisport", "training load", "tss", "hrtss", "rpetss"]
      },
      {
        question: "How does Cross-Country Skiing (XC Skiing / XC SKI) work in VeloAnalytics?",
        beginnerAnswer: "Drop a .FIT file or sync from Garmin Connect and VeloAnalytics automatically detects classic, skate, or roller skiing as XC Skiing. Because snow speed changes with wax and snow conditions, VeloAnalytics shows both your speed (KM/H) and ski pace (MIN/KM), calculates your training stress from your heart rate (HRSS), and measures pace-to-heart-rate drift (Pa:HR) across the ski.",
        technicalAnswer: "classifyFitSport() and classifyGarminActivityType() map Garmin FIT sport 12 and cross_country_ski / skate_ski / classic_ski / nordic / roller_ski tags to SportCategory 'skiing' ('XC Skiing' / 'XC SKI'). XC Skiing computes Banister HRSS (falling back to sRPE if HR is absent), dual KM/H speed + MIN/KM pace, Elevation Gain, Efficiency Factor (Speed ÷ Avg HR), and Pa:HR decoupling without forcing dry-land running PaceLoad onto variable snow glide speeds.",
        keywords: ["xc", "xc ski", "xc skiing", "cross country", "nordic", "skate", "classic", "roller ski", "snow", "pa:hr", "hrss", "pace", "speed"]
      },
      {
        question: "How does the Strength & Sets panel work with Garmin workouts, tonnage, and Session RPE?",
        beginnerAnswer: "The Strength & Sets panel shows equal-width summary cards for Total Tonnage, Active Sets / Reps, and Exercises alongside a compact 1–10 Session RPE bar on the same row. Your exercise log mirrors Garmin's columns—numbering active sets chronologically from 1 to N, showing Weight, Reps, Volume, and (when present in the .FIT file) Time and Rest duration—and lets you edit weights or add sets right inside the table.",
        technicalAnswer: "StrengthAnalysisSection renders a balanced desktop KPI strip (Total Tonnage, Active Sets / Reps, Exercises, and Foster CR-10 1–10 Session RPE selector), plus a Garmin-aligned table featuring chronological sequential active set indices (1..N; rest rows excluded from active count), Exercise, conditional Time and Rest columns when durationSec/restSec telemetry exists in FIT set messages, Reps, editable Weight (KG or LBS), Volume (Reps × Weight), and inline delete/add actions. Editing Session RPE updates sRPE load and implied RI live when HR/power telemetry is absent, with CSV and PNG exports.",
        keywords: ["strength", "sets", "tonnage", "weight", "reps", "volume", "time", "rest", "rpe", "cr-10", "garmin", "gym", "lifting", "weights", "csv", "inline edit"]
      },
      {
        question: "How do I log a strength or multisport workout without a .FIT file?",
        beginnerAnswer: "Click the '+' (Quick-Log) button in the top bar or Activity History header. Pick any sport (including Strength, XC Skiing, Cycling, Running, Swimming, Rowing, Hiking, or Cross-Train), enter duration, optional distance/avg HR/RPE—or load a Strength template like Lower Body Strength—and save straight into your local calendar and PMC.",
        technicalAnswer: "QuickLogModal creates a local ActivitySummary entry directly in IndexedDB without requiring binary FIT telemetry. It supports built-in StrengthTemplate presets (Lower Body Strength, Upper Push / Pull, Cyclist Core & Stability), automatic stressSource assignment (HRSS when Avg HR is provided vs. Foster CR-10 sRPE otherwise), and instant inclusion in PMC, Training Load, Volume Trends, and Velo Coach context.",
        keywords: ["quick log", "quick-log", "manual", "log", "plus", "template", "no fit", "gym", "strength", "xc ski"]
      },
      {
        question: "Why do the sport filter bars in PMC, Training Load, and Volume Trends only show certain sports?",
        beginnerAnswer: "VeloAnalytics keeps your dashboard clean by automatically scanning your uploaded workouts and showing filter buttons only for the sports you actually log. If you ride and lift weights, you will see Bike and Strength; as soon as you add XC Skiing or Running, those filters appear automatically.",
        technicalAnswer: "PmcAnalysis, TrainingLoadAnalysis, and VolumeTrendsAnalysis dynamically derive availableSports from the active activities collection ordered canonically via ALL_SPORTS_ORDER. Toggling individual sport capsules updates per-sport stacked load/volume bars and allows isolating single-sport or combined multisport PMC curves (LTS, STS, SB).",
        keywords: ["filter", "sport filter", "adaptive", "pmc", "training load", "volume trends", "available sports", "multisport"]
      },
      {
        question: "What is Multisport Coaching Context ('Sport CV') in Settings > Intelligence?",
        beginnerAnswer: "Think of it as your athletic Sport CV that tells Velo Coach who you are as a multisport athlete. Under Settings > Intelligence, select your Primary Sports, why you lift weights (Strength Training Goal, such as Cyclist Injury Resilience or Hypertrophy), your current Training Phase (Base, Build, Peak, Recovery, Off-Season), and optional Athlete Notes. You do not need to write separate prompts per sport—Velo Coach automatically reads your Sport CV together with every workout.",
        technicalAnswer: "Settings > Intelligence > Multisport Coaching Context persists multisportCoaching (primarySports, strengthGoal, trainingPhase, athleteNotes) inside AISettings and Config JSON backups. buildCoachContext() injects this structured coachingProfile into Velo Coach's system prompt, automatically summarizes strength movement patterns (lowerCompound, upperPull, upperPush, coreStability, conditioning), and omits irrelevant zero-valued cycling fields on non-cycling workouts—paired with upgraded factory presets tailored for multisport reasoning.",
        keywords: ["sport cv", "coaching context", "multisport coaching", "athlete notes", "strength goal", "training phase", "primary sports", "prompts", "velo coach", "lifting"]
      }
    ]
  }
];

export const FAQ_SYNONYMS: Record<string, string[]> = {
  xc: ['skiing', 'ski', 'cross', 'nordic'],
  nordic: ['skiing', 'xc', 'cross'],
  skate: ['skiing', 'xc'],
  classic: ['skiing', 'xc'],
  ski: ['skiing', 'xc'],
  tss: ['bikescore', 'paceload', 'hrss', 'srpe', 'load', 'stress', 'open'],
  hrtss: ['hrss', 'banister', 'trimp', 'load'],
  rpetss: ['srpe', 'foster', 'rpe', 'load'],
  ftp: ['cp', 'critical', 'threshold'],
  np: ['xpower', 'isopower'],
  if: ['ri', 'relative', 'intensity'],
  weights: ['strength', 'tonnage', 'sets', 'lifting'],
  lifting: ['strength', 'tonnage', 'sets', 'weights'],
  gym: ['strength', 'sets', 'tonnage', 'quick'],
  cv: ['coaching', 'multisport', 'profile', 'context'],
  bio: ['coaching', 'multisport', 'notes'],
  mac: ['macos', 'apple', 'dmg', 'desktop', 'tauri'],
  win: ['windows', 'msi', 'exe', 'desktop'],
  windows: ['desktop', 'tauri', 'msi', 'exe'],
  linux: ['desktop', 'tauri', 'appimage', 'deb', 'ubuntu', 'arm', 'arm64', 'aarch64'],
  arm: ['arm64', 'aarch64', 'linux', 'ubuntu', 'apple'],
  arm64: ['arm', 'aarch64', 'linux', 'ubuntu', 'desktop'],
  ubuntu: ['linux', 'deb', 'appimage', 'arm64', 'desktop'],
  apple: ['macos', 'siri', 'fm'],
  vam: ['climb', 'ascent', 'vertical', 'elevation', 'grade'],
  quadrant: ['torque', 'cadence', 'biomechanics', 'rpm', 'nm'],
  zoom: ['slice', 'interval', 'drag', 'crop'],
  tiz: ['zone', 'zones', 'time', 'polarized'],
  vrs: ['readiness', 'velo', 'sb', 'form'],
  briefing: ['morning', 'today', 'daily', 'readiness', 'acwr'],
  morning: ['briefing', 'today', 'daily', 'readiness'],
  acwr: ['acute', 'chronic', 'ratio', 'workload', 'spike', 'sts', 'lts'],
  platforms: ['macos', 'windows', 'linux', 'web', 'siri', 'apple'],
  color: ['colors', 'palette', 'hex', 'legend'],
  colors: ['color', 'palette', 'hex', 'legend'],
  palette: ['color', 'colors', 'hex', 'metric'],
  focus: ['fullscreen', 'maximize', 'expand', 'panel', 'map'],
  fullscreen: ['focus', 'maximize', 'expand', 'panel', 'map'],
  maximize: ['focus', 'fullscreen', 'expand'],
  toolbar: ['header', 'icons', 'slider', 'autohide', 'pin', 'tooltip'],
  header: ['toolbar', 'icons', 'slider', 'autohide', 'pin'],
  autohide: ['slider', 'toolbar', 'header', 'pin'],
  slider: ['autohide', 'toolbar', 'header', 'pin'],
  pin: ['dock', 'sidebar', 'toolbar', 'autohide', 'split'],
  dock: ['pin', 'sidebar', 'split', 'dual', 'history', 'coach'],
  sidebar: ['dock', 'pin', 'history', 'coach', 'split'],
  discover: ['auto', 'cp', 'wprime', 'regression', 'watts'],
  wprime: ['discover', 'joules', 'kj', 'battery', 'anaerobic'],
  joules: ['kj', 'wprime', 'override', 'unit'],
};
