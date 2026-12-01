import { 
  computePointSlopeSeries, 
  calculateXPower, 
  calculateRI, 
  calculateBikeScore, 
  calculateLapSummary, 
  calculateZones, 
  getZonesFromDefinitions, 
  calculateAerobicDecoupling,
  DEFAULT_FALLBACK_CP,
  DEFAULT_FALLBACK_WPRIME,
  calculateVirtualPower,
  CDA_VALUES,
  CRR_VALUES
} from './metrics';
import {
  CyclingDataPoint,
  ActivitySummary,
  ActivitySource,
  Lap,
  ZoneDefinition,
  RidingPosition,
  SurfaceType,
  SportCategory,
  StressSource,
} from '../types';
import { circularMean, normalizeAngle } from '../lib/csvParser';
import type { FitSportMeta } from '../lib/fitParserUtils';
import {
  DEFAULT_MULTISPORT_THRESHOLDS,
  calculateHRSS,
  calculateImpliedRI,
  calculatePaceDecoupling,
  calculatePaceLoad,
  calculatePaceZones,
  calculateSRPE,
  inferSportFromFileName,
  speedToPaceMinPerKm,
  speedToPaceSecPerKm,
} from './sportUtils';

export interface ProcessingContext {
  cp: number;
  maxHR: number;
  restingHR?: number;
  thresholdRunPaceSecPerKm?: number;
  criticalSwimSpeedSecPer100m?: number;
  manualCP: number | null;
  manualWPrime: number | null;
  cpMode: 'manual' | 'estimated';
  userWeight: number | null;
  weightUnit: 'kg' | 'lbs';
  bikeWeight: number;
  enableVirtualPower: boolean;
  ridingPosition: RidingPosition;
  surfaceType: SurfaceType;
  powerZoneDefinitions: ZoneDefinition[];
  hrZoneDefinitions: ZoneDefinition[];
  sportCategory?: SportCategory;
  subSport?: string;
  source?: ActivitySource;
  sportMeta?: FitSportMeta;
  calories?: number;
  garminAvgHR?: number;
  garminMaxHR?: number;
  rpe?: number;
  notes?: string;
  workerCalculatePowerCurve: (points: CyclingDataPoint[]) => Promise<any>;
  workerEstimateCPWPrime: (points: CyclingDataPoint[]) => Promise<any>;
  workerCalculateWPrimeBalance: (points: CyclingDataPoint[], cp: number, wPrime: number) => Promise<number[]>;
}

/**
 * Binary search lower bound: finds first index where point.timestamp >= targetTimeMs
 */
function findLowerBound(pts: CyclingDataPoint[], targetTimeMs: number): number {
  let low = 0;
  let high = pts.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    const ptTime = pts[mid].timestamp instanceof Date && !isNaN(pts[mid].timestamp.getTime())
      ? pts[mid].timestamp.getTime()
      : new Date(pts[mid].timestamp).getTime() || 0;
    if (ptTime < targetTimeMs) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

/**
 * Binary search upper bound: finds first index where point.timestamp > targetTimeMs
 */
function findUpperBound(pts: CyclingDataPoint[], targetTimeMs: number): number {
  let low = 0;
  let high = pts.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    const ptTime = pts[mid].timestamp instanceof Date && !isNaN(pts[mid].timestamp.getTime())
      ? pts[mid].timestamp.getTime()
      : new Date(pts[mid].timestamp).getTime() || 0;
    if (ptTime <= targetTimeMs) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

export async function processActivityData(
  points: CyclingDataPoint[], 
  fileName: string, 
  ctx: ProcessingContext,
  lapData?: any[]
): Promise<{ summary: ActivitySummary; cpWPrimeResult: any }> {
  if (points.length === 0) throw new Error("No data points");

  // Defensively hydrate and validate all timestamps
  for (let i = 0; i < points.length; i++) {
    if (!(points[i].timestamp instanceof Date) || isNaN(points[i].timestamp.getTime())) {
      points[i].timestamp = new Date(points[i].timestamp);
    }
  }

  // Resolve Sport Category cleanly from FIT metadata, Garmin API override, or filename
  const fileInferred = inferSportFromFileName(fileName);
  let resolvedSport: SportCategory =
    ctx.sportCategory ||
    ctx.sportMeta?.sportCategory ||
    (fileInferred.sportCategory !== 'cycling' ? fileInferred.sportCategory : 'cycling');
  if (resolvedSport === 'other' && ctx.sportMeta?.strengthSummary && ctx.sportMeta.strengthSummary.activeSets > 0) {
    resolvedSport = 'strength';
  }
  const resolvedSubSport = ctx.subSport || ctx.sportMeta?.subSport || fileInferred.subSport;

  // Cross-fill missing distance or speed streams when only one is present (common in weird FIT/CSV exports)
  const hasNativeDistance = points.some(p => typeof p.distance === 'number' && Number.isFinite(p.distance) && p.distance > 0);
  const hasNativeSpeed = points.some(p => typeof p.speed === 'number' && Number.isFinite(p.speed) && p.speed > 0);

  if (!hasNativeDistance && hasNativeSpeed) {
    let cumDist = 0;
    for (let i = 0; i < points.length; i++) {
      if (i > 0) {
        const dt = (points[i].timestamp.getTime() - points[i - 1].timestamp.getTime()) / 1000;
        if (dt > 0 && dt <= 30) {
          cumDist += ((points[i].speed || 0) / 3.6) * dt;
        }
      }
      points[i].distance = Math.round(cumDist * 10) / 10;
    }
  } else if (!hasNativeSpeed && hasNativeDistance) {
    for (let i = 1; i < points.length; i++) {
      const dPrev = points[i - 1].distance;
      const dCurr = points[i].distance;
      const dt = (points[i].timestamp.getTime() - points[i - 1].timestamp.getTime()) / 1000;
      if (typeof dPrev === 'number' && typeof dCurr === 'number' && dt >= 0.5 && dt <= 30) {
        const dDist = dCurr - dPrev;
        if (dDist >= 0) {
          const derivedKmh = (dDist / dt) * 3.6;
          if (derivedKmh <= 130) {
            points[i].speed = Math.round(derivedKmh * 10) / 10;
          }
        }
      }
    }
  }

  // Preserve parsed FIT grade / CSV slope if meaningful; otherwise derive centered-window slope from altitude + distance
  const hasParsedSlope = points.some(p => typeof p.slope === 'number' && Number.isFinite(p.slope) && p.slope !== 0);
  const hasAltitude = points.some(p => typeof p.altitude === 'number' && Number.isFinite(p.altitude));
  const derivedSlopes = hasAltitude ? computePointSlopeSeries(points) : null;

  for (let i = 0; i < points.length; i++) {
    if (!hasParsedSlope || points[i].slope === undefined || !Number.isFinite(points[i].slope)) {
      if (derivedSlopes) {
        points[i].slope = derivedSlopes[i];
      }
    }
    if (points[i].speed !== undefined && points[i].speed! > 0.5) {
      points[i].pace = speedToPaceMinPerKm(points[i].speed);
    }
  }

  const hasNativePower = points.some(p => (p.power || 0) > 0);
  const isCycling = resolvedSport === 'cycling';

  // Inject Virtual Power ONLY for cycling activities when enabled and power data is missing
  if (ctx.enableVirtualPower && isCycling && !hasNativePower) {
    // WEIGHT CONVERSION: Physics formula requires KG
    let riderWeight = ctx.userWeight || 75; 
    if (ctx.weightUnit === 'lbs') {
      riderWeight = riderWeight / 2.20462;
    }
    const totalWeight = riderWeight + ctx.bikeWeight;
    const cda = CDA_VALUES[ctx.ridingPosition];
    const crr = CRR_VALUES[ctx.surfaceType];

    const windowSize = 5;
    for (let i = 0; i < points.length; i++) {
      let sumSlope = 0;
      let count = 0;
      for (let j = Math.max(0, i - windowSize); j <= i; j++) {
        sumSlope += points[j].slope || 0;
        count++;
      }
      const smoothedSlope = sumSlope / count;
      const gradeFraction = Math.max(-0.25, Math.min(0.25, smoothedSlope / 100));
      const speedKMH = points[i].speed || 0;
      const speedMS = speedKMH / 3.6;
      points[i].power = calculateVirtualPower(speedMS, gradeFraction, totalWeight, cda, crr);
    }
    
    if (points.length > 0 && points[0].power === undefined) {
      points[0].power = 0;
    }
  }

  const hasAnyPower = isCycling || hasNativePower || (ctx.enableVirtualPower && isCycling);
  const powers = points.map(p => p.power || 0);
  const cadences = points.map(p => p.cadence || 0).filter(c => c > 0);
  const speeds = points.map(p => p.speed || 0);
  const validSpeeds = speeds.filter(s => s > 0.5);
  const heartRates = points.map(p => p.heartRate || 0).filter(h => h > 0);
  const temperatures = points.map(p => p.temperature || 0).filter(t => t !== 0);
  
  const rawAvgPower = hasAnyPower
    ? powers.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) / powers.length
    : undefined;
  const rawMaxPower = hasAnyPower
    ? Math.max(0, ...powers.filter(p => Number.isFinite(p)))
    : undefined;
  const avgPower = rawAvgPower !== undefined && (isCycling || rawAvgPower > 0) ? rawAvgPower : undefined;
  const maxPower = rawMaxPower !== undefined && (isCycling || rawMaxPower > 0) ? rawMaxPower : undefined;
  const xPower = hasAnyPower && points.some(p => (p.power || 0) > 0) ? calculateXPower(points) : undefined;
  
  const startTime = points[0].timestamp.getTime();
  const endTime = points[points.length - 1].timestamp.getTime();
  const durationCount = (endTime - startTime) / 1000;
  const pointDuration = Number.isFinite(durationCount) ? durationCount : 0;
  const safeDuration = pointDuration > 0 ? pointDuration : (ctx.sportMeta?.sessionDuration || 0);
  const distance = points[points.length - 1].distance || ctx.sportMeta?.sessionDistance || 0;
  
  const safeCP = (ctx.cp && ctx.cp > 0) ? ctx.cp : 250;
  const resolvedAvgHR =
    heartRates.length > 0
      ? heartRates.reduce((a, b) => a + b, 0) / heartRates.length
      : ctx.sportMeta?.sessionAvgHR || ctx.garminAvgHR;
  const resolvedMaxHR =
    heartRates.length > 0
      ? Math.max(...heartRates)
      : ctx.sportMeta?.sessionMaxHR || ctx.garminMaxHR;

  const thresholds = {
    restingHR: ctx.restingHR ?? DEFAULT_MULTISPORT_THRESHOLDS.restingHR,
    thresholdRunPaceSecPerKm: ctx.thresholdRunPaceSecPerKm ?? DEFAULT_MULTISPORT_THRESHOLDS.thresholdRunPaceSecPerKm,
    criticalSwimSpeedSecPer100m: ctx.criticalSwimSpeedSecPer100m ?? DEFAULT_MULTISPORT_THRESHOLDS.criticalSwimSpeedSecPer100m,
  };

  const avgSpeedVal =
    validSpeeds.length > 0
      ? validSpeeds.reduce((a, b) => a + b, 0) / validSpeeds.length
      : (distance > 0 && safeDuration > 0 ? (distance / safeDuration) * 3.6 : ctx.sportMeta?.sessionAvgSpeed);
  const maxSpeedVal =
    validSpeeds.length > 0
      ? Math.max(...validSpeeds)
      : avgSpeedVal;

  let relativeIntensity = xPower !== undefined ? calculateRI(xPower, safeCP) : undefined;
  let bikeScore: number | undefined =
    xPower !== undefined && relativeIntensity !== undefined
      ? calculateBikeScore(safeDuration, xPower, relativeIntensity, safeCP)
      : undefined;
  let stressSource: StressSource = 'bikeScore';

  // Open-science 4-tier waterfall:
  // 1. Power (BikeScore™) -> 2. Pace Load (Run GAP / Swim CSS³) -> 3. Banister HRSS -> 4. Foster sRPE
  if (bikeScore === undefined && (resolvedSport === 'running' || resolvedSport === 'swimming')) {
    const paceLoad = calculatePaceLoad({
      sportCategory: resolvedSport,
      points,
      durationSec: safeDuration,
      avgSpeedKmh: avgSpeedVal,
      swimSummary: ctx.sportMeta?.swimSummary,
      thresholds,
    });
    if (paceLoad !== undefined && paceLoad > 0) {
      bikeScore = paceLoad;
      stressSource = 'paceLoad';
    }
  }

  if (bikeScore === undefined) {
    const hrss = calculateHRSS({
      points: heartRates.length >= 10 ? points : undefined,
      durationSec: safeDuration,
      avgHR: resolvedAvgHR,
      maxHR: ctx.maxHR,
      restingHR: thresholds.restingHR,
    });
    if (hrss !== undefined && hrss > 0) {
      bikeScore = hrss;
      stressSource = 'hrss';
    } else {
      bikeScore = calculateSRPE(safeDuration, ctx.rpe ?? (resolvedSport === 'strength' ? 6 : 5));
      stressSource = 'srpe';
    }
  }

  if (relativeIntensity === undefined && bikeScore !== undefined && bikeScore > 0) {
    relativeIntensity = calculateImpliedRI(bikeScore, safeDuration);
  }

  const work = avgPower !== undefined ? (avgPower * safeDuration) / 1000 : undefined;

  // Total ascent calculation
  let totalAscent = 0;
  for (let i = 1; i < points.length; i++) {
    if (points[i].altitude !== undefined && points[i - 1].altitude !== undefined) {
      const diff = points[i].altitude! - points[i - 1].altitude!;
      if (diff > 0) totalAscent += diff;
    }
  }
  if (totalAscent === 0 && ctx.sportMeta?.sessionTotalAscent) {
    totalAscent = ctx.sportMeta.sessionTotalAscent;
  }

  // Process Laps with binary search slicing (O(laps * log N) instead of O(laps * N))
  let laps: Lap[] = [];
  if (lapData && lapData.length > 0) {
    const isChronological = points.length > 1 && points[0].timestamp.getTime() <= points[points.length - 1].timestamp.getTime();

    laps = lapData.map((l, idx) => {
      const lapStartTime = l.start_time instanceof Date ? l.start_time : new Date(l.start_time);
      const lapEndTime = new Date(lapStartTime.getTime() + (l.total_elapsed_time || 0) * 1000);
      const lapStartTimeMs = lapStartTime.getTime();
      const lapEndTimeMs = lapEndTime.getTime();

      let lapPoints: CyclingDataPoint[] = [];
      if (isChronological && !isNaN(lapStartTimeMs) && !isNaN(lapEndTimeMs)) {
        const startIdx = findLowerBound(points, lapStartTimeMs);
        const endIdx = findUpperBound(points, lapEndTimeMs);
        if (startIdx < endIdx) {
          lapPoints = points.slice(startIdx, endIdx);
        }
      } else {
        lapPoints = points.filter(p => 
          p.timestamp >= lapStartTime && 
          p.timestamp <= lapEndTime
        );
      }

      if (lapPoints.length > 1) {
        return calculateLapSummary(lapPoints, idx + 1);
      }
      return {
        id: idx + 1,
        startTime: new Date(l.start_time),
        duration: l.total_elapsed_time || 0,
        distance: l.total_distance || 0,
        avgPower: l.avg_power,
        maxPower: l.max_power,
        avgHeartRate: l.avg_heart_rate,
        avgCadence: l.avg_cadence,
        avgSpeed: l.avg_speed,
        totalAscent: l.total_ascent
      };
    });
  } else {
    laps = [calculateLapSummary(points, 1)];
  }

  // Zone Calculations
  const runPowerWorkers = isCycling || hasNativePower;
  const pZones = runPowerWorkers && points.some(p => (p.power || 0) > 0)
    ? calculateZones(powers, getZonesFromDefinitions(ctx.powerZoneDefinitions, ctx.cp))
    : undefined;
  const hZones = heartRates.length > 0
    ? calculateZones(heartRates, getZonesFromDefinitions(ctx.hrZoneDefinitions, ctx.maxHR))
    : undefined;

  // Pace zones & metrics for Running, Hiking, Swimming, Rowing, XC Skiing
  const isPaceSport =
    resolvedSport === 'running' ||
    resolvedSport === 'hiking' ||
    resolvedSport === 'swimming' ||
    resolvedSport === 'rowing' ||
    resolvedSport === 'skiing';
  const hasFixedPaceZones =
    resolvedSport === 'running' ||
    resolvedSport === 'swimming';
  const paceZones = hasFixedPaceZones ? calculatePaceZones(points, resolvedSport, thresholds) : undefined;

  const avgPaceSecPerKm = isPaceSport ? speedToPaceSecPerKm(avgSpeedVal) : undefined;
  const bestPaceSecPerKm = isPaceSport && maxSpeedVal ? speedToPaceSecPerKm(maxSpeedVal) : undefined;
  const paceDecoupling = isPaceSport ? calculatePaceDecoupling(points) : undefined;
  const paceEF =
    isPaceSport && avgSpeedVal && resolvedAvgHR && resolvedAvgHR > 40
      ? Math.round(((avgSpeedVal * 1000 / 60) / resolvedAvgHR) * 100) / 100 // m/min per bpm
      : undefined;

  // Heavy power workers ONLY run for cycling or activities with real power data
  let powerCurve: any = undefined;
  let cpWPrimeResult: any = null;

  if (runPowerWorkers && points.some(p => (p.power || 0) > 0)) {
    powerCurve = await ctx.workerCalculatePowerCurve(points);
    cpWPrimeResult = await ctx.workerEstimateCPWPrime(points);

    let effectiveCP: number;
    let effectiveWPrime: number;

    if (ctx.cpMode === 'manual') {
      effectiveCP = (ctx.manualCP && ctx.manualCP > 0) ? ctx.manualCP : (cpWPrimeResult?.cp || DEFAULT_FALLBACK_CP);
      effectiveWPrime = (ctx.manualWPrime && ctx.manualWPrime > 0) ? ctx.manualWPrime : (cpWPrimeResult?.wPrime || DEFAULT_FALLBACK_WPRIME);
    } else {
      effectiveCP = cpWPrimeResult?.cp || DEFAULT_FALLBACK_CP;
      effectiveWPrime = cpWPrimeResult?.wPrime || DEFAULT_FALLBACK_WPRIME;
    }

    if (effectiveCP > 0 && effectiveWPrime > 0) {
      const wBal = await ctx.workerCalculateWPrimeBalance(points, effectiveCP, effectiveWPrime);
      points.forEach((p, i) => {
        p.wPrimeBalance = wBal[i];
      });
    }
  }

  // Calculate Cycling Dynamics aggregates ONLY for cycling
  let cyclingDynamics = undefined;
  if (isCycling) {
    let hasPedaling = false;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if ((p.cadence !== undefined && p.cadence > 0) || (p.power !== undefined && p.power > 0)) {
        hasPedaling = true;
        break;
      }
    }

    let sumLeftBalance = 0;
    let countBalance = 0;
    let sumLeftPco = 0;
    let countLeftPco = 0;
    let sumRightPco = 0;
    let countRightPco = 0;
    let sumLeftTE = 0;
    let countLeftTE = 0;
    let sumRightTE = 0;
    let countRightTE = 0;
    let sumLeftPS = 0;
    let countLeftPS = 0;
    let sumRightPS = 0;
    let countRightPS = 0;

    type AnglePairAcc = { sinStart: number; cosStart: number; sinEnd: number; cosEnd: number; count: number };
    const leftPPAcc: AnglePairAcc = { sinStart: 0, cosStart: 0, sinEnd: 0, cosEnd: 0, count: 0 };
    const leftPPPAcc: AnglePairAcc = { sinStart: 0, cosStart: 0, sinEnd: 0, cosEnd: 0, count: 0 };
    const rightPPAcc: AnglePairAcc = { sinStart: 0, cosStart: 0, sinEnd: 0, cosEnd: 0, count: 0 };
    const rightPPPAcc: AnglePairAcc = { sinStart: 0, cosStart: 0, sinEnd: 0, cosEnd: 0, count: 0 };

    const accumulateAnglePair = (s: number | undefined, e: number | undefined, acc: AnglePairAcc) => {
      if (typeof s === 'number' && Number.isFinite(s) && typeof e === 'number' && Number.isFinite(e)) {
        const radS = (s * Math.PI) / 180.0;
        const radE = (e * Math.PI) / 180.0;
        acc.sinStart += Math.sin(radS);
        acc.cosStart += Math.cos(radS);
        acc.sinEnd += Math.sin(radE);
        acc.cosEnd += Math.cos(radE);
        acc.count++;
      }
    };

    let seatedCount = 0;
    let standingCount = 0;
    let seatedPowerSum = 0;
    let standingPowerSum = 0;
    let hasPosition = false;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];

      if (p.riderPosition !== undefined) {
        hasPosition = true;
        if (p.riderPosition === 'seated') {
          seatedCount++;
          seatedPowerSum += (p.power || 0);
        } else if (p.riderPosition === 'standing') {
          standingCount++;
          standingPowerSum += (p.power || 0);
        }
      }

      const isActive = !hasPedaling || (p.cadence !== undefined && p.cadence > 0) || (p.power !== undefined && p.power > 0);
      if (!isActive) continue;

      if (typeof p.leftRightBalance === 'number' && Number.isFinite(p.leftRightBalance) && p.leftRightBalance >= 0 && p.leftRightBalance <= 100) {
        sumLeftBalance += p.leftRightBalance;
        countBalance++;
      }

      if (typeof p.leftPco === 'number' && Number.isFinite(p.leftPco)) {
        sumLeftPco += p.leftPco;
        countLeftPco++;
      }
      if (typeof p.rightPco === 'number' && Number.isFinite(p.rightPco)) {
        sumRightPco += p.rightPco;
        countRightPco++;
      }

      accumulateAnglePair(p.leftPowerPhaseStart, p.leftPowerPhaseEnd, leftPPAcc);
      accumulateAnglePair(p.leftPowerPhasePeakStart, p.leftPowerPhasePeakEnd, leftPPPAcc);
      accumulateAnglePair(p.rightPowerPhaseStart, p.rightPowerPhaseEnd, rightPPAcc);
      accumulateAnglePair(p.rightPowerPhasePeakStart, p.rightPowerPhasePeakEnd, rightPPPAcc);

      if (typeof p.leftTorqueEffectiveness === 'number' && Number.isFinite(p.leftTorqueEffectiveness)) {
        sumLeftTE += p.leftTorqueEffectiveness;
        countLeftTE++;
      }
      if (typeof p.rightTorqueEffectiveness === 'number' && Number.isFinite(p.rightTorqueEffectiveness)) {
        sumRightTE += p.rightTorqueEffectiveness;
        countRightTE++;
      }

      if (typeof p.leftPedalSmoothness === 'number' && Number.isFinite(p.leftPedalSmoothness)) {
        sumLeftPS += p.leftPedalSmoothness;
        countLeftPS++;
      }
      if (typeof p.rightPedalSmoothness === 'number' && Number.isFinite(p.rightPedalSmoothness)) {
        sumRightPS += p.rightPedalSmoothness;
        countRightPS++;
      }
    }

    const hasPco = countLeftPco > 0 || countRightPco > 0;
    const hasPowerPhase = leftPPAcc.count > 0 || rightPPAcc.count > 0;
    const hasDynamics = countBalance > 0 || hasPco || hasPowerPhase || countLeftTE > 0 || countRightTE > 0 || hasPosition;

    if (hasDynamics) {
      const avgLeftBal = countBalance > 0 ? sumLeftBalance / countBalance : undefined;
      const avgRightBal = avgLeftBal !== undefined ? 100 - avgLeftBal : undefined;

      const avgLeftPco = countLeftPco > 0 ? sumLeftPco / countLeftPco : undefined;
      const avgRightPco = countRightPco > 0 ? sumRightPco / countRightPco : undefined;

      const finalizePair = (acc: AnglePairAcc) => {
        if (acc.count === 0) return { start: 0, end: 0 };
        const avgS = (acc.sinStart === 0 && acc.cosStart === 0) ? 0 : Math.round(normalizeAngle((Math.atan2(acc.sinStart, acc.cosStart) * 180.0) / Math.PI) * 10) / 10;
        const avgE = (acc.sinEnd === 0 && acc.cosEnd === 0) ? 0 : Math.round(normalizeAngle((Math.atan2(acc.sinEnd, acc.cosEnd) * 180.0) / Math.PI) * 10) / 10;
        return { start: Math.round(avgS * 10) / 10, end: Math.round(avgE * 10) / 10 };
      };

      const leftPP = finalizePair(leftPPAcc);
      const leftPPP = finalizePair(leftPPPAcc);
      const rightPP = finalizePair(rightPPAcc);
      const rightPPP = finalizePair(rightPPPAcc);

      cyclingDynamics = {
        hasDynamics: true,
        hasPco,
        hasPowerPhase,
        avgLeftBalance: avgLeftBal !== undefined ? Math.round(avgLeftBal * 10) / 10 : undefined,
        avgRightBalance: avgRightBal !== undefined ? Math.round(avgRightBal * 10) / 10 : undefined,
        avgLeftPco: avgLeftPco !== undefined ? Math.round(avgLeftPco * 10) / 10 : undefined,
        avgRightPco: avgRightPco !== undefined ? Math.round(avgRightPco * 10) / 10 : undefined,
        avgLeftPowerPhase: hasPowerPhase ? { start: leftPP.start, end: leftPP.end, peakStart: leftPPP.start, peakEnd: leftPPP.end } : undefined,
        avgRightPowerPhase: hasPowerPhase ? { start: rightPP.start, end: rightPP.end, peakStart: rightPPP.start, peakEnd: rightPPP.end } : undefined,
        avgLeftTorqueEffectiveness: countLeftTE > 0 ? Math.round(sumLeftTE / countLeftTE) : undefined,
        avgRightTorqueEffectiveness: countRightTE > 0 ? Math.round(sumRightTE / countRightTE) : undefined,
        avgLeftPedalSmoothness: countLeftPS > 0 ? Math.round(sumLeftPS / countLeftPS) : undefined,
        avgRightPedalSmoothness: countRightPS > 0 ? Math.round(sumRightPS / countRightPS) : undefined,
        seatedSeconds: seatedCount > 0 ? seatedCount : undefined,
        standingSeconds: standingCount > 0 ? standingCount : undefined,
        seatedAvgPower: seatedCount > 0 ? Math.round(seatedPowerSum / seatedCount) : undefined,
        standingAvgPower: standingCount > 0 ? Math.round(standingPowerSum / standingCount) : undefined,
      };
    }
  }

  const summary: ActivitySummary = {
    name: fileName.replace(/\.[^/.]+$/, ""),
    startTime: points[0].timestamp,
    duration: safeDuration,
    distance,
    sportCategory: resolvedSport,
    subSport: resolvedSubSport,
    source: ctx.source || 'fit',
    stressSource,
    rpe: ctx.rpe,
    calories: ctx.calories ?? ctx.sportMeta?.sessionCalories,
    notes: ctx.notes,
    avgPower,
    maxPower,
    xPower,
    relativeIntensity,
    bikeScore,
    avgHeartRate: resolvedAvgHR,
    maxHeartRate: resolvedMaxHR,
    avgCadence: cadences.length > 0 ? cadences.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) / cadences.length : ctx.sportMeta?.sessionAvgCadence,
    maxCadence: cadences.length > 0 ? Math.max(...cadences.filter(c => Number.isFinite(c))) : undefined,
    avgSpeed: isPaceSport
      ? avgSpeedVal
      : (speeds.length > 0 ? speeds.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) / speeds.length : ctx.sportMeta?.sessionAvgSpeed),
    maxSpeed: speeds.length > 0 ? Math.max(...speeds.filter(s => Number.isFinite(s))) : undefined,
    avgPaceSecPerKm,
    bestPaceSecPerKm,
    paceZones,
    paceEF,
    paceDecoupling,
    totalAscent,
    avgTemperature: temperatures.length > 0 ? temperatures.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) / temperatures.length : undefined,
    work,
    laps,
    powerZones: pZones,
    hrZones: hZones,
    powerCurve,
    aerobicDecoupling: isCycling ? calculateAerobicDecoupling(points) : undefined,
    cyclingDynamics,
    strengthSummary: ctx.sportMeta?.strengthSummary,
    swimSummary: ctx.sportMeta?.swimSummary,
  };

  return { summary, cpWPrimeResult };
}
