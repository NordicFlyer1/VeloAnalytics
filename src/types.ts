export type SportCategory =
  | 'cycling'
  | 'running'
  | 'swimming'
  | 'strength'
  | 'rowing'
  | 'hiking'
  | 'skiing'
  | 'other';

export type ActivitySource = 'fit' | 'garmin' | 'manual';
export type StressSource = 'bikeScore' | 'paceLoad' | 'hrss' | 'srpe';

export interface StrengthSet {
  id: string;
  index: number;
  exerciseCategory: string;
  exerciseName: string;
  setType: 'active' | 'rest' | 'warmup';
  reps?: number;
  weightKg?: number;
  durationSec?: number;
  restSec?: number;
  startTime?: Date | string;
}

export interface StrengthSummary {
  totalSets: number;
  activeSets: number;
  totalReps: number;
  totalVolumeKg: number;
  exercises: string[];
  sets: StrengthSet[];
}

export interface SwimLength {
  id: number;
  startTime?: Date | string;
  duration: number; // seconds
  distance: number; // meters
  strokes?: number;
  strokeType?: string;
  cadence?: number; // strokes per min
  swolf?: number;
  isActive: boolean;
}

export interface SwimSummary {
  poolLengthM?: number;
  activeLengths: number;
  totalLengths: number;
  totalStrokes?: number;
  avgStrokeRate?: number;
  avgSwolf?: number;
  avgPaceSecPer100m?: number;
  primaryStroke?: string;
  lengths: SwimLength[];
}

export interface StrengthTemplateSet {
  exerciseCategory: string;
  exerciseName: string;
  sets: number;
  reps: number;
  weightKg: number;
  restSec?: number;
}

export interface StrengthTemplate {
  id: string;
  name: string;
  items: StrengthTemplateSet[];
}

export interface MultisportThresholds {
  restingHR: number; // BPM
  thresholdRunPaceSecPerKm: number; // sec/km (e.g. 270 = 4:30 /km)
  criticalSwimSpeedSecPer100m: number; // sec/100m (e.g. 110 = 1:50 /100m)
}

export type PmcIncludedSports = Record<SportCategory, boolean>;

export interface CyclingDataPoint {
  timestamp: Date;
  power?: number;
  heartRate?: number;
  cadence?: number;
  speed?: number; // km/h
  pace?: number; // min/km (computed for chart display when speed > 0)
  distance?: number;
  altitude?: number;
  latitude?: number;
  longitude?: number;
  slope?: number;
  temperature?: number;
  leftRightBalance?: number; // % Left (e.g. 48 means 48% Left / 52% Right)
  wPrimeBalance?: number;
  // Cycling Dynamics
  leftPco?: number; // Platform Center Offset in mm (-30 to +30)
  rightPco?: number; // Platform Center Offset in mm (-30 to +30)
  leftPowerPhaseStart?: number; // degrees 0-360
  leftPowerPhaseEnd?: number; // degrees 0-360
  leftPowerPhasePeakStart?: number; // degrees 0-360
  leftPowerPhasePeakEnd?: number; // degrees 0-360
  rightPowerPhaseStart?: number; // degrees 0-360
  rightPowerPhaseEnd?: number; // degrees 0-360
  rightPowerPhasePeakStart?: number; // degrees 0-360
  rightPowerPhasePeakEnd?: number; // degrees 0-360
  leftTorqueEffectiveness?: number; // %
  rightTorqueEffectiveness?: number; // %
  leftPedalSmoothness?: number; // %
  rightPedalSmoothness?: number; // %
  riderPosition?: 'seated' | 'standing'; // Rider position if recorded
  respirationRate?: number; // Breaths per minute
  stamina?: number; // Real-time stamina %
}

export interface Lap {
  id: number;
  startTime: Date;
  duration: number; // seconds
  distance: number; // meters
  avgPower?: number;
  maxPower?: number;
  xPower?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  avgCadence?: number;
  maxCadence?: number;
  avgSpeed?: number;
  maxSpeed?: number;
  totalAscent?: number;
  avgTemperature?: number;
}

export interface ZoneDefinition {
  name: string;
  percentMin: number;
  percentMax: number;
  color: string;
}

export interface Zone {
  name: string;
  min: number;
  max: number;
  color: string;
}

export interface ZoneDistribution {
  name: string;
  seconds: number;
  percentage: number;
  color: string;
}

export interface PowerCurvePoint {
  duration: number; // seconds
  power: number; // watts
  label: string; // e.g., "5s", "1m"
}

export interface CyclingDynamicsSummary {
  hasDynamics: boolean;
  hasPco: boolean;
  hasPowerPhase: boolean;
  avgLeftBalance?: number; // % Left (e.g. 49.2)
  avgRightBalance?: number; // % Right (e.g. 50.8)
  avgLeftPco?: number; // mm
  avgRightPco?: number; // mm
  avgLeftPowerPhase?: { start: number; end: number; peakStart: number; peakEnd: number };
  avgRightPowerPhase?: { start: number; end: number; peakStart: number; peakEnd: number };
  avgLeftTorqueEffectiveness?: number; // %
  avgRightTorqueEffectiveness?: number; // %
  avgLeftPedalSmoothness?: number; // %
  avgRightPedalSmoothness?: number; // %
  seatedSeconds?: number;
  standingSeconds?: number;
  seatedAvgPower?: number;
  standingAvgPower?: number;
}

export interface ActivitySummary {
  name: string;
  startTime: Date;
  duration: number; // seconds
  distance: number; // meters
  sportCategory?: SportCategory;
  subSport?: string;
  source?: ActivitySource;
  stressSource?: StressSource;
  rpe?: number; // 1-10
  calories?: number;
  notes?: string;
  avgPower?: number;
  maxPower?: number;
  xPower?: number;
  relativeIntensity?: number;
  bikeScore?: number; // Unified training load (BikeScore™ for cycling power, PaceLoad / HRSS / sRPE otherwise)
  avgHeartRate?: number;
  maxHeartRate?: number;
  avgCadence?: number;
  maxCadence?: number;
  avgSpeed?: number;
  maxSpeed?: number;
  avgPaceSecPerKm?: number;
  bestPaceSecPerKm?: number;
  paceZones?: ZoneDistribution[];
  paceEF?: number;
  paceDecoupling?: number;
  totalAscent?: number;
  avgTemperature?: number;
  work?: number; // kJ
  laps?: Lap[];
  powerZones?: ZoneDistribution[];
  hrZones?: ZoneDistribution[];
  powerCurve?: PowerCurvePoint[];
  aerobicDecoupling?: number;
  cyclingDynamics?: CyclingDynamicsSummary;
  strengthSummary?: StrengthSummary;
  swimSummary?: SwimSummary;
}

export interface PowerMetrics {
  cp: number;
  wPrime: number;
}

export interface WeatherData {
  temp: number;
  description: string;
  icon: string;
  humidity: number;
  windSpeed: number;
  locationName: string;
}

export interface PMCDataPoint {
  date: string; // YYYY-MM-DD
  bikeScore: number;
  relativeIntensity?: number;
  lts: number;
  sts: number;
  sb: number;
  isPredictive?: boolean;
}

export interface HistoricalActivity {
  id: string;
  date: string;
  startTime?: string;
  name: string;
  sportCategory?: SportCategory;
  subSport?: string;
  source?: ActivitySource;
  stressSource?: StressSource;
  rpe?: number;
  calories?: number;
  bikeScore: number;
  duration: number;
  distance?: number;
  avgPower?: number;
  maxPower?: number;
  xPower?: number;
  relativeIntensity?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  avgCadence?: number;
  maxCadence?: number;
  avgSpeed?: number;
  avgPaceSecPerKm?: number;
  totalAscent?: number;
  work?: number;
  aerobicDecoupling?: number;
  paceEF?: number;
  paceDecoupling?: number;
  powerZoneSeconds?: number[];
  hrZoneSeconds?: number[];
  paceZoneSeconds?: number[];
  totalVolumeKg?: number;
  totalSets?: number;
  totalReps?: number;
  avgSwolf?: number;
  cp?: number;
  powerCurve?: PowerCurvePoint[];
  fullSummary?: ActivitySummary;
  fullData?: CyclingDataPoint[];
  originalFile?: File | Blob;
  originalFileName?: string;
  bikeId?: string; // Reference to equipment used
  garminActivityId?: number;
}

export interface FileStatus {
  id: string;
  name: string;
  progress: number;
  status: 'pending' | 'processing' | 'completed' | 'error';
  error?: string;
  file: File;
  summary?: ActivitySummary;
  data?: CyclingDataPoint[];
  historyId?: string;
}

export type RidingPosition = 'tops' | 'hoods' | 'drops';
export type SurfaceType = 'road' | 'gravel' | 'mtb';

export type AIProvider = 'gemini' | 'openai' | 'anthropic' | 'groq' | 'ollama' | 'lm-studio' | 'omlx' | 'apple-fm';

export interface SystemPromptPreset {
  id: string;
  name: string;
  description?: string;
  prompt: string;
}

export type StrengthTrainingGoal =
  | 'endurance_support'
  | 'force_power'
  | 'hypertrophy'
  | 'maintenance'
  | 'general_health';

export type TrainingPhase =
  | 'base_offseason'
  | 'build'
  | 'peak_race'
  | 'recovery_taper'
  | 'year_round';

export interface MultisportCoachingContext {
  primarySports: SportCategory[];
  strengthGoal: StrengthTrainingGoal;
  trainingPhase: TrainingPhase;
  athleteNotes: string;
}

export interface AISettings {
  provider: AIProvider;
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiModel: string;
  anthropicApiKey: string;
  anthropicModel: string;
  groqApiKey: string;
  groqModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  lmStudioUrl: string;
  lmStudioModel: string;
  omlxUrl: string;
  omlxModel: string;
  omlxApiKey?: string;
  appleFmUrl?: string;
  appleFmModel?: string;
  systemPrompt: string;
  providerPrompts?: Partial<Record<AIProvider, string>>;
  promptPresets?: SystemPromptPreset[];
  activePresetByProvider?: Partial<Record<AIProvider, string>>;
  wellnessContextDays?: number;
  useExperimentalReadiness?: boolean;
  googleMapsApiKey?: string;
  openWeatherMapApiKey?: string;
  autoSpeakResponses?: boolean;
  voiceRate?: number;
  preferredVoiceURI?: string;
  multisportCoaching?: MultisportCoachingContext;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface SleepMetric {
  date: string; // YYYY-MM-DD
  score: number;
  restingHeartRate: number;
  readinessScore: number;
  pulseOx: number;
  respiration: number;
  hrvStatus: number;
  quality: string;
  duration: number; // minutes
  sleepNeed: number; // minutes
  bedtime: string;
  wakeTime: string;
}

export interface HRVMetric {
  date: string; // YYYY-MM-DD (canonical format)
  overnightHRV: number;
  baselineMin: number;
  baselineMax: number;
  sevenDayAvg: number;
}

export interface Equipment {
  id: string;
  name: string;
  bikeWeight: number;
  startingMileage: number; // in meters (stored)
  ridingPosition: RidingPosition;
  surfaceType: SurfaceType;
  isDefault: boolean;
  color?: string; // Visual tag
}
