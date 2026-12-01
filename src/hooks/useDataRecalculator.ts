import { useEffect, useRef } from 'react';
import { ActivitySummary, CyclingDataPoint } from '../types';
import { 
  calculateXPower, 
  calculateRI, 
  calculateBikeScore, 
  calculateZones, 
  getZonesFromDefinitions 
} from '../services/metrics';
import {
  DEFAULT_MULTISPORT_THRESHOLDS,
  calculateHRSS,
  calculateImpliedRI,
  calculatePaceLoad,
  calculatePaceZones,
  calculateSRPE,
  normalizeStressSource,
} from '../services/sportUtils';

const DEFAULT_FALLBACK_CP = 250;
const DEFAULT_FALLBACK_WPRIME = 20000;

export const useDataRecalculator = (
  data: CyclingDataPoint[],
  setData: React.Dispatch<React.SetStateAction<CyclingDataPoint[]>>,
  summary: ActivitySummary | null,
  setSummary: React.Dispatch<React.SetStateAction<ActivitySummary | null>>,
  settings: any,
  cpWPrime: any,
  workerCalculateWPrimeBalance: any
) => {
  const {
    cp,
    maxHR,
    powerZoneDefinitions,
    hrZoneDefinitions,
    cpMode,
    manualCP,
    manualWPrime,
    multisportThresholds,
  } = settings;

  const getPointTimeMs = (p?: CyclingDataPoint): number => {
    if (!p || !p.timestamp) return 0;
    return p.timestamp instanceof Date && !isNaN(p.timestamp.getTime()) 
      ? p.timestamp.getTime() 
      : new Date(p.timestamp).getTime() || 0;
  };

  const lastProcessedRef = useRef<{
    startTimeMs: number;
    endTimeMs: number;
    length: number;
    cp: number;
    maxHR: number;
    restingHR: number;
    runPace: number;
    swimCss: number;
    powerZonesKey: string;
    hrZonesKey: string;
    sportCategory: string;
  } | null>(null);

  // Recalculate summary metrics when settings change or new activity loads
  useEffect(() => {
    if (data.length === 0 || !summary) return;

    const startTimeMs = getPointTimeMs(data[0]);
    const endTimeMs = getPointTimeMs(data[data.length - 1]);
    const safeCP = (cp && cp > 0) ? cp : DEFAULT_FALLBACK_CP;
    const safeMaxHR = (maxHR && maxHR > 0) ? maxHR : 190;
    const safeRestingHR = multisportThresholds?.restingHR ?? DEFAULT_MULTISPORT_THRESHOLDS.restingHR;
    const safeRunPace = multisportThresholds?.thresholdRunPaceSecPerKm ?? DEFAULT_MULTISPORT_THRESHOLDS.thresholdRunPaceSecPerKm;
    const safeSwimCss = multisportThresholds?.criticalSwimSpeedSecPer100m ?? DEFAULT_MULTISPORT_THRESHOLDS.criticalSwimSpeedSecPer100m;
    const powerZonesKey = JSON.stringify(powerZoneDefinitions || []);
    const hrZonesKey = JSON.stringify(hrZoneDefinitions || []);
    const sportCat = summary.sportCategory || 'cycling';

    const last = lastProcessedRef.current;
    if (
      last &&
      last.startTimeMs === startTimeMs &&
      last.endTimeMs === endTimeMs &&
      last.length === data.length &&
      last.cp === safeCP &&
      last.maxHR === safeMaxHR &&
      last.restingHR === safeRestingHR &&
      last.runPace === safeRunPace &&
      last.swimCss === safeSwimCss &&
      last.powerZonesKey === powerZonesKey &&
      last.hrZonesKey === hrZonesKey &&
      last.sportCategory === sportCat
    ) {
      return;
    }

    lastProcessedRef.current = {
      startTimeMs,
      endTimeMs,
      length: data.length,
      cp: safeCP,
      maxHR: safeMaxHR,
      restingHR: safeRestingHR,
      runPace: safeRunPace,
      swimCss: safeSwimCss,
      powerZonesKey,
      hrZonesKey,
      sportCategory: sportCat
    };

    const hasRealPower = data.some(p => (p.power || 0) > 0);
    const isCyclingOrPower = sportCat === 'cycling' || hasRealPower;
    const heartRates = data.map(p => p.heartRate || 0).filter(h => h > 0);
    const durationCount = (endTimeMs - startTimeMs) / 1000;
    const safeDuration = Number.isFinite(durationCount) && durationCount > 0 ? durationCount : (summary.duration || 0);
    const hZones = heartRates.length > 0 ? calculateZones(heartRates, getZonesFromDefinitions(hrZoneDefinitions, safeMaxHR)) : undefined;

    if (isCyclingOrPower && hasRealPower) {
      const powers = data.map(p => p.power || 0);
      const xPower = calculateXPower(data);
      const relativeIntensity = xPower !== undefined ? calculateRI(xPower, safeCP) : undefined;
      const bikeScore = (xPower !== undefined && relativeIntensity !== undefined) ? calculateBikeScore(safeDuration, xPower, relativeIntensity, safeCP) : undefined;
      const pZones = calculateZones(powers, getZonesFromDefinitions(powerZoneDefinitions, safeCP));

      setSummary(prev => prev ? ({
        ...prev,
        stressSource: 'bikeScore',
        xPower: xPower !== undefined ? xPower : prev.xPower,
        relativeIntensity: relativeIntensity !== undefined ? relativeIntensity : prev.relativeIntensity,
        bikeScore: bikeScore !== undefined ? bikeScore : prev.bikeScore,
        powerZones: pZones,
        hrZones: hZones
      }) : null);
    } else {
      // Non-cycling / HR-only activity: open-science PaceLoad -> Banister HRSS -> Foster sRPE
      const currentStressSource = normalizeStressSource(summary.stressSource);
      const thresholds = {
        restingHR: safeRestingHR,
        thresholdRunPaceSecPerKm: safeRunPace,
        criticalSwimSpeedSecPer100m: safeSwimCss,
      };
      const isPaceSport = sportCat === 'running' || sportCat === 'hiking' || sportCat === 'swimming' || sportCat === 'rowing';
      const pZones = isPaceSport ? calculatePaceZones(data, sportCat, thresholds) : undefined;

      let nextLoad: number | undefined;
      let nextSource = currentStressSource;

      if (sportCat === 'running' || sportCat === 'swimming') {
        const paceLoad = calculatePaceLoad({
          sportCategory: sportCat,
          points: data,
          durationSec: safeDuration,
          avgSpeedKmh: summary.avgSpeed,
          swimSummary: summary.swimSummary,
          thresholds,
        });
        if (paceLoad !== undefined && paceLoad > 0) {
          nextLoad = paceLoad;
          nextSource = 'paceLoad';
        }
      }

      if (nextLoad === undefined) {
        if (currentStressSource === 'hrss' || heartRates.length > 0 || (summary.avgHeartRate && summary.avgHeartRate > safeRestingHR)) {
          const hrss = calculateHRSS({
            points: heartRates.length >= 2 ? data : undefined,
            durationSec: safeDuration,
            avgHR: summary.avgHeartRate,
            maxHR: safeMaxHR,
            restingHR: safeRestingHR,
          });
          if (hrss !== undefined && hrss > 0) {
            nextLoad = hrss;
            nextSource = 'hrss';
          }
        }
      }

      if (nextLoad === undefined && currentStressSource === 'srpe') {
        nextLoad = calculateSRPE(safeDuration, summary.rpe ?? (sportCat === 'strength' ? 6 : 5));
        nextSource = 'srpe';
      }

      const nextRI = nextLoad !== undefined ? calculateImpliedRI(nextLoad, safeDuration) : summary.relativeIntensity;

      setSummary(prev => prev ? ({
        ...prev,
        stressSource: nextSource,
        bikeScore: nextLoad !== undefined ? nextLoad : prev.bikeScore,
        relativeIntensity: nextRI !== undefined ? nextRI : prev.relativeIntensity,
        paceZones: pZones ?? prev.paceZones,
        hrZones: hZones ?? prev.hrZones
      }) : null);
    }
  }, [
    cp,
    maxHR,
    multisportThresholds?.restingHR,
    multisportThresholds?.thresholdRunPaceSecPerKm,
    multisportThresholds?.criticalSwimSpeedSecPer100m,
    powerZoneDefinitions,
    hrZoneDefinitions,
    data,
    summary?.sportCategory
  ]);

  // Recalculate W' Balance ONLY for cycling or power-equipped sessions
  useEffect(() => {
    if (data.length === 0 || !summary) return;
    const hasRealPower = data.some(p => (p.power || 0) > 0);
    if ((summary.sportCategory && summary.sportCategory !== 'cycling') && !hasRealPower) {
      return;
    }
    if (!hasRealPower) return;

    const calculateNewWBal = async () => {
      let targetCP: number;
      let targetWPrime: number;

      if (cpMode === 'manual') {
        targetCP = (manualCP && manualCP > 0) ? manualCP : (cpWPrime?.cp || DEFAULT_FALLBACK_CP);
        targetWPrime = (manualWPrime && manualWPrime > 0) ? manualWPrime : (cpWPrime?.wPrime || DEFAULT_FALLBACK_WPRIME);
      } else {
        targetCP = cpWPrime?.cp || DEFAULT_FALLBACK_CP;
        targetWPrime = cpWPrime?.wPrime || DEFAULT_FALLBACK_WPRIME;
      }

      try {
        const wBal = await workerCalculateWPrimeBalance(data, targetCP, targetWPrime);
        setData(prev => {
          if (prev.length !== data.length || (getPointTimeMs(prev[0]) !== getPointTimeMs(data[0]))) {
            return prev;
          }
          return prev.map((p, i) => ({
            ...p,
            wPrimeBalance: wBal[i]
          }));
        });
      } catch (err) {
        console.error('Failed to recalculate W\' balance:', err);
      }
    };

    calculateNewWBal();
  }, [cpMode, manualCP, manualWPrime, cpWPrime, data.length, summary?.sportCategory]);
};
