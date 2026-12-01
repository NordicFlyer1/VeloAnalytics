import {
  CyclingDataPoint,
  MultisportThresholds,
  PmcIncludedSports,
  SportCategory,
  StressSource,
  StrengthSet,
  StrengthSummary,
  StrengthTemplate,
  SwimSummary,
  ZoneDistribution,
} from '../types';

export interface SportMeta {
  id: SportCategory;
  label: string;
  shortLabel: string;
  color: string;
  textClass: string;
  badgeClass: string;
  bgTintClass: string;
}

export const SPORT_CONFIG: Record<SportCategory, SportMeta> = {
  cycling: {
    id: 'cycling',
    label: 'Cycling',
    shortLabel: 'BIKE',
    color: '#f97316',
    textClass: 'text-orange-500',
    badgeClass: 'bg-orange-500/15 text-orange-500 border-orange-500/30',
    bgTintClass: 'bg-orange-500/10 text-orange-500',
  },
  running: {
    id: 'running',
    label: 'Running',
    shortLabel: 'RUN',
    color: '#06b6d4',
    textClass: 'text-cyan-500',
    badgeClass: 'bg-cyan-500/15 text-cyan-500 border-cyan-500/30',
    bgTintClass: 'bg-cyan-500/10 text-cyan-500',
  },
  swimming: {
    id: 'swimming',
    label: 'Swimming',
    shortLabel: 'SWIM',
    color: '#38bdf8',
    textClass: 'text-sky-400',
    badgeClass: 'bg-sky-400/15 text-sky-400 border-sky-400/30',
    bgTintClass: 'bg-sky-400/10 text-sky-400',
  },
  strength: {
    id: 'strength',
    label: 'Strength',
    shortLabel: 'STRENGTH',
    color: '#fbbf24',
    textClass: 'text-amber-400',
    badgeClass: 'bg-amber-400/15 text-amber-400 border-amber-400/30',
    bgTintClass: 'bg-amber-400/10 text-amber-400',
  },
  rowing: {
    id: 'rowing',
    label: 'Rowing',
    shortLabel: 'ROW',
    color: '#10b981',
    textClass: 'text-emerald-500',
    badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
    bgTintClass: 'bg-emerald-500/10 text-emerald-500',
  },
  hiking: {
    id: 'hiking',
    label: 'Hiking',
    shortLabel: 'HIKE',
    color: '#64748b',
    textClass: 'text-slate-400',
    badgeClass: 'bg-slate-400/15 text-slate-400 border-slate-400/30',
    bgTintClass: 'bg-slate-400/10 text-slate-400',
  },
  skiing: {
    id: 'skiing',
    label: 'XC Skiing',
    shortLabel: 'XC SKI',
    color: '#14b8a6',
    textClass: 'text-teal-500',
    badgeClass: 'bg-teal-500/15 text-teal-500 border-teal-500/30',
    bgTintClass: 'bg-teal-500/10 text-teal-500',
  },
  other: {
    id: 'other',
    label: 'Cross-Train',
    shortLabel: 'OTHER',
    color: '#a855f7',
    textClass: 'text-purple-400',
    badgeClass: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    bgTintClass: 'bg-purple-500/10 text-purple-400',
  },
};

export const ALL_SPORTS_ORDER: SportCategory[] = [
  'cycling',
  'strength',
  'running',
  'swimming',
  'skiing',
  'rowing',
  'hiking',
  'other',
];

export const DEFAULT_PMC_INCLUDED_SPORTS: PmcIncludedSports = {
  cycling: true,
  running: true,
  swimming: true,
  strength: true,
  rowing: true,
  hiking: true,
  skiing: true,
  other: true,
};

export const DEFAULT_MULTISPORT_THRESHOLDS: MultisportThresholds = {
  restingHR: 55,
  thresholdRunPaceSecPerKm: 270, // 4:30 MIN/KM
  criticalSwimSpeedSecPer100m: 110, // 1:50 MIN/100M
};

export const DEFAULT_STRENGTH_TEMPLATES: StrengthTemplate[] = [
  {
    id: 'tpl-lower-power',
    name: 'Lower Body Strength',
    items: [
      { exerciseCategory: 'squat', exerciseName: 'Back Squat', sets: 4, reps: 5, weightKg: 100, restSec: 120 },
      { exerciseCategory: 'deadlift', exerciseName: 'Romanian Deadlift', sets: 3, reps: 8, weightKg: 85, restSec: 90 },
      { exerciseCategory: 'lunge', exerciseName: 'Bulgarian Split Squat', sets: 3, reps: 8, weightKg: 24, restSec: 75 },
      { exerciseCategory: 'calf_raise', exerciseName: 'Standing Calf Raise', sets: 3, reps: 15, weightKg: 60, restSec: 60 },
    ],
  },
  {
    id: 'tpl-upper-push-pull',
    name: 'Upper Push / Pull',
    items: [
      { exerciseCategory: 'bench_press', exerciseName: 'Bench Press', sets: 4, reps: 6, weightKg: 75, restSec: 90 },
      { exerciseCategory: 'row', exerciseName: 'Bent-Over Barbell Row', sets: 4, reps: 8, weightKg: 65, restSec: 90 },
      { exerciseCategory: 'shoulder_press', exerciseName: 'Overhead Press', sets: 3, reps: 8, weightKg: 45, restSec: 75 },
      { exerciseCategory: 'pull_up', exerciseName: 'Pull-Ups', sets: 3, reps: 8, weightKg: 0, restSec: 75 },
    ],
  },
  {
    id: 'tpl-core-mobility',
    name: 'Cyclist Core & Stability',
    items: [
      { exerciseCategory: 'plank', exerciseName: 'Weighted Forearm Plank', sets: 3, reps: 60, weightKg: 10, restSec: 45 },
      { exerciseCategory: 'hip_raise', exerciseName: 'Single-Leg Glute Bridge', sets: 3, reps: 12, weightKg: 20, restSec: 45 },
      { exerciseCategory: 'core', exerciseName: 'Pallof Press', sets: 3, reps: 12, weightKg: 15, restSec: 45 },
    ],
  },
];

// Matches FIT profile exercise_category enum
export const FIT_EXERCISE_CATEGORIES: Record<number, string> = {
  0: 'bench_press',
  1: 'calf_raise',
  2: 'cardio',
  3: 'carry',
  4: 'chop',
  5: 'core',
  6: 'crunch',
  7: 'curl',
  8: 'deadlift',
  9: 'flye',
  10: 'hip_raise',
  11: 'hip_stability',
  12: 'hip_swing',
  13: 'hyperextension',
  14: 'lateral_raise',
  15: 'leg_curl',
  16: 'leg_raise',
  17: 'lunge',
  18: 'olympic_lift',
  19: 'plank',
  20: 'plyo',
  21: 'pull_up',
  22: 'push_up',
  23: 'row',
  24: 'shoulder_press',
  25: 'shoulder_stability',
  26: 'shrug',
  27: 'sit_up',
  28: 'squat',
  29: 'total_body',
  30: 'triceps_extension',
  31: 'warm_up',
  32: 'run',
  65534: 'unknown',
};

export function humanizeEnumLabel(raw?: string | number | null): string {
  if (raw === undefined || raw === null) return '';
  const str = String(raw).trim();
  if (!str || str === 'unknown' || str === 'generic' || str === '65534' || str === '65535') return '';
  return str
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatExerciseName(category?: string | number, subtype?: string | number): string {
  const catStr =
    typeof category === 'number'
      ? FIT_EXERCISE_CATEGORIES[category] || `Exercise ${category}`
      : category || 'strength';
  const cleanCat = humanizeEnumLabel(catStr) || 'Strength Exercise';
  if (subtype !== undefined && subtype !== null && subtype !== 65534 && subtype !== 65535 && String(subtype) !== 'unknown') {
    const cleanSub = typeof subtype === 'string' && isNaN(Number(subtype)) ? humanizeEnumLabel(subtype) : '';
    if (cleanSub) return cleanSub;
  }
  return cleanCat;
}

/**
 * Classifies FIT sport + sub_sport (string or numeric FIT enum) into VeloAnalytics SportCategory.
 */
export function classifyFitSport(
  sportRaw?: string | number | null,
  subSportRaw?: string | number | null
): { sportCategory: SportCategory; subSport?: string } {
  const s = sportRaw !== undefined && sportRaw !== null ? String(sportRaw).toLowerCase().trim() : '';
  const sub = subSportRaw !== undefined && subSportRaw !== null ? String(subSportRaw).toLowerCase().trim() : '';

  // Numeric FIT sport fallback (FIT SDK enum)
  const numericSportMap: Record<string, SportCategory> = {
    '1': 'running',
    '2': 'cycling',
    '5': 'swimming',
    '11': 'hiking', // walking
    '12': 'skiing', // cross_country_skiing
    '15': 'rowing',
    '17': 'hiking',
    '21': 'cycling', // e_biking
  };

  if (s && numericSportMap[s]) {
    if (sub.includes('strength') || sub.includes('weight')) {
      return { sportCategory: 'strength', subSport: sub || 'strength_training' };
    }
    return { sportCategory: numericSportMap[s], subSport: sub || undefined };
  }

  // Strength / training
  if (
    sub.includes('strength') ||
    sub.includes('weight') ||
    sub.includes('hiit') ||
    sub.includes('cardio_training') ||
    sub.includes('flexibility') ||
    sub.includes('yoga') ||
    sub.includes('pilates') ||
    s.includes('strength') ||
    s.includes('weight')
  ) {
    if (s.includes('training') || sub.includes('strength') || sub.includes('weight') || s.includes('strength')) {
      return { sportCategory: 'strength', subSport: sub || s || 'strength_training' };
    }
    return { sportCategory: 'other', subSport: sub || s || undefined };
  }

  if (s === 'training') {
    if (sub.includes('indoor_cycling') || sub.includes('spin')) {
      return { sportCategory: 'cycling', subSport: sub };
    }
    if (sub.includes('indoor_rowing')) {
      return { sportCategory: 'rowing', subSport: sub };
    }
    if (sub.includes('treadmill') || sub.includes('run')) {
      return { sportCategory: 'running', subSport: sub };
    }
    return { sportCategory: 'strength', subSport: sub || 'training' };
  }

  if (s.includes('cycl') || s.includes('bik') || s === 'e_biking' || sub.includes('cycl') || sub.includes('gravel') || sub.includes('mountain')) {
    return { sportCategory: 'cycling', subSport: sub || s || undefined };
  }
  if (s.includes('run') || s.includes('track') || sub.includes('treadmill') || sub.includes('trail')) {
    return { sportCategory: 'running', subSport: sub || s || undefined };
  }
  if (s.includes('swim') || sub.includes('lap_swimming') || sub.includes('open_water')) {
    return { sportCategory: 'swimming', subSport: sub || s || undefined };
  }
  if (s.includes('row') || s.includes('paddl') || s.includes('kayak') || s.includes('stand_up_paddleboarding')) {
    return { sportCategory: 'rowing', subSport: sub || s || undefined };
  }
  if (
    s.includes('cross_country_ski') ||
    s.includes('xc_ski') ||
    s.includes('nordic') ||
    s.includes('skate_ski') ||
    s.includes('roller_ski') ||
    sub.includes('skate_skiing') ||
    sub.includes('classic_ski') ||
    sub.includes('xc_ski') ||
    sub.includes('cross_country') ||
    ((s.includes('ski') || sub.includes('ski')) && !s.includes('water') && !s.includes('jet') && !sub.includes('water') && !sub.includes('jet'))
  ) {
    return { sportCategory: 'skiing', subSport: sub || s || 'cross_country_skiing' };
  }
  if (s.includes('hik') || s.includes('walk') || s.includes('mountaineer')) {
    return { sportCategory: 'hiking', subSport: sub || s || undefined };
  }

  if (!s || s === 'generic' || s === '0') {
    return { sportCategory: 'other', subSport: sub || undefined };
  }

  return { sportCategory: 'other', subSport: sub || s };
}

/**
 * Classifies Garmin Connect API activityType.typeKey into VeloAnalytics SportCategory.
 */
export function classifyGarminActivityType(
  typeKey?: string | null,
  activityName?: string | null
): { sportCategory: SportCategory; subSport?: string } {
  const key = (typeKey || '').toLowerCase().trim();
  const name = (activityName || '').toLowerCase();

  if (
    key.includes('cycl') ||
    key.includes('bik') ||
    key === 'virtual_ride' ||
    key === 'cyclocross' ||
    key === 'bmx'
  ) {
    return { sportCategory: 'cycling', subSport: key };
  }
  if (key.includes('run') || key.includes('treadmill') || key === 'jogging') {
    return { sportCategory: 'running', subSport: key };
  }
  if (key.includes('swim') || key === 'open_water_swimming' || key === 'lap_swimming') {
    return { sportCategory: 'swimming', subSport: key };
  }
  if (
    key.includes('strength') ||
    key.includes('weight') ||
    key.includes('gym') ||
    key === 'bouldering' ||
    key === 'hiit' ||
    (key === 'fitness_equipment' && (name.includes('strength') || name.includes('lift') || name.includes('weight')))
  ) {
    return { sportCategory: 'strength', subSport: key || 'strength_training' };
  }
  if (key.includes('row') || key.includes('paddl') || key.includes('kayak') || key === 'indoor_rowing') {
    return { sportCategory: 'rowing', subSport: key };
  }
  if (
    key.includes('cross_country_ski') ||
    key.includes('skate_ski') ||
    key.includes('nordic') ||
    key.includes('roller_ski') ||
    (key.includes('ski') && !key.includes('water') && !key.includes('jet'))
  ) {
    return { sportCategory: 'skiing', subSport: key };
  }
  if (key.includes('hik') || key.includes('walk') || key.includes('mountaineer')) {
    return { sportCategory: 'hiking', subSport: key };
  }
  if (key) {
    return { sportCategory: 'other', subSport: key };
  }
  return inferSportFromFileName(activityName || '');
}

export function inferSportFromFileName(fileName: string): { sportCategory: SportCategory; subSport?: string } {
  const n = fileName.toLowerCase();
  if (n.includes('strength') || n.includes('weight') || n.includes('lift') || n.includes('gym')) {
    return { sportCategory: 'strength', subSport: 'strength_training' };
  }
  if (n.includes('swim') || n.includes('pool')) {
    return { sportCategory: 'swimming', subSport: 'lap_swimming' };
  }
  if (n.includes('run') || n.includes('jog') || n.includes('treadmill') || n.includes('marathon') || n.includes('5k') || n.includes('10k')) {
    return { sportCategory: 'running', subSport: 'running' };
  }
  if (n.includes('row') || n.includes('erg') || n.includes('concept2')) {
    return { sportCategory: 'rowing', subSport: 'indoor_rowing' };
  }
  if (
    n.includes('xc_ski') ||
    n.includes('xc ski') ||
    n.includes('cross_country') ||
    n.includes('cross country') ||
    n.includes('nordic') ||
    n.includes('skate_ski') ||
    n.includes('skate ski') ||
    n.includes('roller_ski') ||
    n.includes('rollerski') ||
    (n.includes('ski') && !n.includes('water') && !n.includes('jet'))
  ) {
    return { sportCategory: 'skiing', subSport: 'cross_country_skiing' };
  }
  if (n.includes('hike') || n.includes('walk') || n.includes('trek')) {
    return { sportCategory: 'hiking', subSport: 'hiking' };
  }
  return { sportCategory: 'cycling' };
}

/**
 * Formats seconds-per-unit pace (e.g. 272 sec/km -> "4:32").
 */
export function formatPace(secPerUnit?: number | null): string {
  if (!secPerUnit || !Number.isFinite(secPerUnit) || secPerUnit <= 0 || secPerUnit > 3600) {
    return '--:--';
  }
  const rounded = Math.round(secPerUnit);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function speedToPaceSecPerKm(speedKmh?: number | null): number | undefined {
  if (!speedKmh || !Number.isFinite(speedKmh) || speedKmh <= 0.5) return undefined;
  const secPerKm = 3600 / speedKmh;
  return secPerKm > 1800 ? undefined : secPerKm;
}

export function speedToPaceMinPerKm(speedKmh?: number | null): number | undefined {
  const sec = speedToPaceSecPerKm(speedKmh);
  return sec !== undefined ? Number((sec / 60).toFixed(2)) : undefined;
}

/**
 * Normalizes legacy persisted stressSource labels ('hrTSS', 'rpeTSS') to open-science identifiers.
 */
export function normalizeStressSource(raw?: string | null): StressSource {
  if (!raw) return 'bikeScore';
  const s = raw.toLowerCase();
  if (s === 'hrss' || s === 'hrtss' || s === 'hr_tss') return 'hrss';
  if (s === 'srpe' || s === 'rpetss' || s === 'rpe_tss') return 'srpe';
  if (s === 'paceload' || s === 'pace_load') return 'paceLoad';
  return 'bikeScore';
}

/**
 * Derives an equivalent Relative Intensity (RI) from any 100-pts/hr-normalized load score:
 * Load = Duration_hours * RI^2 * 100  =>  RI = sqrt(Load / (Duration_hours * 100)).
 */
export function calculateImpliedRI(load?: number | null, durationSec?: number | null): number | undefined {
  if (!load || !durationSec || !Number.isFinite(load) || !Number.isFinite(durationSec) || load <= 0 || durationSec < 30) {
    return undefined;
  }
  const hours = durationSec / 3600;
  const ri = Math.sqrt(load / (hours * 100));
  if (!Number.isFinite(ri) || ri <= 0) return undefined;
  return Math.min(2.0, Math.round(ri * 100) / 100);
}

/**
 * Calculates open-science Pace Load normalized to 100 points per hour at Threshold Pace / CSS:
 * - Running: Minetti (2002) Grade-Adjusted Pace (GAP) with 25s EWMA -> hours * IR^2 * 100
 * - Swimming: Critical Swim Speed (CSS) hydrodynamic cubic scaling -> activeHours * IR^3 * 100
 */
export function calculatePaceLoad(opts: {
  sportCategory: SportCategory;
  points?: CyclingDataPoint[];
  durationSec: number;
  avgSpeedKmh?: number;
  swimSummary?: SwimSummary;
  thresholds?: MultisportThresholds;
}): number | undefined {
  const thresholds = opts.thresholds || DEFAULT_MULTISPORT_THRESHOLDS;

  if (opts.sportCategory === 'swimming') {
    const cssSpeedMS = 100 / Math.max(40, thresholds.criticalSwimSpeedSecPer100m || 110);

    if (opts.swimSummary && opts.swimSummary.lengths && opts.swimSummary.lengths.length > 0) {
      const activeLengths = opts.swimSummary.lengths.filter(l => l.isActive && l.duration > 0 && l.distance > 0);
      const activeDurationSec = activeLengths.reduce((s, l) => s + l.duration, 0);
      const activeDistanceM = activeLengths.reduce((s, l) => s + l.distance, 0);
      if (activeDurationSec >= 30 && activeDistanceM > 0) {
        const swimSpeedMS = activeDistanceM / activeDurationSec;
        const ir = Math.min(2.5, swimSpeedMS / cssSpeedMS);
        const load = (activeDurationSec / 3600) * Math.pow(ir, 3) * 100;
        return Number.isFinite(load) && load > 0 ? Math.round(load * 10) / 10 : undefined;
      }
    }

    const avgSpeedMS = opts.avgSpeedKmh && opts.avgSpeedKmh > 0.2 ? opts.avgSpeedKmh / 3.6 : undefined;
    if (avgSpeedMS && opts.durationSec >= 30) {
      const ir = Math.min(2.5, avgSpeedMS / cssSpeedMS);
      const load = (opts.durationSec / 3600) * Math.pow(ir, 3) * 100;
      return Number.isFinite(load) && load > 0 ? Math.round(load * 10) / 10 : undefined;
    }
    return undefined;
  }

  if (opts.sportCategory === 'running') {
    const thresholdSpeedMS = 1000 / Math.max(120, thresholds.thresholdRunPaceSecPerKm || 270);

    if (opts.points && opts.points.length >= 20) {
      let movingSec = 0;
      let ewma: number | null = null;
      let weightedQuadSum = 0;

      for (let i = 0; i < opts.points.length; i++) {
        const p = opts.points[i];
        const spdKmh = p.speed;
        if (spdKmh === undefined || !Number.isFinite(spdKmh) || spdKmh <= 0.5) continue;

        let dtSec = 1;
        if (i > 0) {
          const t1 = p.timestamp instanceof Date ? p.timestamp.getTime() : new Date(p.timestamp).getTime();
          const t0 = opts.points[i - 1].timestamp instanceof Date
            ? opts.points[i - 1].timestamp.getTime()
            : new Date(opts.points[i - 1].timestamp).getTime();
          const diff = (t1 - t0) / 1000;
          if (Number.isFinite(diff) && diff > 0 && diff <= 30) {
            dtSec = diff;
          }
        }

        const speedMS = spdKmh / 3.6;
        // Minetti (2002) metabolic cost of gradient relative to flat running (3.6 J/kg/m)
        const g = p.slope !== undefined && Number.isFinite(p.slope)
          ? Math.max(-0.3, Math.min(0.3, p.slope / 100))
          : 0;
        const minettiCost =
          155.4 * Math.pow(g, 5) -
          30.4 * Math.pow(g, 4) -
          43.3 * Math.pow(g, 3) +
          46.3 * Math.pow(g, 2) +
          19.5 * g +
          3.6;
        const gapFactor = Math.max(0.55, Math.min(3.2, minettiCost / 3.6));
        const gapSpeedMS = speedMS * gapFactor;

        if (ewma === null) {
          ewma = gapSpeedMS;
        } else {
          const alpha = 1 - Math.exp(-dtSec / 25);
          ewma = gapSpeedMS * alpha + ewma * (1 - alpha);
        }

        weightedQuadSum += Math.pow(ewma, 4) * dtSec;
        movingSec += dtSec;
      }

      if (movingSec >= 60 && weightedQuadSum > 0) {
        const normalizedGapSpeedMS = Math.pow(weightedQuadSum / movingSec, 0.25);
        const ir = Math.min(2.5, normalizedGapSpeedMS / thresholdSpeedMS);
        const load = (movingSec / 3600) * Math.pow(ir, 2) * 100;
        return Number.isFinite(load) && load > 0 ? Math.round(load * 10) / 10 : undefined;
      }
    }

    if (opts.avgSpeedKmh && opts.avgSpeedKmh > 0.5 && opts.durationSec >= 60) {
      const avgSpeedMS = opts.avgSpeedKmh / 3.6;
      const ir = Math.min(2.5, avgSpeedMS / thresholdSpeedMS);
      const load = (opts.durationSec / 3600) * Math.pow(ir, 2) * 100;
      return Number.isFinite(load) && load > 0 ? Math.round(load * 10) / 10 : undefined;
    }
  }

  return undefined;
}

/**
 * Calculates Banister Heart-Rate Reserve TRIMP normalized to 100 HRSS points for 60 min at LTHR (~88% HRR).
 * Supports continuous point telemetry or scalar average HR + duration.
 */
export function calculateHRSS(opts: {
  points?: CyclingDataPoint[];
  durationSec: number;
  avgHR?: number;
  maxHR?: number;
  restingHR?: number;
  gender?: 'male' | 'female';
}): number | undefined {
  const maxHR = opts.maxHR && opts.maxHR > 100 ? opts.maxHR : 190;
  const restingHR = opts.restingHR && opts.restingHR > 30 && opts.restingHR < maxHR - 20 ? opts.restingHR : 55;
  const hrReserve = maxHR - restingHR;
  if (hrReserve <= 0 || opts.durationSec <= 0) return undefined;

  const b = opts.gender === 'female' ? 1.67 : 1.92;
  const lthrFraction = 0.88;
  const lthrTrimpPerHour = 60 * lthrFraction * 0.64 * Math.exp(b * lthrFraction);
  if (lthrTrimpPerHour <= 0) return undefined;

  if (opts.points && opts.points.length >= 10) {
    let totalTrimp = 0;
    let validSamples = 0;
    let integratedSec = 0;

    for (let i = 0; i < opts.points.length; i++) {
      const hr = opts.points[i].heartRate;
      if (!hr || !Number.isFinite(hr) || hr <= restingHR) continue;

      let dtSec = 1;
      if (i > 0) {
        const t1 = opts.points[i].timestamp instanceof Date ? opts.points[i].timestamp.getTime() : new Date(opts.points[i].timestamp).getTime();
        const t0 = opts.points[i - 1].timestamp instanceof Date ? opts.points[i - 1].timestamp.getTime() : new Date(opts.points[i - 1].timestamp).getTime();
        const diff = (t1 - t0) / 1000;
        if (Number.isFinite(diff) && diff > 0 && diff <= 30) {
          dtSec = diff;
        }
      }

      const hrr = Math.max(0, Math.min(1.05, (hr - restingHR) / hrReserve));
      const trimpMin = (dtSec / 60) * hrr * 0.64 * Math.exp(b * hrr);
      totalTrimp += trimpMin;
      integratedSec += dtSec;
      validSamples++;
    }

    if (validSamples >= 5 && integratedSec >= opts.durationSec * 0.25 && totalTrimp > 0) {
      const hrss = (totalTrimp / lthrTrimpPerHour) * 100;
      return Number.isFinite(hrss) ? Math.round(hrss * 10) / 10 : undefined;
    }
  }

  // Fallback to scalar avgHR + durationSec
  if (opts.avgHR && opts.avgHR > restingHR) {
    const hrr = Math.max(0.05, Math.min(1.05, (opts.avgHR - restingHR) / hrReserve));
    const durationMin = opts.durationSec / 60;
    const totalTrimp = durationMin * hrr * 0.64 * Math.exp(b * hrr);
    const hrss = (totalTrimp / lthrTrimpPerHour) * 100;
    return Number.isFinite(hrss) ? Math.round(hrss * 10) / 10 : undefined;
  }

  return undefined;
}

/**
 * Foster Session-RPE Load scaled to the 100-point/hr threshold baseline:
 * Load = Duration_hours * (RPE / 10)^2 * 100 (RPE 10 for 1h = 100; RPE 7 for 1h = 49).
 */
export function calculateSRPE(durationSec: number, rpe: number = 6): number {
  if (!durationSec || durationSec <= 0) return 0;
  const clampedRpe = Math.max(1, Math.min(10, rpe));
  const hours = durationSec / 3600;
  const ir = clampedRpe / 10;
  return Math.round(hours * ir * ir * 100 * 10) / 10;
}

/**
 * Computes 5-zone Pace Distribution using Threshold Pace (Running) or Critical Swim Speed (Swimming).
 */
export function calculatePaceZones(
  points: CyclingDataPoint[],
  sportCategory: SportCategory,
  thresholds: MultisportThresholds = DEFAULT_MULTISPORT_THRESHOLDS
): ZoneDistribution[] | undefined {
  const validSpeeds = points.map((p) => p.speed || 0).filter((s) => s > 0.5);
  if (validSpeeds.length < 10) return undefined;

  // Threshold speed in km/h
  const thresholdSpeedKmh =
    sportCategory === 'swimming'
      ? (100 / Math.max(40, thresholds.criticalSwimSpeedSecPer100m)) * 3.6
      : 3600 / Math.max(120, thresholds.thresholdRunPaceSecPerKm);

  const zones = [
    { name: 'Z1 Recovery Pace', minRatio: 0, maxRatio: 0.78, color: '#94a3b8' },
    { name: 'Z2 Easy / Aerobic', minRatio: 0.78, maxRatio: 0.88, color: '#22c55e' },
    { name: 'Z3 Tempo / Marathon', minRatio: 0.88, maxRatio: 0.96, color: '#eab308' },
    { name: 'Z4 Threshold', minRatio: 0.96, maxRatio: 1.04, color: '#f97316' },
    { name: 'Z5 Interval / VO2', minRatio: 1.04, maxRatio: 99, color: '#ef4444' },
  ];

  const counts = new Array(zones.length).fill(0);
  for (const s of validSpeeds) {
    const ratio = s / thresholdSpeedKmh;
    const idx = zones.findIndex((z) => ratio >= z.minRatio && ratio < z.maxRatio);
    if (idx >= 0) counts[idx]++;
  }

  const total = validSpeeds.length;
  return zones.map((z, i) => ({
    name: z.name,
    seconds: counts[i],
    percentage: total > 0 ? (counts[i] / total) * 100 : 0,
    color: z.color,
  }));
}

/**
 * Pace-based Aerobic Decoupling (Pa:HR) for Run / Hike / Row.
 */
export function calculatePaceDecoupling(points: CyclingDataPoint[]): number | undefined {
  const valid = points.filter(
    (p) => p.speed !== undefined && p.speed > 1.5 && p.heartRate !== undefined && p.heartRate > 40
  );
  if (valid.length < 300) return undefined; // minimum ~5 min

  const mid = Math.floor(valid.length / 2);
  const first = valid.slice(0, mid);
  const second = valid.slice(mid);

  const avgSpd1 = first.reduce((s, p) => s + (p.speed || 0), 0) / first.length;
  const avgHr1 = first.reduce((s, p) => s + (p.heartRate || 0), 0) / first.length;
  const ratio1 = avgSpd1 / avgHr1;

  const avgSpd2 = second.reduce((s, p) => s + (p.speed || 0), 0) / second.length;
  const avgHr2 = second.reduce((s, p) => s + (p.heartRate || 0), 0) / second.length;
  const ratio2 = avgSpd2 / avgHr2;

  if (ratio1 <= 0) return 0;
  return ((ratio1 - ratio2) / ratio1) * 100;
}

/**
 * Recomputes StrengthSummary aggregates cleanly whenever sets are added/edited/removed.
 */
export function computeStrengthSummary(sets: StrengthSet[]): StrengthSummary {
  const active = sets.filter((s) => s.setType !== 'rest');
  const totalReps = active.reduce((sum, s) => sum + (s.reps || 0), 0);
  const totalVolumeKg = active.reduce((sum, s) => sum + (s.reps || 0) * (s.weightKg || 0), 0);
  const exercises = Array.from(new Set(active.map((s) => s.exerciseName).filter(Boolean)));

  return {
    totalSets: sets.length,
    activeSets: active.length,
    totalReps,
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    exercises,
    sets,
  };
}
