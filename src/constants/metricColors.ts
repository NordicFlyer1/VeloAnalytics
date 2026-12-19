export type MetricColorKey =
  // Core Ride & Multisport Telemetry
  | 'power'
  | 'wPrimeBalance'
  | 'heartRate'
  | 'cadence'
  | 'speed'
  | 'pace'
  | 'altitude'
  | 'slope'
  | 'efficiencyFactor'
  | 'paceEfficiency'
  | 'decoupling'
  | 'calories'
  | 'temperature'
  // Cycling Dynamics
  | 'leftPedal'
  | 'rightPedal'
  | 'peakPowerPhase'
  | 'pcoLeft'
  | 'pcoRight'
  | 'leftRightBalance'
  | 'powerPhaseStart'
  | 'powerPhaseEnd'
  | 'torqueEffectiveness'
  | 'pedalSmoothness'
  | 'riderPosition'
  | 'riderStanding'
  // Training Load, Volume & Multisport
  | 'trainingStress'
  | 'relativeIntensity'
  | 'fitnessLts'
  | 'fatigueSts'
  | 'formSb'
  | 'distance'
  | 'duration'
  | 'elevationGain'
  | 'strengthTonnage'
  | 'strengthSets'
  | 'swimSwolf'
  | 'swimLengths'
  // Recovery & Wellness
  | 'hrv'
  | 'pulseOx'
  | 'respiration'
  | 'restingHeartRate'
  | 'sleepQuality'
  | 'standardReadiness'
  | 'veloReadiness'
  // Power Profile & Comparison
  | 'peakPower1m'
  | 'peakPower5m'
  | 'peakPower20m'
  | 'criticalPower'
  | 'powerCurve90d'
  | 'comparisonSlot1'
  | 'comparisonSlot2'
  | 'comparisonSlot3'
  | 'comparisonSlot4'
  // Biomechanics & Climbing
  | 'climbVam'
  | 'quadrantQ1'
  | 'quadrantQ2'
  | 'quadrantQ3'
  | 'quadrantQ4';

export interface MetricColorEntry {
  id: MetricColorKey;
  label: string;
  hex: string;
  category: 'core' | 'dynamics' | 'load' | 'recovery' | 'powerProfile' | 'biomechanics';
}

export const METRIC_COLORS: Record<MetricColorKey, MetricColorEntry> = {
  // Core Ride & Multisport Telemetry
  power: { id: 'power', label: 'Power', hex: '#f97316', category: 'core' },
  wPrimeBalance: { id: 'wPrimeBalance', label: "W' Balance", hex: '#a855f7', category: 'core' },
  heartRate: { id: 'heartRate', label: 'Heart Rate', hex: '#ef4444', category: 'core' },
  cadence: { id: 'cadence', label: 'Cadence / Stroke Rate', hex: '#22c55e', category: 'core' },
  speed: { id: 'speed', label: 'Speed', hex: '#06b6d4', category: 'core' },
  pace: { id: 'pace', label: 'Pace', hex: '#2563eb', category: 'core' },
  altitude: { id: 'altitude', label: 'Altitude', hex: '#f59e0b', category: 'core' },
  slope: { id: 'slope', label: 'Slope', hex: '#64748b', category: 'core' },
  efficiencyFactor: { id: 'efficiencyFactor', label: 'Efficiency Factor (EF)', hex: '#be185d', category: 'core' },
  paceEfficiency: { id: 'paceEfficiency', label: 'Pace Efficiency (Pace EF)', hex: '#9333ea', category: 'core' },
  decoupling: { id: 'decoupling', label: 'Aerobic / Pace Decoupling', hex: '#a21caf', category: 'core' },
  calories: { id: 'calories', label: 'Calories', hex: '#c2410c', category: 'core' },
  temperature: { id: 'temperature', label: 'Temperature', hex: '#78716c', category: 'core' },

  // Cycling Dynamics
  leftPedal: { id: 'leftPedal', label: 'Left Pedal / Power Phase', hex: '#38bdf8', category: 'dynamics' },
  rightPedal: { id: 'rightPedal', label: 'Right Pedal / Power Phase', hex: '#fb7185', category: 'dynamics' },
  peakPowerPhase: { id: 'peakPowerPhase', label: 'Peak Power Phase', hex: '#fbbf24', category: 'dynamics' },
  pcoLeft: { id: 'pcoLeft', label: 'Platform Center Offset (Left)', hex: '#14b8a6', category: 'dynamics' },
  pcoRight: { id: 'pcoRight', label: 'Platform Center Offset (Right)', hex: '#0d9488', category: 'dynamics' },
  leftRightBalance: { id: 'leftRightBalance', label: 'L/R Balance', hex: '#c026d3', category: 'dynamics' },
  powerPhaseStart: { id: 'powerPhaseStart', label: 'Power Phase Start', hex: '#0284c7', category: 'dynamics' },
  powerPhaseEnd: { id: 'powerPhaseEnd', label: 'Power Phase End', hex: '#e11d48', category: 'dynamics' },
  torqueEffectiveness: { id: 'torqueEffectiveness', label: 'Torque Effectiveness', hex: '#65a30d', category: 'dynamics' },
  pedalSmoothness: { id: 'pedalSmoothness', label: 'Pedal Smoothness', hex: '#8b5cf6', category: 'dynamics' },
  riderPosition: { id: 'riderPosition', label: 'Rider Position (Seated)', hex: '#94a3b8', category: 'dynamics' },
  riderStanding: { id: 'riderStanding', label: 'Rider Position (Standing)', hex: '#e85d04', category: 'dynamics' },

  // Training Load, Volume & Multisport
  trainingStress: { id: 'trainingStress', label: 'Training Stress (BikeScore / HRSS / PaceLoad / sRPE)', hex: '#7c3aed', category: 'load' },
  relativeIntensity: { id: 'relativeIntensity', label: 'Relative Intensity (RI)', hex: '#ea580c', category: 'load' },
  fitnessLts: { id: 'fitnessLts', label: 'Fitness (LTS)', hex: '#3b82f6', category: 'load' },
  fatigueSts: { id: 'fatigueSts', label: 'Fatigue (STS)', hex: '#ec4899', category: 'load' },
  formSb: { id: 'formSb', label: 'Form (SB)', hex: '#16a34a', category: 'load' },
  distance: { id: 'distance', label: 'Distance', hex: '#0369a1', category: 'load' },
  duration: { id: 'duration', label: 'Duration / Moving Time', hex: '#8957e5', category: 'load' },
  elevationGain: { id: 'elevationGain', label: 'Elevation Gain', hex: '#d97706', category: 'load' },
  strengthTonnage: { id: 'strengthTonnage', label: 'Strength Tonnage', hex: '#b45309', category: 'load' },
  strengthSets: { id: 'strengthSets', label: 'Strength Sets & Reps', hex: '#0f766e', category: 'load' },
  swimSwolf: { id: 'swimSwolf', label: 'Swim SWOLF', hex: '#db2777', category: 'load' },
  swimLengths: { id: 'swimLengths', label: 'Swim Active Lengths', hex: '#0e7490', category: 'load' },

  // Recovery & Wellness
  hrv: { id: 'hrv', label: 'HRV', hex: '#6366f1', category: 'recovery' },
  pulseOx: { id: 'pulseOx', label: 'PulseOX', hex: '#d946ef', category: 'recovery' },
  respiration: { id: 'respiration', label: 'Respiration', hex: '#10b981', category: 'recovery' },
  restingHeartRate: { id: 'restingHeartRate', label: 'Resting Heart Rate (RHR)', hex: '#dc2626', category: 'recovery' },
  sleepQuality: { id: 'sleepQuality', label: 'Sleep Quality / Duration', hex: '#4f46e5', category: 'recovery' },
  standardReadiness: { id: 'standardReadiness', label: 'Standard Readiness', hex: '#0891b2', category: 'recovery' },
  veloReadiness: { id: 'veloReadiness', label: 'Velo Readiness (VRS)', hex: '#ca8a04', category: 'recovery' },

  // Power Profile & Comparison
  peakPower1m: { id: 'peakPower1m', label: '1M Peak Power', hex: '#b91c1c', category: 'powerProfile' },
  peakPower5m: { id: 'peakPower5m', label: '5M Peak Power', hex: '#f9844a', category: 'powerProfile' },
  peakPower20m: { id: 'peakPower20m', label: '20M Peak Power', hex: '#7e22ce', category: 'powerProfile' },
  criticalPower: { id: 'criticalPower', label: 'Critical Power (CP)', hex: '#0277bd', category: 'powerProfile' },
  powerCurve90d: { id: 'powerCurve90d', label: '90-Day Best Curve', hex: '#6b7280', category: 'powerProfile' },
  comparisonSlot1: { id: 'comparisonSlot1', label: 'Comparison Curve 1', hex: '#059669', category: 'powerProfile' },
  comparisonSlot2: { id: 'comparisonSlot2', label: 'Comparison Curve 2', hex: '#00a896', category: 'powerProfile' },
  comparisonSlot3: { id: 'comparisonSlot3', label: 'Comparison Curve 3', hex: '#b7791f', category: 'powerProfile' },
  comparisonSlot4: { id: 'comparisonSlot4', label: 'Comparison Curve 4', hex: '#9d174d', category: 'powerProfile' },

  // Biomechanics & Climbing
  climbVam: { id: 'climbVam', label: 'Climb VAM', hex: '#c85a17', category: 'biomechanics' },
  quadrantQ1: { id: 'quadrantQ1', label: 'Quadrant Q1 (Sprint / Surge)', hex: '#f43f5e', category: 'biomechanics' },
  quadrantQ2: { id: 'quadrantQ2', label: 'Quadrant Q2 (Climb / Force)', hex: '#5b21b6', category: 'biomechanics' },
  quadrantQ3: { id: 'quadrantQ3', label: 'Quadrant Q3 (Recovery)', hex: '#475569', category: 'biomechanics' },
  quadrantQ4: { id: 'quadrantQ4', label: 'Quadrant Q4 (Tempo Spin)', hex: '#15803d', category: 'biomechanics' },
};

// Guardrail: enforce global color uniqueness across all metrics in development
if (import.meta.env?.DEV) {
  const seen = new Map<string, MetricColorKey>();
  for (const entry of Object.values(METRIC_COLORS)) {
    const normalized = entry.hex.toLowerCase();
    const existing = seen.get(normalized);
    if (existing) {
      throw new Error(
        `[METRIC_COLORS] Duplicate hex ${entry.hex} assigned to "${entry.id}" and "${existing}".`
      );
    }
    seen.set(normalized, entry.id);
  }
}
