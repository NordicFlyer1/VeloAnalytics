import { GoogleGenAI } from '@google/genai';
import { Channel, invoke } from '@tauri-apps/api/core';
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { AISettings, ActivitySummary, PMCDataPoint, ChatMessage, HistoricalActivity, SleepMetric, HRVMetric, PmcIncludedSports, SportCategory, StrengthSummary, CyclingDataPoint } from '../types';
import { calculateVeloReadiness, calculateStandardReadiness } from './wellnessService';
import { computeQuadrantAnalysis, detectClimbsAdaptive } from './biomechanicsService';
import {
  DEFAULT_MULTISPORT_COACHING_CONTEXT,
  getEffectiveSystemPrompt,
  getStrengthGoalMeta,
  getTrainingPhaseMeta,
} from './promptPresets';
import { isTauriEnvironment } from './garmin/garminFetchWrapper';
import { SPORT_CONFIG, normalizeStressSource } from './sportUtils';

type RustLoopbackStreamEvent =
  | { event: 'meta'; data: { status: number; contentType: string } }
  | { event: 'chunk'; data: number[] };

function isLoopbackHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === '127.0.0.1' ||
        parsed.hostname === 'localhost' ||
        parsed.hostname === '[::1]' ||
        parsed.hostname === '::1')
    );
  } catch {
    return false;
  }
}

/**
 * Streams an HTTP POST directly via the native Rust `local_ai_chat_stream` command
 * (reqwest with zero Origin/Referer/Sec-Fetch-* headers) and wraps it in a standard Response.
 */
async function fetchViaRustLoopback(
  url: string,
  body: string,
  apiKey?: string,
  signal?: AbortSignal
): Promise<Response> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const requestId = `local-ai-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  let metaSettled = false;
  let streamClosed = false;
  let resolveMeta!: (res: Response) => void;
  let rejectMeta!: (err: unknown) => void;
  let streamController: ReadableStreamDefaultController<Uint8Array> | null = null;

  const metaPromise = new Promise<Response>((resolve, reject) => {
    resolveMeta = resolve;
    rejectMeta = reject;
  });

  const bodyStream = new ReadableStream<Uint8Array>({
    start(controller) {
      streamController = controller;
    },
    cancel() {
      streamClosed = true;
      void invoke('cancel_local_ai_stream', { requestId }).catch(() => {});
    }
  });

  const onEvent = new Channel<RustLoopbackStreamEvent>();
  onEvent.onmessage = (msg) => {
    if (msg.event === 'meta') {
      if (!metaSettled) {
        metaSettled = true;
        const { status, contentType } = msg.data;
        const responseBody = [101, 103, 204, 205, 304].includes(status) ? null : bodyStream;
        const headers = new Headers();
        if (contentType) headers.set('Content-Type', contentType);
        resolveMeta(new Response(responseBody, { status, headers }));
      }
    } else if (msg.event === 'chunk') {
      if (!streamClosed && streamController) {
        try {
          streamController.enqueue(new Uint8Array(msg.data));
        } catch {
          // Stream already closed/cancelled
        }
      }
    }
  };

  const onAbort = () => {
    void invoke('cancel_local_ai_stream', { requestId }).catch(() => {});
    const abortErr = new DOMException('Aborted', 'AbortError');
    if (!metaSettled) {
      metaSettled = true;
      rejectMeta(abortErr);
    }
    if (!streamClosed && streamController) {
      streamClosed = true;
      try {
        streamController.error(abortErr);
      } catch {
        // Ignore if already closed
      }
    }
  };

  signal?.addEventListener('abort', onAbort, { once: true });

  invoke('local_ai_chat_stream', {
    requestId,
    url,
    body,
    apiKey: apiKey?.trim() ? apiKey.trim() : null,
    onEvent
  })
    .then(() => {
      signal?.removeEventListener('abort', onAbort);
      if (!metaSettled) {
        metaSettled = true;
        rejectMeta(new Error('Local AI server closed connection without sending HTTP headers.'));
        return;
      }
      if (!streamClosed && streamController) {
        streamClosed = true;
        try {
          streamController.close();
        } catch {
          // Ignore if already closed
        }
      }
    })
    .catch((err) => {
      signal?.removeEventListener('abort', onAbort);
      if (!metaSettled) {
        metaSettled = true;
        rejectMeta(err);
        return;
      }
      if (!streamClosed && streamController) {
        streamClosed = true;
        try {
          streamController.error(err);
        } catch {
          // Ignore if already closed
        }
      }
    });

  return metaPromise;
}

/**
 * Returns true when Velo Coach is targeting Apple's on-device Foundation Model (`system`),
 * which enforces a strict 4,096-token transcript limit.
 */
export function isCompactAppleFmSystem(aiSettings?: AISettings | null): boolean {
  if (!aiSettings || aiSettings.provider !== 'apple-fm') return false;
  const model = (aiSettings.appleFmModel || 'system').trim().toLowerCase();
  return model === 'system';
}

type StrengthPatternKey = 'lowerCompound' | 'upperPull' | 'upperPush' | 'coreStability' | 'conditioning';

function classifyStrengthPattern(category?: string, name?: string): StrengthPatternKey {
  const txt = `${category || ''} ${name || ''}`.toLowerCase();
  if (
    txt.includes('squat') ||
    txt.includes('deadlift') ||
    txt.includes('lunge') ||
    txt.includes('leg_') ||
    txt.includes('leg ') ||
    txt.includes('calf') ||
    txt.includes('hip_') ||
    txt.includes('glute') ||
    txt.includes('hamstring') ||
    txt.includes('quad') ||
    txt.includes('split') ||
    txt.includes('olympic') ||
    txt.includes('clean') ||
    txt.includes('snatch') ||
    txt.includes('plyo')
  ) {
    return 'lowerCompound';
  }
  if (
    txt.includes('row') ||
    txt.includes('pull') ||
    txt.includes('lat') ||
    txt.includes('curl') ||
    txt.includes('shrug') ||
    txt.includes('face') ||
    txt.includes('pole') ||
    txt.includes('skierg') ||
    txt.includes('ski_erg')
  ) {
    return 'upperPull';
  }
  if (
    txt.includes('bench') ||
    txt.includes('push') ||
    txt.includes('press') ||
    txt.includes('shoulder') ||
    txt.includes('fly') ||
    txt.includes('tricep') ||
    txt.includes('dip')
  ) {
    return 'upperPush';
  }
  if (
    txt.includes('core') ||
    txt.includes('plank') ||
    txt.includes('crunch') ||
    txt.includes('sit_up') ||
    txt.includes('hyperextension') ||
    txt.includes('carry') ||
    txt.includes('chop') ||
    txt.includes('pallof') ||
    txt.includes('bridge') ||
    txt.includes('ab ')
  ) {
    return 'coreStability';
  }
  return 'conditioning';
}

function buildStrengthCoachAnalysis(strength: StrengthSummary) {
  const activeSets = strength.sets.filter((s) => s.setType !== 'rest');
  const patterns: Record<StrengthPatternKey, { sets: number; reps: number; volumeKg: number }> = {
    lowerCompound: { sets: 0, reps: 0, volumeKg: 0 },
    upperPull: { sets: 0, reps: 0, volumeKg: 0 },
    upperPush: { sets: 0, reps: 0, volumeKg: 0 },
    coreStability: { sets: 0, reps: 0, volumeKg: 0 },
    conditioning: { sets: 0, reps: 0, volumeKg: 0 },
  };

  let topWeightKg = 0;
  let activeTimeSec = 0;
  let restSumSec = 0;
  let restCount = 0;

  for (const s of activeSets) {
    const key = classifyStrengthPattern(s.exerciseCategory, s.exerciseName);
    const reps = s.reps || 0;
    const wt = s.weightKg || 0;
    patterns[key].sets += 1;
    patterns[key].reps += reps;
    patterns[key].volumeKg += reps * wt;
    if (wt > topWeightKg) topWeightKg = wt;
    if (s.durationSec && s.durationSec > 0) activeTimeSec += s.durationSec;
    if (s.restSec && s.restSec > 0) {
      restSumSec += s.restSec;
      restCount += 1;
    }
  }

  const nonZeroPatterns = Object.fromEntries(
    Object.entries(patterns)
      .filter(([, v]) => v.sets > 0)
      .map(([k, v]) => [k, { ...v, volumeKg: Math.round(v.volumeKg * 10) / 10 }])
  );

  const upperSets = patterns.upperPull.sets + patterns.upperPush.sets;
  const lowerSets = patterns.lowerCompound.sets;
  const coreSets = patterns.coreStability.sets;
  let sessionFocus = 'Balanced Full-Body Strength';
  if (lowerSets > 0 && upperSets === 0) {
    sessionFocus = 'Lower-Body Force & Posterior Chain';
  } else if (upperSets > 0 && lowerSets === 0) {
    sessionFocus = coreSets > 0 ? 'Upper-Body Pull/Push & Core Stability' : 'Upper-Body Strength & Force';
  } else if (lowerSets > upperSets * 1.5) {
    sessionFocus = 'Lower-Dominant Compound Strength';
  } else if (upperSets > lowerSets * 1.5) {
    sessionFocus = 'Upper-Dominant Pull/Push & Core';
  } else if (coreSets >= Math.max(lowerSets, upperSets)) {
    sessionFocus = 'Core Stability, Posture & Mobility';
  }

  return {
    sessionFocus,
    topWeightKg: topWeightKg > 0 ? Math.round(topWeightKg * 10) / 10 : undefined,
    activeTimeMin: activeTimeSec > 0 ? Number((activeTimeSec / 60).toFixed(1)) : undefined,
    avgRestSec: restCount > 0 ? Math.round(restSumSec / restCount) : undefined,
    patterns: nonZeroPatterns,
  };
}

/**
 * Distills complex activity and performance data into a structured JSON format for the LLM.
 */
export function buildCoachContext(
  summary: ActivitySummary | null,
  currentPMC: PMCDataPoint | null,
  predictedPMC: PMCDataPoint | null,
  pmcData: PMCDataPoint[],
  history: HistoricalActivity[],
  sleepHistory: SleepMetric[],
  hrvHistory: HRVMetric[],
  cp: number,
  wPrime: number,
  aiSettings: AISettings,
  wellnessContextDays: number = 7,
  pmcIncludedSports?: PmcIncludedSports,
  data?: CyclingDataPoint[],
  userWeight?: number | null,
  weightUnit: 'kg' | 'lbs' = 'kg'
): string {
  const compactMode = isCompactAppleFmSystem(aiSettings);
  const effectiveLookbackDays = compactMode
    ? Math.min(wellnessContextDays, 3)
    : wellnessContextDays;

  // 1. Wellness Trends (Newest First)
  const sortedSleep = [...sleepHistory].sort((a, b) => b.date.localeCompare(a.date)).slice(0, effectiveLookbackDays);
  const sortedHRV = [...hrvHistory].sort((a, b) => b.date.localeCompare(a.date)).slice(0, effectiveLookbackDays);
  
  // 2. Absolute Athlete State (Matches SummaryCards "Interface" logic)
  const latestSleep = sortedSleep[0] || null;
  
  // Find PMC aligned with latest sleep (Athlete's current baseline)
  let athleteCurrentPMC = null;
  if (latestSleep) {
    athleteCurrentPMC = pmcData.find(p => p.date === latestSleep.date);
  }
  
  // If no sleep data or no match, fall back to last real PMC point in history
  if (!athleteCurrentPMC && pmcData.length > 0) {
    const realPoints = pmcData.filter(p => !p.isPredictive);
    if (realPoints.length > 0) {
      athleteCurrentPMC = [...realPoints].sort((a, b) => b.date.localeCompare(a.date))[0];
    }
  }

  const isExperimental = !!aiSettings?.useExperimentalReadiness;

  // Calculate Global Athlete Readiness (The "Interface" number matching SummaryCards)
  let athleteGlobalReadiness: any = null;
  if (latestSleep && athleteCurrentPMC) {
    // Aligned to latest sleep as per SummaryCards
    const alignedHRV = hrvHistory.find(h => h.date === latestSleep.date) || null;
    
    if (isExperimental) {
      const veloResult = calculateVeloReadiness(
        latestSleep,
        alignedHRV,
        athleteCurrentPMC.sb,
        athleteCurrentPMC.sts,
        athleteCurrentPMC.bikeScore || 0
      );
      athleteGlobalReadiness = {
        model: "Velo Readiness (Experimental 4-Pillar)",
        ...veloResult
      };
    } else {
      const rawGarminScore = (latestSleep.readinessScore && latestSleep.readinessScore > 0) ? latestSleep.readinessScore : null;
      const computedScore = calculateStandardReadiness(
        latestSleep,
        alignedHRV,
        athleteCurrentPMC.sb
      );
      const score = rawGarminScore || computedScore;
      athleteGlobalReadiness = {
        model: "Standard Readiness (Garmin-aligned)",
        score: score,
        source: rawGarminScore ? "Garmin Direct Readiness" : "Standard 5-Pillar Calculated",
        contributors: {
          sleepScore: latestSleep.score,
          restingHeartRate: latestSleep.restingHeartRate,
          durationMinutes: latestSleep.duration,
          sleepNeedMinutes: latestSleep.sleepNeed,
          overnightHRV: alignedHRV?.overnightHRV || null,
          hrvBaseline: alignedHRV ? `${alignedHRV.baselineMin}-${alignedHRV.baselineMax}ms` : null,
          formTSB: Math.round(athleteCurrentPMC.sb)
        }
      };
    }
  }

  // 3. Activity-Specific Readiness (Context for the selected ride on ride-day)
  let activityReadiness: any = null;
  if (currentPMC && summary) {
    const activityDate = summary.startTime.toISOString().split('T')[0];
    const activitySleep = sleepHistory.find(s => s.date === activityDate) || null;
    const activityHRV = hrvHistory.find(h => h.date === activityDate) || null;
    
    if (activitySleep) {
      if (isExperimental) {
        const veloResult = calculateVeloReadiness(
          activitySleep,
          activityHRV,
          currentPMC.sb,
          currentPMC.sts,
          summary.bikeScore || 0
        );
        activityReadiness = {
          model: "Velo Readiness (Experimental 4-Pillar)",
          ...veloResult
        };
      } else {
        const rawGarminScore = (activitySleep.readinessScore && activitySleep.readinessScore > 0) ? activitySleep.readinessScore : null;
        const computedScore = calculateStandardReadiness(
          activitySleep,
          activityHRV,
          currentPMC.sb
        );
        const score = rawGarminScore || computedScore;
        activityReadiness = {
          model: "Standard Readiness (Garmin-aligned)",
          score: score,
          source: rawGarminScore ? "Garmin Direct Readiness" : "Standard 5-Pillar Calculated",
          contributors: {
            sleepScore: activitySleep.score,
            restingHeartRate: activitySleep.restingHeartRate,
            durationMinutes: activitySleep.duration,
            sleepNeedMinutes: activitySleep.sleepNeed,
            overnightHRV: activityHRV?.overnightHRV || null,
            hrvBaseline: activityHRV ? `${activityHRV.baselineMin}-${activityHRV.baselineMax}ms` : null,
            formTSB: Math.round(currentPMC.sb)
          }
        };
      }
    }
  }

  // Calculate Efficiency Factor if possible
  let efficiencyFactor = null;
  if (summary && summary.xPower && summary.avgHeartRate && summary.avgHeartRate > 0) {
    efficiencyFactor = Number((summary.xPower / summary.avgHeartRate).toFixed(2));
  }

  // 4. Rolling 7-Day & 28-Day Training Block Rollups (Pre-computed so smaller local models do zero math)
  const nowMs = Date.now();
  const msInDay = 86400000;
  const sevenDaysAgoMs = nowMs - 7 * msInDay;
  const twentyEightDaysAgoMs = nowMs - 28 * msInDay;

  let rides7d = 0;
  let dist7d = 0;
  let dur7d = 0;
  let bikeScore7d = 0;
  let ascent7d = 0;
  let work7d = 0;

  let rides28d = 0;
  let dist28d = 0;
  let dur28d = 0;
  let bikeScore28d = 0;
  let ascent28d = 0;
  let work28d = 0;

  type SportBlockStats = { sessions: number; hours: number; stress: number; km?: number; volumeKg?: number };
  const bySport7d: Partial<Record<SportCategory, SportBlockStats>> = {};
  const bySport28d: Partial<Record<SportCategory, SportBlockStats>> = {};
  let hasNonCycling = Boolean(summary?.sportCategory && summary.sportCategory !== 'cycling');

  const accumulateSport = (
    target: Partial<Record<SportCategory, SportBlockStats>>,
    act: HistoricalActivity
  ) => {
    const sport: SportCategory = act.sportCategory || 'cycling';
    if (sport !== 'cycling') hasNonCycling = true;
    const prev = target[sport] || { sessions: 0, hours: 0, stress: 0 };
    const next: SportBlockStats = {
      sessions: prev.sessions + 1,
      hours: prev.hours + (act.duration || 0) / 3600,
      stress: prev.stress + (act.bikeScore || 0),
    };
    if (act.distance) {
      next.km = (prev.km || 0) + act.distance / 1000;
    } else if (prev.km !== undefined) {
      next.km = prev.km;
    }
    if (act.totalVolumeKg) {
      next.volumeKg = (prev.volumeKg || 0) + act.totalVolumeKg;
    } else if (prev.volumeKg !== undefined) {
      next.volumeKg = prev.volumeKg;
    }
    target[sport] = next;
  };

  const finalizeBySport = (
    target: Partial<Record<SportCategory, SportBlockStats>>
  ): Partial<Record<SportCategory, SportBlockStats>> => {
    const out: Partial<Record<SportCategory, SportBlockStats>> = {};
    for (const [k, v] of Object.entries(target) as Array<[SportCategory, SportBlockStats]>) {
      if (!v) continue;
      out[k] = {
        sessions: v.sessions,
        hours: Number(v.hours.toFixed(1)),
        stress: Math.round(v.stress),
        ...(v.km !== undefined ? { km: Number(v.km.toFixed(1)) } : {}),
        ...(v.volumeKg !== undefined ? { volumeKg: Math.round(v.volumeKg * 10) / 10 } : {}),
      };
    }
    return out;
  };

  for (const act of history) {
    if (!act?.date && !act?.startTime) continue;
    const actTime = act.startTime
      ? new Date(act.startTime).getTime()
      : new Date(`${act.date}T12:00:00`).getTime();
    if (isNaN(actTime)) continue;

    const sport: SportCategory = act.sportCategory || 'cycling';
    const countsForPmc = !pmcIncludedSports || pmcIncludedSports[sport] !== false;

    if (actTime >= sevenDaysAgoMs) {
      rides7d++;
      dist7d += act.distance || 0;
      dur7d += act.duration || 0;
      if (countsForPmc) bikeScore7d += act.bikeScore || 0;
      ascent7d += act.totalAscent || 0;
      work7d += act.work || 0;
      accumulateSport(bySport7d, act);
    }
    if (actTime >= twentyEightDaysAgoMs) {
      rides28d++;
      dist28d += act.distance || 0;
      dur28d += act.duration || 0;
      if (countsForPmc) bikeScore28d += act.bikeScore || 0;
      ascent28d += act.totalAscent || 0;
      work28d += act.work || 0;
      accumulateSport(bySport28d, act);
    }
  }

  const compactLatestSleep = latestSleep
    ? {
        date: latestSleep.date,
        score: latestSleep.score,
        durationMinutes: latestSleep.duration,
        sleepNeedMinutes: latestSleep.sleepNeed,
        restingHR: latestSleep.restingHeartRate
      }
    : null;

  const compactLatestHRV = sortedHRV[0]
    ? {
        date: sortedHRV[0].date,
        overnightHRV: sortedHRV[0].overnightHRV,
        baseline: `${sortedHRV[0].baselineMin}-${sortedHRV[0].baselineMax}ms`,
        sevenDayAvg: sortedHRV[0].sevenDayAvg
      }
    : null;

  const sortedHistory = [...history].sort((a, b) => b.date.localeCompare(a.date));

  // Phase 2 Rollups: Time-in-Zone polarization, Longitudinal EF/Decoupling, & 90D Peak Power
  const ninetyDaysAgoMs = nowMs - 90 * msInDay;
  const accumulateZoneTotals = (
    target: number[],
    source?: number[]
  ) => {
    if (!source || source.length === 0) return;
    for (let i = 0; i < source.length; i++) {
      target[i] = (target[i] || 0) + (source[i] || 0);
    }
  };
  const summarizeZoneDistribution = (bins: number[]) => {
    const totalSec = bins.reduce((sum, v) => sum + (v || 0), 0);
    if (totalSec <= 0) return null;
    const z1z2 = (bins[0] || 0) + (bins[1] || 0);
    const z3z4 = (bins[2] || 0) + (bins[3] || 0);
    const z5plus = bins.slice(4).reduce((sum, v) => sum + (v || 0), 0);
    return {
      hours: Number((totalSec / 3600).toFixed(1)),
      baseZ1Z2Pct: Math.round((z1z2 / totalSec) * 100),
      tempoThresholdZ3Z4Pct: Math.round((z3z4 / totalSec) * 100),
      highIntensityZ5PlusPct: Math.round((z5plus / totalSec) * 100),
    };
  };

  const pwrZones7d: number[] = [];
  const hrZones7d: number[] = [];
  const paceZones7d: number[] = [];
  const pwrZones28d: number[] = [];
  const hrZones28d: number[] = [];
  const paceZones28d: number[] = [];

  const powerEfList28d: number[] = [];
  const paceEfList28d: number[] = [];
  const decouplingList28d: number[] = [];
  let highDriftCount28d = 0;

  let peak1m90d = 0;
  let peak5m90d = 0;
  let peak20m90d = 0;
  let peakCp90d = 0;

  for (const act of sortedHistory) {
    if (!act?.date && !act?.startTime) continue;
    const actTime = act.startTime
      ? new Date(act.startTime).getTime()
      : new Date(`${act.date}T12:00:00`).getTime();
    if (isNaN(actTime)) continue;

    if (actTime >= sevenDaysAgoMs) {
      accumulateZoneTotals(pwrZones7d, act.powerZoneSeconds);
      accumulateZoneTotals(hrZones7d, act.hrZoneSeconds);
      accumulateZoneTotals(paceZones7d, act.paceZoneSeconds);
    }
    if (actTime >= twentyEightDaysAgoMs) {
      accumulateZoneTotals(pwrZones28d, act.powerZoneSeconds);
      accumulateZoneTotals(hrZones28d, act.hrZoneSeconds);
      accumulateZoneTotals(paceZones28d, act.paceZoneSeconds);

      if (act.xPower && act.avgHeartRate && act.avgHeartRate > 0) {
        powerEfList28d.push(Number((act.xPower / act.avgHeartRate).toFixed(2)));
      }
      if (act.paceEF && act.paceEF > 0) {
        paceEfList28d.push(Number(act.paceEF.toFixed(2)));
      }
      const dec =
        act.aerobicDecoupling !== undefined
          ? act.aerobicDecoupling
          : act.paceDecoupling;
      if (dec !== undefined && Number.isFinite(dec)) {
        decouplingList28d.push(dec);
        if (dec >= 5) highDriftCount28d++;
      }
    }
    if (actTime >= ninetyDaysAgoMs) {
      const curve = act.powerCurve || act.fullSummary?.powerCurve;
      if (curve && curve.length > 0) {
        const p1m = curve.find((p) => p.duration === 60)?.power || 0;
        const p5m = curve.find((p) => p.duration === 300)?.power || 0;
        const p20m = curve.find((p) => p.duration === 1200)?.power || 0;
        if (p1m > peak1m90d) peak1m90d = Math.round(p1m);
        if (p5m > peak5m90d) peak5m90d = Math.round(p5m);
        if (p20m > peak20m90d) peak20m90d = Math.round(p20m);
      }
      if (act.cp && act.cp > peakCp90d) {
        peakCp90d = Math.round(act.cp);
      }
    }
  }

  const tiz7d = {
    ...(summarizeZoneDistribution(pwrZones7d) ? { power: summarizeZoneDistribution(pwrZones7d) } : {}),
    ...(summarizeZoneDistribution(hrZones7d) ? { heartRate: summarizeZoneDistribution(hrZones7d) } : {}),
    ...(summarizeZoneDistribution(paceZones7d) ? { pace: summarizeZoneDistribution(paceZones7d) } : {}),
  };
  const tiz28d = {
    ...(summarizeZoneDistribution(pwrZones28d) ? { power: summarizeZoneDistribution(pwrZones28d) } : {}),
    ...(summarizeZoneDistribution(hrZones28d) ? { heartRate: summarizeZoneDistribution(hrZones28d) } : {}),
    ...(summarizeZoneDistribution(paceZones28d) ? { pace: summarizeZoneDistribution(paceZones28d) } : {}),
  };
  const avgNum = (arr: number[]) =>
    arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : undefined;
  const efficiencyTrends28d =
    powerEfList28d.length > 0 || paceEfList28d.length > 0 || decouplingList28d.length > 0
      ? {
          ...(powerEfList28d.length > 0
            ? { latestPowerEF: powerEfList28d[0], avgPowerEF28d: avgNum(powerEfList28d) }
            : {}),
          ...(paceEfList28d.length > 0
            ? { latestPaceEF: paceEfList28d[0], avgPaceEF28d: avgNum(paceEfList28d) }
            : {}),
          ...(decouplingList28d.length > 0
            ? {
                latestDecouplingPct: Number(decouplingList28d[0].toFixed(1)),
                avgDecoupling28dPct: Number((decouplingList28d.reduce((a, b) => a + b, 0) / decouplingList28d.length).toFixed(1)),
                elevatedDriftSessionsOver5Pct: highDriftCount28d,
              }
            : {}),
        }
      : null;

  const seasonalPowerPeaks90d =
    peak1m90d > 0 || peak5m90d > 0 || peak20m90d > 0 || peakCp90d > 0
      ? {
          ...(peak1m90d > 0 ? { peak1mW: peak1m90d } : {}),
          ...(peak5m90d > 0 ? { peak5mW: peak5m90d } : {}),
          ...(peak20m90d > 0 ? { peak20mW: peak20m90d } : {}),
          ...(peakCp90d > 0 ? { peakCpW: peakCp90d } : {}),
        }
      : null;

  const coachingCfg = aiSettings.multisportCoaching || DEFAULT_MULTISPORT_COACHING_CONTEXT;
  const strengthGoalMeta = getStrengthGoalMeta(coachingCfg.strengthGoal);
  const trainingPhaseMeta = getTrainingPhaseMeta(coachingCfg.trainingPhase);
  const primarySportLabels = (coachingCfg.primarySports && coachingCfg.primarySports.length > 0
    ? coachingCfg.primarySports
    : DEFAULT_MULTISPORT_COACHING_CONTEXT.primarySports
  ).map((s) => SPORT_CONFIG[s]?.label || s);

  const selectedSport: SportCategory = summary?.sportCategory || 'cycling';
  const isSelectedCyclingOrPower = selectedSport === 'cycling' || ((summary?.avgPower || 0) > 0 && selectedSport !== 'strength');
  const isSelectedStrength = selectedSport === 'strength';
  const strengthCoachAnalysis = summary?.strengthSummary
    ? buildStrengthCoachAnalysis(summary.strengthSummary)
    : null;

  const effectiveWeightKg =
    userWeight && userWeight > 0
      ? weightUnit === 'lbs'
        ? userWeight * 0.453592
        : userWeight
      : 0;
  const sessionQuadrant =
    data && data.length > 0 && summary && !isSelectedStrength && selectedSport !== 'swimming'
      ? computeQuadrantAnalysis(data, summary, cp, '85rpm')
      : null;
  const sessionClimbs =
    data && data.length > 0 && summary && !isSelectedStrength && selectedSport !== 'swimming'
      ? detectClimbsAdaptive(data, effectiveWeightKg)
      : [];
  const sessionBiomechanics =
    sessionQuadrant || sessionClimbs.length > 0
      ? {
          ...(sessionQuadrant
            ? {
                quadrant: {
                  refCadenceRpm: sessionQuadrant.refCadence,
                  refTorqueNm: sessionQuadrant.refTorque,
                  maxTorqueNm: sessionQuadrant.maxTorque,
                  q1SprintPct: sessionQuadrant.q1Pct,
                  q2ClimbForcePct: sessionQuadrant.q2Pct,
                  q3RecoveryPct: sessionQuadrant.q3Pct,
                  q4TempoSpinPct: sessionQuadrant.q4Pct,
                },
              }
            : {}),
          ...(sessionClimbs.length > 0
            ? {
                climbs: {
                  count: sessionClimbs.length,
                  peakVamMh: Math.max(...sessionClimbs.map((c) => c.vam)),
                  totalClimbAscentM: sessionClimbs.reduce((s, c) => s + c.ascentM, 0),
                  topClimbs: [...sessionClimbs]
                    .sort((a, b) => b.vam - a.vam)
                    .slice(0, compactMode ? 2 : 5)
                    .map((c) => ({
                      name: c.name,
                      durationSec: c.durationSec,
                      ascentM: c.ascentM,
                      distanceKm: c.distanceKm,
                      avgGradePct: c.avgGradePct,
                      vamMh: c.vam,
                      ...(c.avgPower !== null ? { avgPowerW: c.avgPower } : {}),
                      ...(c.wPerKg !== null ? { wPerKg: c.wPerKg } : {}),
                    })),
                },
              }
            : {}),
        }
      : null;

  const contextData = {
    system: {
      date: new Date().toISOString().split('T')[0],
      units: compactMode ? "Metric" : "Metric (KM, Watts, m, kg)",
      lookbackDays: effectiveLookbackDays,
      readinessModel: isExperimental
        ? "Velo Readiness (Experimental 4-Pillar)"
        : "Standard Readiness (Garmin-aligned 5-Pillar)",
      ...(compactMode
        ? { contextProfile: "compact-4k" }
        : {
            readinessFormula: isExperimental
              ? "Base = (Sleep*0.35 + Recovery*0.25 + HRV*0.20 + Load*0.20). Adjusted by WorstPillar suppression and debt/spike penalties."
              : "Composite = (SleepScore*0.30 + HRVStatus*0.25 + DurationNeed*0.15 + RestingHR*0.15 + FormTSB*0.15). Scale 0-100."
          })
    },
    athleteCurrentState: {
      coachingProfile: {
        primarySports: primarySportLabels,
        strengthGoal: coachingCfg.strengthGoal,
        strengthRoleLabel: strengthGoalMeta.label,
        strengthPurpose: compactMode ? strengthGoalMeta.compactHint : strengthGoalMeta.coachGuidance,
        trainingPhase: coachingCfg.trainingPhase,
        phaseLabel: trainingPhaseMeta.label,
        ...(compactMode ? {} : { phaseDescription: trainingPhaseMeta.description }),
        ...(coachingCfg.athleteNotes?.trim() ? { athleteNotes: coachingCfg.athleteNotes.trim() } : {})
      },
      readiness: athleteGlobalReadiness, // The "remarkably higher" UI number
      performance: athleteCurrentPMC ? {
        fitness: Math.round(athleteCurrentPMC.lts),
        fatigue: Math.round(athleteCurrentPMC.sts),
        form: Math.round(athleteCurrentPMC.sb)
      } : null,
      latestWellness: compactMode
        ? {
            sleep: compactLatestSleep,
            hrv: compactLatestHRV
          }
        : {
            sleep: latestSleep,
            hrv: sortedHRV[0] || null
          },
      sleepTrend: sortedSleep.map(s => ({
        date: s.date,
        score: s.score,
        durationMinutes: s.duration,
        ...(compactMode ? {} : { quality: s.quality }),
        restingHR: s.restingHeartRate
      })),
      hrvTrend: sortedHRV.map(h => ({
        date: h.date,
        overnightHRV: h.overnightHRV,
        baseline: `${h.baselineMin}-${h.baselineMax}ms`,
        sevenDayAvg: h.sevenDayAvg
      })),
      athleteProfile: {
        criticalPower: cp,
        wPrime: wPrime
      }
    },
    trainingBlock7Days: {
      totalSessions: rides7d,
      totalKm: Number((dist7d / 1000).toFixed(1)),
      totalHours: Number((dur7d / 3600).toFixed(1)),
      totalBikeScore: Math.round(bikeScore7d),
      totalAscentMeters: Math.round(ascent7d),
      ...(work7d > 0 ? { totalWorkKJ: Math.round(work7d) } : {}),
      ...(hasNonCycling ? { bySport: finalizeBySport(bySport7d) } : {}),
      ...(Object.keys(tiz7d).length > 0 ? { timeInZone: tiz7d } : {}),
    },
    trainingBlock28Days: {
      totalSessions: rides28d,
      totalKm: Number((dist28d / 1000).toFixed(1)),
      totalHours: Number((dur28d / 3600).toFixed(1)),
      totalBikeScore: Math.round(bikeScore28d),
      totalAscentMeters: Math.round(ascent28d),
      ...(work28d > 0 ? { totalWorkKJ: Math.round(work28d) } : {}),
      weeklyAvgKm: Number(((dist28d / 1000) / 4).toFixed(1)),
      weeklyAvgHours: Number(((dur28d / 3600) / 4).toFixed(1)),
      weeklyAvgBikeScore: Math.round(bikeScore28d / 4),
      ...(hasNonCycling ? { bySport: finalizeBySport(bySport28d) } : {}),
      ...(Object.keys(tiz28d).length > 0 ? { timeInZone: tiz28d } : {}),
      ...(efficiencyTrends28d ? { efficiencyTrends: efficiencyTrends28d } : {}),
    },
    ...(seasonalPowerPeaks90d ? { seasonalPowerPeaks90d } : {}),
    activityContext: summary ? {
      name: summary.name,
      date: summary.startTime.toISOString().split('T')[0],
      sportCategory: selectedSport,
      sportLabel: SPORT_CONFIG[selectedSport]?.label || selectedSport,
      ...(summary.subSport ? { subSport: summary.subSport } : {}),
      stressSource: normalizeStressSource(summary.stressSource),
      ...(summary.rpe !== undefined ? { rpe: summary.rpe } : {}),
      ...(summary.calories !== undefined ? { calories: summary.calories } : {}),
      ...(isSelectedStrength && !compactMode ? {
        coachingFraming: "Resistance training: evaluate mechanical stimulus (tonnage, sets, reps, movement patterns, rest, RPE) in light of athleteCurrentState.coachingProfile.strengthGoal rather than aerobic HRSS."
      } : {}),
      metrics: {
        ...(isSelectedCyclingOrPower ? {
          xPower: compactMode ? Math.round(summary.xPower || 0) : summary.xPower,
          efficiencyFactor: efficiencyFactor,
          aerobicDecoupling: compactMode ? Number((summary.aerobicDecoupling || 0).toFixed(1)) : summary.aerobicDecoupling,
          workKJ: Math.round(summary.work || 0),
        } : {}),
        relativeIntensity: Number((summary.relativeIntensity || 0).toFixed(2)),
        bikeScore: Math.round(summary.bikeScore || 0),
        ...(!isSelectedStrength && (selectedSport === 'cycling' || (summary.totalAscent || 0) > 0)
          ? { totalAscent: Math.round(summary.totalAscent || 0) }
          : {}),
        ...(summary.avgPaceSecPerKm ? { avgPaceSecPerKm: Math.round(summary.avgPaceSecPerKm) } : {}),
        ...(summary.bestPaceSecPerKm ? { bestPaceSecPerKm: Math.round(summary.bestPaceSecPerKm) } : {}),
        ...(summary.paceEF ? { paceEF: summary.paceEF } : {}),
        ...(summary.paceDecoupling !== undefined ? { paceDecoupling: summary.paceDecoupling } : {}),
        ...(summary.swimSummary ? {
          swim: {
            poolLengthM: summary.swimSummary.poolLengthM,
            activeLengths: summary.swimSummary.activeLengths,
            avgPaceSecPer100m: summary.swimSummary.avgPaceSecPer100m ? Math.round(summary.swimSummary.avgPaceSecPer100m) : undefined,
            avgSwolf: summary.swimSummary.avgSwolf,
            avgStrokeRate: summary.swimSummary.avgStrokeRate,
            primaryStroke: summary.swimSummary.primaryStroke,
          }
        } : {}),
        ...(summary.strengthSummary ? {
          strength: {
            sessionFocus: strengthCoachAnalysis?.sessionFocus,
            activeSets: summary.strengthSummary.activeSets,
            totalReps: summary.strengthSummary.totalReps,
            totalVolumeKg: Math.round(summary.strengthSummary.totalVolumeKg),
            ...(strengthCoachAnalysis?.topWeightKg ? { topWeightKg: strengthCoachAnalysis.topWeightKg } : {}),
            ...(strengthCoachAnalysis?.avgRestSec ? { avgRestSec: strengthCoachAnalysis.avgRestSec } : {}),
            patterns: strengthCoachAnalysis?.patterns,
            exercises: compactMode
              ? summary.strengthSummary.exercises.slice(0, 6)
              : summary.strengthSummary.exercises,
            ...(compactMode ? {} : {
              sets: summary.strengthSummary.sets.slice(0, 30).map(s => ({
                exercise: s.exerciseName,
                reps: s.reps,
                weightKg: s.weightKg,
                ...(s.durationSec ? { durationSec: s.durationSec } : {}),
                ...(s.restSec ? { restSec: s.restSec } : {}),
                setType: s.setType,
              }))
            })
          }
        } : {}),
        readinessOnDay: compactMode && activityReadiness
          ? { score: activityReadiness.score }
          : activityReadiness // How you felt GOING INTO this session
      },
      ...(sessionBiomechanics ? { biomechanics: sessionBiomechanics } : {}),
      performanceAtTime: currentPMC ? {
        fitness: Math.round(currentPMC.lts),
        fatigue: Math.round(currentPMC.sts),
        form: Math.round(currentPMC.sb)
      } : null,
      stats: {
        durationSeconds: Math.round(summary.duration || 0),
        ...(!isSelectedStrength ? { distanceMeters: Math.round(summary.distance || 0) } : {}),
        ...(isSelectedCyclingOrPower ? {
          avgPower: Math.round(summary.avgPower || 0),
          maxPower: Math.round(summary.maxPower || 0),
        } : {}),
        avgHR: Math.round(summary.avgHeartRate || 0),
        maxHR: Math.round(summary.maxHeartRate || 0),
        ...(!isSelectedStrength ? {
          avgCadence: Math.round(summary.avgCadence || 0),
          avgSpeed: Number((summary.avgSpeed || 0).toFixed(1))
        } : {})
      }
    } : null,
    projections: predictedPMC ? {
      forecastDate: predictedPMC.date,
      fitness: Math.round(predictedPMC.lts),
      fatigue: Math.round(predictedPMC.sts),
      form: Math.round(predictedPMC.sb)
    } : null,
    history: (compactMode ? sortedHistory.slice(0, 5) : sortedHistory.slice(0, 40)).map((h, i) =>
      compactMode
        ? {
            name: h.name,
            date: h.date,
            sport: h.sportCategory || 'cycling',
            bikeScore: Math.round(h.bikeScore || 0),
            ...(h.totalVolumeKg ? { volumeKg: Math.round(h.totalVolumeKg) } : {})
          }
        : {
            index: i + 1,
            name: h.name,
            date: h.date,
            sport: h.sportCategory || 'cycling',
            stressSource: normalizeStressSource(h.stressSource),
            bikeScore: Math.round(h.bikeScore || 0),
            ...(h.totalVolumeKg ? { volumeKg: Math.round(h.totalVolumeKg) } : {}),
            fileName: h.originalFileName || 'N/A'
          }
    )
  };

  return compactMode ? JSON.stringify(contextData) : JSON.stringify(contextData, null, 2);
}


export interface StreamCoachCallbacks {
  onToken: (delta: string, fullText: string) => void;
  signal?: AbortSignal;
}

const FULL_CONTEXT_GLOSSARY = `Metric & Abbreviation Glossary (always translate abbreviations into plain English for human reading and Text-to-Speech):
- restingHR / RHR = resting heart rate (BPM = beats per minute); avgHR / maxHR = average / maximum heart rate; overnightHRV / HRV = heart rate variability (RMSSD, milliseconds).
- criticalPower / CP = Critical Power (watts); wPrime / W' = anaerobic work capacity (joules); W'bal = W-prime balance; xPower = 25s exponentially smoothed power; workKJ = mechanical work in kilojoules.
- bikeScore / stressSource: bikeScore = cycling BikeScore™ dose; paceLoad = PaceLoad (Minetti Grade-Adjusted Pace GAP for running, Critical Swim Speed CSS³ for swimming); hrss = Banister Heart Rate Reserve (HRR) stress score (HRSS); srpe = Foster session rate of perceived exertion (sRPE, 1–10 RPE scale). All normalized to 100 points per hour at threshold.
- relativeIntensity / RI = Relative Intensity (ratio of effort to threshold); efficiencyFactor / EF = Efficiency Factor (xPower ÷ average heart rate); paceEF = pace efficiency (meters per minute ÷ average heart rate).
- aerobicDecoupling (Pw:HR) & paceDecoupling (Pa:HR) = first-half vs. second-half cardiovascular efficiency drift (%).
- fitness (LTS) = 42-day rolling Long-Term Stress; fatigue (STS) = 7-day rolling Short-Term Stress; form (SB) = Stress Balance (Fitness minus Fatigue); readiness / VRS = Velo Readiness Score (0–100).
- swim: avgPaceSecPer100m = pace per 100 meters; avgSwolf = SWOLF swim efficiency score (length seconds + strokes).
- strength: activeSets = working sets; totalReps = repetitions; totalVolumeKg = tonnage in kilograms; topWeightKg = peak load in kilograms; patterns = movement categories (lowerCompound, upperPull, upperPush, coreStability, conditioning).
- skiing = cross-country (XC) skiing; avgPaceSecPerKm / bestPaceSecPerKm = pace in seconds per kilometer.`;

const COMPACT_CONTEXT_GLOSSARY = `Abbreviations: restingHR/RHR=resting heart rate, HRV=heart rate variability, CP=Critical Power, W'=anaerobic capacity, RI=Relative Intensity, EF=Efficiency Factor, Pw:HR/Pa:HR=aerobic decoupling, HRSS=heart-rate stress score, sRPE/RPE=perceived exertion, LTS/fitness=42d load, STS/fatigue=7d load, SB/form=LTS-STS, XC=cross-country skiing, totalVolumeKg=strength tonnage (kg). Spell abbreviations out in plain English.`;

function buildSystemInstructionWithContext(settings: AISettings, context: string): string {
  const activePrompt = getEffectiveSystemPrompt(settings);
  if (!context) return activePrompt;
  const glossary = isCompactAppleFmSystem(settings) ? COMPACT_CONTEXT_GLOSSARY : FULL_CONTEXT_GLOSSARY;
  return `${activePrompt}\n\n${glossary}\n\nAthlete Telemetry Context (JSON):\n${context}`;
}

/**
 * Parses Server-Sent Events (SSE) / OpenAI-compatible streaming responses
 * (used by OpenAI, Groq, Ollama, LM Studio, oMLX, and Apple FM).
 * Falls back cleanly to single JSON extraction if a server ignores `stream: true`.
 */
async function readOpenAICompatibleStream(
  response: Response,
  callbacks: StreamCoachCallbacks,
  providerLabel: string
): Promise<string> {
  const contentType = response.headers.get('content-type') || '';

  if (!response.body || (contentType.includes('application/json') && !contentType.includes('event-stream'))) {
    const data = await response.json();
    const text =
      data?.choices?.[0]?.message?.content ??
      data?.message?.content ??
      data?.response ??
      '';
    if (!text) {
      throw new Error(`${providerLabel} returned an empty or malformed response. Check if the model is loaded.`);
    }
    callbacks.onToken(text, text);
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line || line.startsWith(':')) return;

    const payload = line.startsWith('data:') ? line.slice(5).trim() : line;
    if (!payload || payload === '[DONE]') return;

    let parsed: any;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return;
    }

    if (parsed?.error) {
      const errMsg = typeof parsed.error === 'string'
        ? parsed.error
        : parsed.error.message || JSON.stringify(parsed.error);
      throw new Error(`${providerLabel} Stream Error: ${errMsg}`);
    }

    const delta =
      parsed?.choices?.[0]?.delta?.content ??
      parsed?.choices?.[0]?.text ??
      parsed?.message?.content ??
      '';

    if (delta) {
      fullText += delta;
      callbacks.onToken(delta, fullText);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      processLine(line);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    for (const line of buffer.split(/\r?\n/)) {
      processLine(line);
    }
  }

  if (!fullText) {
    throw new Error(`${providerLabel} returned an empty stream. Check if the model is loaded.`);
  }

  return fullText;
}

/**
 * Handles streaming communication with Cloud-based Gemini
 */
async function callGeminiStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const apiKey =
    settings.geminiApiKey ||
    import.meta.env.VITE_GEMINI_API_KEY ||
    (typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY : undefined) ||
    (globalThis as any).GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('Gemini API key is required. Please set VITE_GEMINI_API_KEY in .env or provide it in Settings.');
  }

  const ai = new GoogleGenAI({ apiKey });

  const contents = messages.map(m => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content }]
  }));

  const responseStream = await ai.models.generateContentStream({
    model: settings.geminiModel || 'gemini-3.8-flash',
    contents,
    config: {
      systemInstruction,
      ...(callbacks.signal ? { abortSignal: callbacks.signal } : {})
    }
  });

  let fullText = '';
  for await (const chunk of responseStream) {
    if (callbacks.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const delta = chunk.text ?? '';
    if (delta) {
      fullText += delta;
      callbacks.onToken(delta, fullText);
    }
  }

  if (!fullText) {
    const fallback = 'The coach is speechless.';
    callbacks.onToken(fallback, fallback);
    return fallback;
  }

  return fullText;
}

/**
 * Handles streaming communication with OpenAI
 */
async function callOpenAIStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const apiKey = settings.openaiApiKey;
  if (!apiKey) throw new Error('OpenAI API key is missing.');

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal: callbacks.signal,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o',
      messages: [
        { role: 'system', content: systemInstruction },
        ...messages.map(m => ({ role: m.role, content: m.content }))
      ],
      temperature: 0.7,
      stream: true
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI Error: ${err}`);
  }

  return readOpenAICompatibleStream(response, callbacks, 'OpenAI');
}

/**
 * Handles streaming communication with Anthropic (SSE)
 */
async function callAnthropicStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const apiKey = settings.anthropicApiKey;
  if (!apiKey) throw new Error('Anthropic API key is missing.');

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: callbacks.signal,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'dangerously-allow-browser': 'true' // In a production browser app, you should proxy this, but for a local/BYOK app it is common
    },
    body: JSON.stringify({
      model: settings.anthropicModel || 'claude-3-5-sonnet-20240620',
      system: systemInstruction,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      max_tokens: 1024,
      temperature: 0.7,
      stream: true
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Anthropic Error: ${err}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!response.body || (contentType.includes('application/json') && !contentType.includes('event-stream'))) {
    const data = await response.json();
    const text = data?.content?.[0]?.text || '';
    if (!text) throw new Error('Anthropic returned an empty response.');
    callbacks.onToken(text, text);
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) return;

    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') return;

    let parsed: any;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return;
    }

    if (parsed?.type === 'error') {
      throw new Error(`Anthropic Error: ${parsed.error?.message || JSON.stringify(parsed.error)}`);
    }

    if (parsed?.type === 'content_block_delta' && parsed?.delta?.type === 'text_delta' && parsed.delta.text) {
      const delta: string = parsed.delta.text;
      fullText += delta;
      callbacks.onToken(delta, fullText);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      processLine(line);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    for (const line of buffer.split(/\r?\n/)) {
      processLine(line);
    }
  }

  if (!fullText) {
    throw new Error('Anthropic returned an empty stream.');
  }

  return fullText;
}

/**
 * Handles streaming communication with Groq (OpenAI-compatible)
 */
async function callGroqStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const apiKey = settings.groqApiKey;
  if (!apiKey) throw new Error('Groq API key is missing.');

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    signal: callbacks.signal,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: settings.groqModel || 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemInstruction },
        ...messages.map(m => ({ role: m.role, content: m.content }))
      ],
      temperature: 0.7,
      stream: true
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Groq Error: ${err}`);
  }

  return readOpenAICompatibleStream(response, callbacks, 'Groq');
}

/**
 * Handles streaming communication with Local OpenAI-compatible APIs (Ollama / LM Studio / oMLX / Apple FM)
 */
async function callLocalAIStream(
  settings: AISettings,
  messages: ChatMessage[],
  systemInstruction: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const provider = settings.provider;
  const rawUrl =
    provider === 'ollama' ? settings.ollamaUrl :
    provider === 'omlx' ? (settings.omlxUrl || 'http://127.0.0.1:8000') :
    provider === 'apple-fm' ? (settings.appleFmUrl || 'http://127.0.0.1:1976') :
    settings.lmStudioUrl;
  const model =
    provider === 'ollama' ? settings.ollamaModel :
    provider === 'omlx' ? (settings.omlxModel || 'mlx-community/gemma-3-4b-it-4bit') :
    provider === 'apple-fm' ? (settings.appleFmModel || 'system') :
    settings.lmStudioModel;
  const hostName =
    provider === 'ollama' ? 'Ollama' :
    provider === 'omlx' ? 'oMLX' :
    provider === 'apple-fm' ? 'Apple FM' :
    'LM Studio';

  const baseUrl = rawUrl.endsWith('/') ? rawUrl.slice(0, -1) : rawUrl;
  const url = `${baseUrl}/v1/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (provider === 'omlx' && settings.omlxApiKey?.trim()) {
    headers['Authorization'] = `Bearer ${settings.omlxApiKey.trim()}`;
  }

  const compactMode = isCompactAppleFmSystem(settings);
  let scopedMessages = compactMode
    ? messages.slice(-4).map(m => ({ role: m.role, content: m.content }))
    : messages.map(m => ({ role: m.role, content: m.content }));

  // Guard Apple FM on-device 4,096-token limit by trimming older turns if cumulative chars grow too large
  if (compactMode) {
    const MAX_COMPACT_INPUT_CHARS = 9000;
    const totalChars = () =>
      systemInstruction.length + scopedMessages.reduce((acc, m) => acc + m.content.length, 0);
    while (scopedMessages.length > 1 && totalChars() > MAX_COMPACT_INPUT_CHARS) {
      scopedMessages = scopedMessages.slice(1);
    }
  }

  const inTauri = isTauriEnvironment();
  const payloadBody = JSON.stringify({
    model: model || 'local-model',
    messages: [
      { role: 'system', content: systemInstruction },
      ...scopedMessages
    ],
    temperature: 0.7,
    stream: true
  });
  const omlxBearerKey = provider === 'omlx' ? settings.omlxApiKey : undefined;

  try {
    let response: Response;
    if (inTauri && isLoopbackHttpUrl(url)) {
      try {
        response = await fetchViaRustLoopback(url, payloadBody, omlxBearerKey, callbacks.signal);
      } catch (rustErr) {
        const rustMsg =
          typeof rustErr === 'string'
            ? rustErr
            : rustErr instanceof Error
            ? rustErr.message
            : '';
        if (rustMsg.toLowerCase().includes('not found')) {
          response = await (tauriFetch as unknown as typeof fetch)(url, {
            method: 'POST',
            signal: callbacks.signal,
            headers,
            body: payloadBody
          });
        } else {
          throw rustErr;
        }
      }
    } else {
      const httpFetch: typeof fetch = inTauri
        ? (tauriFetch as unknown as typeof fetch)
        : fetch;
      response = await httpFetch(url, {
        method: 'POST',
        signal: callbacks.signal,
        headers,
        body: payloadBody
      });
    }

    if (!response.ok) {
      const err = await response.text();
      if (response.status === 403 && !inTauri && err.toLowerCase().includes('cross-site')) {
        throw new Error(
          `${hostName} blocked the browser's cross-site request (HTTP 403). Use the VeloAnalytics macOS Desktop (Tauri) app or route through a local CORS-stripping reverse proxy.`
        );
      }
      throw new Error(`${hostName} error (${response.status}): ${err}`);
    }

    return await readOpenAICompatibleStream(response, callbacks, hostName);
  } catch (err) {
    console.error(`[VeloAnalytics ${hostName}] Raw local coach error:`, err);
    const rawMessage =
      err instanceof Error
        ? err.message
        : typeof err === 'string'
        ? err
        : err && typeof err === 'object' && 'message' in err && typeof (err as any).message === 'string'
        ? (err as any).message
        : (() => {
            try {
              return JSON.stringify(err);
            } catch {
              return String(err);
            }
          })();

    const lowerMsg = rawMessage.toLowerCase();

    if (
      callbacks.signal?.aborted ||
      (err instanceof DOMException && err.name === 'AbortError') ||
      (err instanceof Error && err.name === 'AbortError') ||
      lowerMsg.includes('aborted') ||
      lowerMsg.includes('request cancelled')
    ) {
      throw new DOMException('Aborted', 'AbortError');
    }

    if (compactMode && (lowerMsg.includes('exceeded the model\'s context size') || lowerMsg.includes('context size'))) {
      throw new Error(
        `Apple FM (system) exceeded its 4,096-token on-device limit. Clear the Coach chat, switch to the Local Analyst (8GB) prompt preset, or choose pcc (Apple Cloud) in Settings > Intelligence.`
      );
    }

    if (
      rawMessage.includes('Failed to fetch') ||
      lowerMsg.includes('connection refused') ||
      lowerMsg.includes('error sending request for url')
    ) {
      if (provider === 'apple-fm') {
        throw new Error(
          `Could not connect to Apple FM at ${rawUrl}. Ensure 'fm serve' is running on macOS 27+ (Apple Silicon). (${rawMessage})`
        );
      }
      throw new Error(`Could not connect to ${hostName} at ${rawUrl}. Ensure the server is running and accessible. (${rawMessage})`);
    }

    if (rawMessage && rawMessage !== '[object Object]' && rawMessage !== 'undefined' && rawMessage !== 'null') {
      throw new Error(rawMessage.startsWith(hostName) ? rawMessage : `${hostName}: ${rawMessage}`);
    }

    throw new Error(`An unknown error occurred while talking to ${hostName} at ${url}.`);
  }
}

/**
 * Streaming entry point for Velo Coach across all online and local providers.
 */
export async function streamCoachResponse(
  settings: AISettings,
  messages: ChatMessage[],
  context: string,
  callbacks: StreamCoachCallbacks
): Promise<string> {
  const systemInstruction = buildSystemInstructionWithContext(settings, context);

  try {
    switch (settings.provider) {
      case 'gemini':
        return await callGeminiStream(settings, messages, systemInstruction, callbacks);
      case 'openai':
        return await callOpenAIStream(settings, messages, systemInstruction, callbacks);
      case 'anthropic':
        return await callAnthropicStream(settings, messages, systemInstruction, callbacks);
      case 'groq':
        return await callGroqStream(settings, messages, systemInstruction, callbacks);
      case 'ollama':
      case 'lm-studio':
      case 'omlx':
      case 'apple-fm':
        return await callLocalAIStream(settings, messages, systemInstruction, callbacks);
      default:
        throw new Error(`Unsupported AI provider: ${settings.provider}`);
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    console.error('Coach API Error:', error);
    throw error;
  }
}

/**
 * Convenience non-streaming wrapper preserved for callers expecting a resolved string.
 */
export async function getCoachResponse(
  settings: AISettings,
  messages: ChatMessage[],
  context: string
): Promise<string> {
  return streamCoachResponse(settings, messages, context, {
    onToken: () => {}
  });
}
