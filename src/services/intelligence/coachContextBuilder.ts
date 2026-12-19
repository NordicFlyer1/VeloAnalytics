import { AISettings, ActivitySummary, PMCDataPoint, HistoricalActivity, SleepMetric, HRVMetric, PmcIncludedSports, SportCategory, CyclingDataPoint } from '../../types';
import { calculateVeloReadiness, calculateStandardReadiness } from '../wellnessService';
import { computeQuadrantAnalysis, detectClimbsAdaptive } from '../biomechanicsService';
import {
  DEFAULT_MULTISPORT_COACHING_CONTEXT,
  getStrengthGoalMeta,
  getTrainingPhaseMeta,
} from '../promptPresets';
import { SPORT_CONFIG, normalizeStressSource } from '../sportUtils';
import { buildStrengthCoachAnalysis } from './strengthCoachAnalysis';

/**
 * Returns true when Velo Coach is targeting Apple's on-device Foundation Model (`system`),
 * which enforces a strict 4,096-token transcript limit.
 */
export function isCompactAppleFmSystem(aiSettings?: AISettings | null): boolean {
  if (!aiSettings || aiSettings.provider !== 'apple-fm') return false;
  const model = (aiSettings.appleFmModel || 'system').trim().toLowerCase();
  return model === 'system';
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
