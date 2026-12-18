import { ActivitySummary, CyclingDataPoint } from '../types';

export type CadenceRefMode = '85rpm' | 'session';

export interface QuadrantPoint {
  cadence: number;
  torque: number;
  power: number;
}

export interface QuadrantAnalysisResult {
  total: number;
  sessionAvgCad: number;
  refCadence: number;
  refTorque: number;
  maxTorque: number;
  q1Pct: number;
  q2Pct: number;
  q3Pct: number;
  q4Pct: number;
  q1: QuadrantPoint[];
  q2: QuadrantPoint[];
  q3: QuadrantPoint[];
  q4: QuadrantPoint[];
}

export interface ClimbSegment {
  id: number;
  name: string;
  durationSec: number;
  ascentM: number;
  distanceKm: number;
  avgGradePct: number | null;
  vam: number;
  avgPower: number | null;
  wPerKg: number | null;
}

function getDtSeconds(prev: CyclingDataPoint, curr: CyclingDataPoint): number {
  const prevMs = new Date(prev.timestamp).getTime();
  const currMs = new Date(curr.timestamp).getTime();
  const diff = (currMs - prevMs) / 1000;
  return Number.isFinite(diff) && diff > 0 && diff < 30 ? diff : 1;
}

export function computeQuadrantAnalysis(
  data: CyclingDataPoint[],
  summary: ActivitySummary | null,
  cp: number,
  cadenceRefMode: CadenceRefMode = '85rpm'
): QuadrantAnalysisResult | null {
  const valid: QuadrantPoint[] = [];
  let cadSum = 0;

  for (const pt of data) {
    if (
      typeof pt.power === 'number' &&
      pt.power > 0 &&
      typeof pt.cadence === 'number' &&
      pt.cadence > 0
    ) {
      const torque = (pt.power * 60) / (2 * Math.PI * pt.cadence);
      if (Number.isFinite(torque) && torque > 0 && torque < 250) {
        valid.push({
          cadence: Math.round(pt.cadence),
          torque: Number(torque.toFixed(1)),
          power: Math.round(pt.power),
        });
        cadSum += pt.cadence;
      }
    }
  }

  if (valid.length === 0) {
    return null;
  }

  const sessionAvgCad = Math.round(cadSum / valid.length);
  const refCadence = cadenceRefMode === 'session' ? Math.max(40, sessionAvgCad) : 85;
  const effectiveCp = cp > 0 ? cp : summary?.xPower || summary?.avgPower || 200;
  const refTorque = Number(((effectiveCp * 60) / (2 * Math.PI * refCadence)).toFixed(1));

  let q1Count = 0;
  let q2Count = 0;
  let q3Count = 0;
  let q4Count = 0;
  let maxTorque = 0;

  for (const pt of valid) {
    if (pt.torque > maxTorque) maxTorque = pt.torque;
    if (pt.cadence >= refCadence && pt.torque >= refTorque) q1Count++;
    else if (pt.cadence < refCadence && pt.torque >= refTorque) q2Count++;
    else if (pt.cadence < refCadence && pt.torque < refTorque) q3Count++;
    else q4Count++;
  }

  // Evenly downsample to <= 400 samples for smooth chart performance
  const maxPoints = 400;
  const step = Math.max(1, Math.floor(valid.length / maxPoints));
  const q1: QuadrantPoint[] = [];
  const q2: QuadrantPoint[] = [];
  const q3: QuadrantPoint[] = [];
  const q4: QuadrantPoint[] = [];

  for (let i = 0; i < valid.length; i += step) {
    const pt = valid[i];
    if (pt.cadence >= refCadence && pt.torque >= refTorque) q1.push(pt);
    else if (pt.cadence < refCadence && pt.torque >= refTorque) q2.push(pt);
    else if (pt.cadence < refCadence && pt.torque < refTorque) q3.push(pt);
    else q4.push(pt);
  }

  const total = valid.length;
  return {
    total,
    sessionAvgCad,
    refCadence,
    refTorque,
    maxTorque: Math.round(maxTorque),
    q1Pct: Math.round((q1Count / total) * 100),
    q2Pct: Math.round((q2Count / total) * 100),
    q3Pct: Math.round((q3Count / total) * 100),
    q4Pct: Math.round((q4Count / total) * 100),
    q1,
    q2,
    q3,
    q4,
  };
}

export function detectSessionClimbs(
  data: CyclingDataPoint[],
  weightKg: number,
  minAscentM: number = 25
): ClimbSegment[] {
  const altPoints = data.filter(
    (p) => typeof p.altitude === 'number' && Number.isFinite(p.altitude)
  );
  if (altPoints.length < 30) return [];

  // Light 5-point moving average to suppress barometric noise spikes
  const smoothedAlt = altPoints.map((_, idx) => {
    const start = Math.max(0, idx - 2);
    const end = Math.min(altPoints.length - 1, idx + 2);
    let sum = 0;
    let count = 0;
    for (let j = start; j <= end; j++) {
      sum += altPoints[j].altitude as number;
      count++;
    }
    return sum / count;
  });

  const rawSegments: Array<{ startIdx: number; peakIdx: number }> = [];
  let inClimb = false;
  let climbStartIdx = 0;
  let peakIdx = 0;
  let peakAlt = smoothedAlt[0];
  let dipStartTimeMs: number | null = null;

  for (let i = 1; i < altPoints.length; i++) {
    const alt = smoothedAlt[i];
    const prevAlt = smoothedAlt[i - 1];
    const tMs = new Date(altPoints[i].timestamp).getTime();

    if (!inClimb) {
      if (alt > prevAlt + 0.15) {
        inClimb = true;
        climbStartIdx = i - 1;
        peakIdx = i;
        peakAlt = alt;
        dipStartTimeMs = null;
      }
    } else {
      if (alt >= peakAlt) {
        peakAlt = alt;
        peakIdx = i;
        dipStartTimeMs = null;
      } else {
        if (dipStartTimeMs === null) dipStartTimeMs = tMs;
        const dropFromPeak = peakAlt - alt;
        const dipSec = (tMs - dipStartTimeMs) / 1000;
        // Close climb if significant descent (>8m) or flat/descent lasts > 15s
        if (dropFromPeak > 8 || dipSec > 15) {
          rawSegments.push({ startIdx: climbStartIdx, peakIdx });
          inClimb = false;
          dipStartTimeMs = null;
        }
      }
    }
  }
  if (inClimb && peakIdx > climbStartIdx) {
    rawSegments.push({ startIdx: climbStartIdx, peakIdx });
  }

  const climbs: ClimbSegment[] = [];
  for (const seg of rawSegments) {
    const startPt = altPoints[seg.startIdx];
    const endPt = altPoints[seg.peakIdx];
    const durationSec = Math.round(
      (new Date(endPt.timestamp).getTime() - new Date(startPt.timestamp).getTime()) / 1000
    );
    const ascentM = smoothedAlt[seg.peakIdx] - smoothedAlt[seg.startIdx];
    if (durationSec < 60 || ascentM < minAscentM) continue;

    let distM = 0;
    if (
      typeof endPt.distance === 'number' &&
      typeof startPt.distance === 'number' &&
      endPt.distance >= startPt.distance
    ) {
      const rawDiff = endPt.distance - startPt.distance;
      distM = rawDiff > 0 ? rawDiff : 0;
    }

    let powerSum = 0;
    let powerWeight = 0;
    for (let k = seg.startIdx; k <= seg.peakIdx; k++) {
      const p = altPoints[k];
      if (typeof p.power === 'number' && p.power > 0) {
        const dt = k > seg.startIdx ? getDtSeconds(altPoints[k - 1], p) : 1;
        powerSum += p.power * dt;
        powerWeight += dt;
      }
    }

    const avgPower = powerWeight > 0 ? Math.round(powerSum / powerWeight) : null;
    const wPerKg =
      avgPower !== null && weightKg > 0
        ? Number((avgPower / weightKg).toFixed(2))
        : null;
    const vam = Math.round((ascentM / durationSec) * 3600);
    const avgGradePct =
      distM >= 30 ? Number(((ascentM / distM) * 100).toFixed(1)) : null;

    climbs.push({
      id: climbs.length + 1,
      name: `Climb ${climbs.length + 1}`,
      durationSec,
      ascentM: Math.round(ascentM),
      distanceKm: Number((distM / 1000).toFixed(2)),
      avgGradePct,
      vam,
      avgPower,
      wPerKg,
    });
  }

  return climbs;
}

export function detectClimbsAdaptive(
  data: CyclingDataPoint[],
  weightKg: number
): ClimbSegment[] {
  const primary = detectSessionClimbs(data, weightKg, 25);
  if (primary.length > 0) return primary;
  return detectSessionClimbs(data, weightKg, 15);
}
