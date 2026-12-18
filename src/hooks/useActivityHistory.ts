import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { subDays, startOfWeek, endOfWeek, startOfMonth, startOfYear, format } from 'date-fns';
import { 
  HistoricalActivity, 
  ActivitySummary, 
  CyclingDataPoint, 
  PMCDataPoint, 
  SportCategory,
  ZoneDistribution,
} from '../types';
import {
  saveActivityData,
  getActivityData,
  deleteActivityData,
  ensureActivityFilename,
  reconstructStoredFile,
} from '../services/storage';
import { processActivityData, ProcessingContext } from '../services/activityProcessor';
import {
  calculateAerobicDecoupling,
  calculateZones,
  getZonesFromDefinitions,
  DEFAULT_POWER_ZONES,
  DEFAULT_HR_ZONES,
} from '../services/metrics';
import { formatLocalDate, getActivitySignature } from '../lib/utils';
import {
  DEFAULT_PMC_INCLUDED_SPORTS,
  DEFAULT_MULTISPORT_THRESHOLDS,
  calculatePaceZones,
  normalizeStressSource,
} from '../services/sportUtils';

interface HistoryHookDeps {
  workers: any;
  settings: any; // Result of useSharedSettings
}

function extractZoneSeconds(zones?: ZoneDistribution[]): number[] | undefined {
  if (!Array.isArray(zones) || zones.length === 0) return undefined;
  return zones.map(z => Math.max(0, Math.round(z.seconds || 0)));
}

async function serializeFileForStorage(file?: File | null): Promise<{
  originalFileBytes?: ArrayBuffer;
  originalFile?: Blob;
  originalFileName?: string;
  originalFileType?: string;
  garminActivityId?: number;
}> {
  if (!file) return {};
  const safeName = ensureActivityFilename(file.name, '.fit');
  const fileType = file.type || (safeName.toLowerCase().endsWith('.csv') ? 'text/csv' : 'application/octet-stream');
  const metaGarminId = (file as any)?.garminActivityId;
  const nameGarminMatch = safeName.match(/_(\d{8,15})\.fit$/i);
  const garminActivityId =
    typeof metaGarminId === 'number' && Number.isFinite(metaGarminId)
      ? metaGarminId
      : nameGarminMatch
        ? Number(nameGarminMatch[1])
        : undefined;

  try {
    const bytes =
      typeof file.arrayBuffer === 'function'
        ? await file.arrayBuffer()
        : await new Response(file).arrayBuffer();
    if (bytes && bytes.byteLength > 0) {
      const cleanBlob = new Blob([bytes], { type: fileType });
      return {
        originalFileBytes: bytes,
        originalFile: cleanBlob,
        originalFileName: safeName,
        originalFileType: fileType,
        garminActivityId,
      };
    }
  } catch (e) {
    console.warn('[Storage] Failed to extract ArrayBuffer from activity file:', e);
  }

  return {
    originalFile: file,
    originalFileName: safeName,
    originalFileType: fileType,
    garminActivityId,
  };
}

export function useActivityHistory({ workers, settings }: HistoryHookDeps) {
  const [history, setHistory] = useState<HistoricalActivity[]>(() => {
    const saved = localStorage.getItem('veloanalytics_history');
    const parsed = saved ? JSON.parse(saved) : [];
    // Migration & Deduplication: Ensure every activity has a bikeId and eliminate duplicate activities
    const seenSigs = new Set<string>();
    const deduplicated: HistoricalActivity[] = [];

    for (const h of parsed) {
      const sig = getActivitySignature(h);
      if (!seenSigs.has(sig)) {
        seenSigs.add(sig);
        deduplicated.push({
          ...h,
          sportCategory: h.sportCategory || 'cycling',
          stressSource: h.stressSource ? normalizeStressSource(h.stressSource) : undefined,
          bikeId: h.bikeId || 'default-bike'
        });
      }
    }
    return deduplicated;
  });

  const [data, setData] = useState<CyclingDataPoint[]>([]);
  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [estimatedCp, setEstimatedCp] = useState<number | null>(null);
  const [cpWPrime, setCpWPrime] = useState<{ cp: number; wPrime: number } | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [currentActivityId, setCurrentActivityId] = useState<string | null>(null);
  
  const [pmcData, setPmcData] = useState<PMCDataPoint[]>([]);
  const [isCalculatingPmc, setIsCalculatingPmc] = useState(false);
  const [pmcDateRange, setPmcDateRange] = useState<'all' | '1year' | '6months' | '3months' | '6weeks'>('all');
  const [pmcFocus, setPmcFocus] = useState<string | null>(null);
  const [pmcSportFilter, setPmcSportFilter] = useState<'included' | SportCategory>('included');

  const [trainingLoadRange, setTrainingLoadRange] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');
  const [volumeTrendsRange, setVolumeTrendsRange] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');
  const [bikeScoreSummaryView, setBikeScoreSummaryView] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');

  const isActivityInLoadScope = useCallback((h: HistoricalActivity): boolean => {
    const sport: SportCategory = h.sportCategory || 'cycling';
    if (pmcSportFilter === 'included') {
      const map = settings.pmcIncludedSports || DEFAULT_PMC_INCLUDED_SPORTS;
      return map[sport] !== false;
    }
    return sport === pmcSportFilter;
  }, [pmcSportFilter, settings.pmcIncludedSports]);

  // Sync history to localStorage (stripped version)
  useEffect(() => {
    try {
      const strippedHistory = history.map(({ fullSummary, fullData, originalFile, ...rest }) => rest);
      localStorage.setItem('veloanalytics_history', JSON.stringify(strippedHistory));
    } catch (e) {
      console.error('Failed to save history to localStorage:', e);
    }
  }, [history]);

  // One-time lazy backfill of zone second summaries & pace metrics from IndexedDB for legacy history entries
  const checkedZoneBackfillIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const candidates = historyRef.current.filter(
      (h) =>
        !checkedZoneBackfillIdsRef.current.has(h.id) &&
        h.powerZoneSeconds === undefined &&
        h.hrZoneSeconds === undefined &&
        h.paceZoneSeconds === undefined &&
        (h.duration || 0) >= 60 &&
        h.sportCategory !== 'strength'
    );
    if (candidates.length === 0) return;

    let cancelled = false;

    (async () => {
      const patches = new Map<string, Partial<HistoricalActivity>>();
      const powerDefs = settings.powerZoneDefinitions || DEFAULT_POWER_ZONES;
      const hrDefs = settings.hrZoneDefinitions || DEFAULT_HR_ZONES;
      const thresholds = settings.multisportThresholds || DEFAULT_MULTISPORT_THRESHOLDS;
      const fallbackMaxHR = settings.maxHR && settings.maxHR > 40 ? settings.maxHR : 190;

      for (let idx = 0; idx < candidates.length; idx++) {
        if (cancelled) return;
        const item = candidates[idx];
        try {
          const stored = await getActivityData(item.id);
          if (cancelled) return;

          const s = stored?.fullSummary as ActivitySummary | undefined;
          const pts = Array.isArray(stored?.fullData) ? (stored.fullData as CyclingDataPoint[]) : null;
          const sport = (item.sportCategory || s?.sportCategory || 'cycling') as SportCategory;

          let powerZoneSeconds = extractZoneSeconds(s?.powerZones);
          let hrZoneSeconds = extractZoneSeconds(s?.hrZones);
          let paceZoneSeconds = extractZoneSeconds(s?.paceZones);

          // Fallback to computing zones from raw telemetry points if older IndexedDB summary lacks precomputed zones
          if (pts && pts.length > 0) {
            if (!powerZoneSeconds && (sport === 'cycling' || pts.some(p => (p.power || 0) > 0))) {
              const powers = pts.map(p => p.power || 0);
              if (powers.some(p => p > 0)) {
                const effCp = item.cp && item.cp > 0 ? item.cp : (settings.cp && settings.cp > 0 ? settings.cp : 250);
                powerZoneSeconds = extractZoneSeconds(calculateZones(powers, getZonesFromDefinitions(powerDefs, effCp)));
              }
            }
            if (!hrZoneSeconds) {
              const hrs = pts.map(p => p.heartRate || 0).filter(h => h > 0);
              if (hrs.length > 0) {
                hrZoneSeconds = extractZoneSeconds(calculateZones(hrs, getZonesFromDefinitions(hrDefs, fallbackMaxHR)));
              }
            }
            if (!paceZoneSeconds && (sport === 'running' || sport === 'swimming')) {
              paceZoneSeconds = extractZoneSeconds(calculatePaceZones(pts, sport, thresholds));
            }
          }

          const paceEF = s?.paceEF;
          const paceDecoupling = s?.paceDecoupling;
          if (
            powerZoneSeconds ||
            hrZoneSeconds ||
            paceZoneSeconds ||
            paceEF !== undefined ||
            paceDecoupling !== undefined
          ) {
            patches.set(item.id, {
              ...(powerZoneSeconds ? { powerZoneSeconds } : {}),
              ...(hrZoneSeconds ? { hrZoneSeconds } : {}),
              ...(paceZoneSeconds ? { paceZoneSeconds } : {}),
              ...(paceEF !== undefined ? { paceEF } : {}),
              ...(paceDecoupling !== undefined ? { paceDecoupling } : {}),
            });
          }

          checkedZoneBackfillIdsRef.current.add(item.id);
        } catch {
          // Ignore individual row read failures
          checkedZoneBackfillIdsRef.current.add(item.id);
        }

        // Yield periodically so large libraries stay responsive during one-time backfill
        if ((idx + 1) % 8 === 0) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }

      if (!cancelled && patches.size > 0) {
        setHistory((prev) =>
          prev.map((h) => {
            const patch = patches.get(h.id);
            return patch ? { ...h, ...patch } : h;
          })
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [history.length]);

  // PMC Calculation logic
  useEffect(() => {
    if (history.length === 0) {
      setPmcData([]);
      return;
    }

    const filteredForPmc = history.filter(isActivityInLoadScope);
    if (filteredForPmc.length === 0) {
      setPmcData([]);
      return;
    }

    const calculatePmcAsync = async () => {
      setIsCalculatingPmc(true);
      try {
        const sortedHistory = [...filteredForPmc].sort((a, b) => a.date.localeCompare(b.date));
        const historyData = sortedHistory.map(h => ({ 
          date: h.date, 
          bikeScore: Number.isFinite(h.bikeScore) ? h.bikeScore : 0,
          relativeIntensity: Number.isFinite(h.relativeIntensity) 
            ? h.relativeIntensity 
            : (h.xPower && h.cp && h.cp > 0 ? Number((h.xPower / h.cp).toFixed(2)) : undefined)
        }));
        
        let allData = await workers.calculatePMC(historyData);
        
        if (pmcDateRange !== 'all') {
          const now = new Date();
          let filterDate: Date | null = null;
          if (pmcDateRange === '6weeks') filterDate = subDays(now, 42);
          else if (pmcDateRange === '3months') filterDate = subDays(now, 90);
          else if (pmcDateRange === '6months') filterDate = subDays(now, 180);
          else if (pmcDateRange === '1year') filterDate = subDays(now, 365);

          if (filterDate) {
            const filterStr = formatLocalDate(filterDate);
            allData = allData.filter(d => d.date >= filterStr);
          }
        }
        
        setPmcData(allData);
      } catch (err) {
        console.error('Failed to calculate PMC in worker:', err);
      } finally {
        setIsCalculatingPmc(false);
      }
    };

    calculatePmcAsync();
  }, [history, pmcDateRange, isActivityInLoadScope, workers.calculatePMC]);

  const currentPMC = useMemo(() => {
    if (pmcData.length === 0) return null;
    const todayStr = formatLocalDate(new Date());
    // Find the point for today, or the last one before today if today isn't there, or just the last one if all are in the past
    const todayPoint = pmcData.find(d => d.date === todayStr);
    if (todayPoint) return todayPoint;
    
    const historicalPoints = pmcData.filter(d => !d.isPredictive);
    if (historicalPoints.length > 0) return historicalPoints[historicalPoints.length - 1];
    
    return pmcData[pmcData.length - 1];
  }, [pmcData]);

  const predictedPMC = useMemo(() => {
    if (pmcData.length === 0) return null;
    return pmcData[pmcData.length - 1];
  }, [pmcData]);

  // Stats and Curves (strictly cycling or native power activities)
  const allTimeBestCurve = useMemo(() => {
    if (history.length === 0) return [];
    const powerActivities = history.filter(h => (h.sportCategory || 'cycling') === 'cycling' || (h.avgPower || 0) > 0);
    const durations = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600];
    return durations.map(d => {
      let maxPower = 0;
      powerActivities.forEach(h => {
        const curve = h.powerCurve || h.fullSummary?.powerCurve;
        const point = curve?.find(p => p.duration === d);
        if (point && point.power > maxPower) maxPower = point.power;
      });
      const labelMap: Record<number, string> = {
        1: '1s', 2: '2s', 5: '5s', 10: '10s', 20: '20s', 30: '30s', 
        60: '1m', 120: '2m', 300: '5m', 600: '10m', 1200: '20m', 
        1800: '30m', 3600: '60m'
      };
      return { duration: d, power: maxPower, label: labelMap[d] || `${d}s` };
    }).filter(p => p.power > 0);
  }, [history]);

  const rolling90DayBestCurve = useMemo(() => {
    if (history.length === 0) return [];
    const ninetyDaysAgoStr = formatLocalDate(subDays(new Date(), 90));
    const recentHistory = history.filter(h => h.date >= ninetyDaysAgoStr && ((h.sportCategory || 'cycling') === 'cycling' || (h.avgPower || 0) > 0));
    
    const durations = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600];
    return durations.map(d => {
      let maxPower = 0;
      recentHistory.forEach(h => {
        const curve = h.powerCurve || h.fullSummary?.powerCurve;
        const point = curve?.find(p => p.duration === d);
        if (point && point.power > maxPower) maxPower = point.power;
      });
      const labelMap: Record<number, string> = {
        1: '1s', 2: '2s', 5: '5s', 10: '10s', 20: '20s', 30: '30s', 
        60: '1m', 120: '2m', 300: '5m', 600: '10m', 1200: '20m', 
        1800: '30m', 3600: '60m'
      };
      return { duration: d, power: maxPower, label: labelMap[d] || `${d}s` };
    }).filter(p => p.power > 0);
  }, [history]);

  const summarizeLoadBucket = (label: string, bucketActivities: HistoricalActivity[]) => {
    const sumSport = (s: SportCategory) =>
      Math.round(
        bucketActivities
          .filter(a => (a.sportCategory || 'cycling') === s)
          .reduce((sum, a) => sum + (Number.isFinite(a.bikeScore) ? a.bikeScore : 0), 0) * 10
      ) / 10;

    return {
      label,
      bikeScore: Math.round(bucketActivities.reduce((sum, a) => sum + (Number.isFinite(a.bikeScore) ? a.bikeScore : 0), 0) * 10) / 10,
      cyclingStress: sumSport('cycling'),
      runningStress: sumSport('running'),
      swimmingStress: sumSport('swimming'),
      strengthStress: sumSport('strength'),
      rowingStress: sumSport('rowing'),
      hikingStress: sumSport('hiking'),
      skiingStress: sumSport('skiing'),
      otherStress: sumSport('other'),
      work: bucketActivities.reduce((sum, a) => sum + (Number.isFinite(a.work) ? a.work! : (Number.isFinite(a.avgPower) ? (a.avgPower || 0) * (a.duration / 1000) : 0)), 0),
      duration: bucketActivities.reduce((sum, a) => sum + (Number.isFinite(a.duration) ? a.duration : 0), 0)
    };
  };

  const trainingLoadData = useMemo(() => {
    const scoped = history.filter(isActivityInLoadScope);
    if (scoped.length === 0) return [];
    const now = new Date();
    const data: any[] = [];
    
    if (trainingLoadRange === 'weekly') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - (i * 7));
        const weekStart = startOfWeek(d, { weekStartsOn: 1 });
        const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
        const weekStartStr = formatLocalDate(weekStart);
        const weekEndStr = formatLocalDate(weekEnd);
        const weekActivities = scoped.filter(h => h.date >= weekStartStr && h.date <= weekEndStr);
        data.push(summarizeLoadBucket(`W${format(weekStart, 'w')}`, weekActivities));
      }
    } else if (trainingLoadRange === 'monthly') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthPrefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const monthActivities = scoped.filter(h => h.date.startsWith(monthPrefix));
        data.push(summarizeLoadBucket(format(d, 'MMM'), monthActivities));
      }
    } else {
      for (let i = 4; i >= 0; i--) {
        const year = now.getFullYear() - i;
        const yearPrefix = `${year}-`;
        const yearActivities = scoped.filter(h => h.date.startsWith(yearPrefix));
        data.push(summarizeLoadBucket(year.toString(), yearActivities));
      }
    }
    return data;
  }, [history, trainingLoadRange, isActivityInLoadScope]);

  const volumeTrendsData = useMemo(() => {
    const scoped = history.filter(isActivityInLoadScope);
    if (scoped.length === 0) return [];
    const now = new Date();
    const data: any[] = [];
    
    if (volumeTrendsRange === 'weekly') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - (i * 7));
        const weekStart = startOfWeek(d, { weekStartsOn: 1 });
        const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
        const weekStartStr = formatLocalDate(weekStart);
        const weekEndStr = formatLocalDate(weekEnd);
        const weekActivities = scoped.filter(h => h.date >= weekStartStr && h.date <= weekEndStr);
        data.push({
          label: `W${format(weekStart, 'w')}`,
          distance: weekActivities.reduce((sum, a) => sum + (a.distance || 0), 0),
          duration: weekActivities.reduce((sum, a) => sum + (a.duration || 0), 0),
          elevation: weekActivities.reduce((sum, a) => sum + (a.totalAscent || 0), 0)
        });
      }
    } else if (volumeTrendsRange === 'monthly') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthPrefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const monthActivities = scoped.filter(h => h.date.startsWith(monthPrefix));
        data.push({
          label: format(d, 'MMM'),
          distance: monthActivities.reduce((sum, a) => sum + (a.distance || 0), 0),
          duration: monthActivities.reduce((sum, a) => sum + (a.duration || 0), 0),
          elevation: monthActivities.reduce((sum, a) => sum + (a.totalAscent || 0), 0)
        });
      }
    } else {
      for (let i = 4; i >= 0; i--) {
        const year = now.getFullYear() - i;
        const yearPrefix = `${year}-`;
        const yearActivities = scoped.filter(h => h.date.startsWith(yearPrefix));
        data.push({
          label: year.toString(),
          distance: yearActivities.reduce((sum, a) => sum + (a.distance || 0), 0),
          duration: yearActivities.reduce((sum, a) => sum + (a.duration || 0), 0),
          elevation: yearActivities.reduce((sum, a) => sum + (a.totalAscent || 0), 0)
        });
      }
    }
    return data;
  }, [history, volumeTrendsRange, isActivityInLoadScope]);

  const bikeScoreSummaryData = useMemo(() => {
    const scoped = history.filter(isActivityInLoadScope);
    if (scoped.length === 0) return [];
    const sortedHistory = [...scoped].sort((a, b) => a.date.localeCompare(b.date));
    const summary: Record<string, { date: Date, bikeScore: number, label: string }> = {};

    sortedHistory.forEach(h => {
      const [y, m, d] = h.date.split('-').map(Number);
      const date = new Date(y, (m || 1) - 1, d || 1);
      let key = '';
      let label = '';
      let startOfPeriod: Date;

      if (bikeScoreSummaryView === 'weekly') {
        startOfPeriod = startOfWeek(date, { weekStartsOn: 1 });
        key = format(startOfPeriod, 'yyyy-ww');
        label = `Wk ${format(startOfPeriod, 'ww, yyyy')}`;
      } else if (bikeScoreSummaryView === 'monthly') {
        startOfPeriod = startOfMonth(date);
        key = format(startOfPeriod, 'yyyy-MM');
        label = format(startOfPeriod, 'MMM yyyy');
      } else {
        startOfPeriod = startOfYear(date);
        key = format(startOfPeriod, 'yyyy');
        label = format(startOfPeriod, 'yyyy');
      }

      if (!summary[key]) {
        summary[key] = { date: startOfPeriod, bikeScore: 0, label };
      }
      const score = Number.isFinite(h.bikeScore) ? h.bikeScore : 0;
      summary[key].bikeScore += score;
    });
    return Object.values(summary).sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [history, bikeScoreSummaryView, isActivityInLoadScope]);

  // Handlers
  const pendingActivitiesRef = useRef<HistoricalActivity[]>([]);
  const batchDebounceTimerRef = useRef<any>(null);

  const flushHistoryBuffer = useCallback(() => {
    if (batchDebounceTimerRef.current) {
      clearTimeout(batchDebounceTimerRef.current);
      batchDebounceTimerRef.current = null;
    }
    if (pendingActivitiesRef.current.length > 0) {
      const itemsToCommit = [...pendingActivitiesRef.current];
      pendingActivitiesRef.current = [];
      setHistory(prev => {
        const updated = [...prev];
        for (const item of itemsToCommit) {
          const itemSig = getActivitySignature(item);
          const existingIdx = updated.findIndex(p => p.id === item.id || getActivitySignature(p) === itemSig);
          if (existingIdx >= 0) {
            updated[existingIdx] = item;
          } else {
            updated.push(item);
          }
        }
        return updated;
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (batchDebounceTimerRef.current) {
        clearTimeout(batchDebounceTimerRef.current);
      }
    };
  }, []);

  const historyRef = useRef<HistoricalActivity[]>(history);
  historyRef.current = history;

  const addToHistory = useCallback(async (
    activitySummary?: ActivitySummary, 
    activityData?: CyclingDataPoint[], 
    file?: File,
    options?: { debounceCommit?: boolean }
  ) => {
    const target = activitySummary || summary;
    const targetData = activityData || data;
    const targetFile = file || originalFile;
    
    if (!target || !target.startTime) return null;
    const startDate = target.startTime instanceof Date ? target.startTime : new Date(target.startTime);
    if (isNaN(startDate.getTime())) return null;
    const dateStr = formatLocalDate(startDate);

    const filePayload = await serializeFileForStorage(targetFile);
    const resolvedFileName = filePayload.originalFileName || targetFile?.name;
    const resolvedGarminId = filePayload.garminActivityId;

    const targetSig = getActivitySignature({
      startTime: startDate,
      fullSummary: target,
      duration: target.duration,
      distance: target.distance,
      avgPower: target.avgPower,
      originalFileName: resolvedFileName,
      garminActivityId: resolvedGarminId
    });

    // Check if an activity for this ride already exists in history or pending buffer
    const existingInHistory = historyRef.current.find(h => getActivitySignature(h) === targetSig);
    const existingInPendingIdx = pendingActivitiesRef.current.findIndex(h => getActivitySignature(h) === targetSig);

    const id = existingInHistory?.id || (existingInPendingIdx >= 0 ? pendingActivitiesRef.current[existingInPendingIdx].id : `${dateStr}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
    
    const finalFileName = resolvedFileName || existingInHistory?.originalFileName;
    const finalGarminId = resolvedGarminId ?? existingInHistory?.garminActivityId;

    const newActivity: HistoricalActivity = {
      id,
      date: dateStr,
      startTime: startDate.toISOString(),
      name: target.name,
      sportCategory: target.sportCategory || 'cycling',
      subSport: target.subSport,
      source: target.source || (finalGarminId ? 'garmin' : 'fit'),
      stressSource: target.stressSource ? normalizeStressSource(target.stressSource) : undefined,
      rpe: target.rpe,
      calories: target.calories,
      bikeId: (target.sportCategory || 'cycling') === 'cycling' ? settings.activeBikeId : undefined,
      bikeScore: target.bikeScore || 0,
      duration: target.duration,
      distance: target.distance,
      avgPower: target.avgPower,
      maxPower: target.maxPower,
      xPower: target.xPower,
      relativeIntensity: target.relativeIntensity,
      avgHeartRate: target.avgHeartRate,
      maxHeartRate: target.maxHeartRate,
      avgCadence: target.avgCadence,
      maxCadence: target.maxCadence,
      avgSpeed: target.avgSpeed,
      avgPaceSecPerKm: target.avgPaceSecPerKm,
      totalAscent: target.totalAscent,
      work: target.work,
      aerobicDecoupling: target.aerobicDecoupling,
      paceEF: target.paceEF,
      paceDecoupling: target.paceDecoupling,
      powerZoneSeconds: extractZoneSeconds(target.powerZones),
      hrZoneSeconds: extractZoneSeconds(target.hrZones),
      paceZoneSeconds: extractZoneSeconds(target.paceZones),
      totalVolumeKg: target.strengthSummary?.totalVolumeKg,
      totalSets: target.strengthSummary?.activeSets,
      totalReps: target.strengthSummary?.totalReps,
      avgSwolf: target.swimSummary?.avgSwolf,
      cp: settings.cp,
      powerCurve: target.powerCurve,
      fullSummary: target,
      // Keep in-memory history state lightweight (IndexedDB holds fullData & originalFileBytes)
      fullData: undefined,
      originalFile: undefined,
      originalFileName: finalFileName,
      garminActivityId: finalGarminId
    };

    try {
      let persistedFilePayload = filePayload;
      if (!persistedFilePayload.originalFileBytes && !persistedFilePayload.originalFile) {
        const existingStored = await getActivityData(id);
        if (existingStored) {
          persistedFilePayload = {
            originalFileBytes: existingStored.originalFileBytes,
            originalFile: existingStored.originalFile,
            originalFileName: existingStored.originalFileName || finalFileName,
            originalFileType: existingStored.originalFileType,
            garminActivityId: existingStored.garminActivityId ?? finalGarminId,
          };
        }
      }

      await saveActivityData(id, { 
        fullSummary: target, 
        fullData: targetData,
        ...persistedFilePayload,
      });
    } catch (e) {
      console.error('Failed to save activity data to IndexedDB:', e);
    }

    if (options?.debounceCommit) {
      // Buffer item and debounce commit to avoid 50x recalculation storms
      if (existingInPendingIdx >= 0) {
        pendingActivitiesRef.current[existingInPendingIdx] = newActivity;
      } else {
        pendingActivitiesRef.current.push(newActivity);
      }
      if (batchDebounceTimerRef.current) {
        clearTimeout(batchDebounceTimerRef.current);
      }
      batchDebounceTimerRef.current = setTimeout(() => {
        flushHistoryBuffer();
      }, 2500);
    } else {
      setHistory(prev => {
        const idx = prev.findIndex(h => h.id === id || getActivitySignature(h) === targetSig);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = newActivity;
          return updated;
        }
        return [...prev, newActivity];
      });
    }

    return id;
  }, [summary, data, originalFile, settings.cp, settings.activeBikeId, flushHistoryBuffer]);

  const addBatchToHistory = useCallback(async (
    items: Array<{ summary: ActivitySummary; data: CyclingDataPoint[]; file?: File }>
  ): Promise<string[]> => {
    if (!items || items.length === 0) return [];
    const ids: string[] = [];
    const batchEntries: Array<{
      id: string;
      sig: string;
      activity: HistoricalActivity;
      storagePayload: any;
    }> = [];

    const workingSigs = new Map<string, string>();
    for (const h of historyRef.current) {
      workingSigs.set(getActivitySignature(h), h.id);
    }

    for (const item of items) {
      const target = item.summary;
      const targetData = item.data;
      const targetFile = item.file;
      if (!target || !target.startTime) continue;
      const startDate = target.startTime instanceof Date ? target.startTime : new Date(target.startTime);
      if (isNaN(startDate.getTime())) continue;

      const dateStr = formatLocalDate(startDate);
      const filePayload = await serializeFileForStorage(targetFile);
      const resolvedFileName = filePayload.originalFileName || targetFile?.name;
      const resolvedGarminId = filePayload.garminActivityId;

      const targetSig = getActivitySignature({
        startTime: startDate,
        fullSummary: target,
        duration: target.duration,
        distance: target.distance,
        avgPower: target.avgPower,
        originalFileName: resolvedFileName,
        garminActivityId: resolvedGarminId
      });

      const existingId = workingSigs.get(targetSig);
      const id = existingId || `${dateStr}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      workingSigs.set(targetSig, id);
      ids.push(id);

      const newActivity: HistoricalActivity = {
        id,
        date: dateStr,
        startTime: startDate.toISOString(),
        name: target.name,
        sportCategory: target.sportCategory || 'cycling',
        subSport: target.subSport,
        source: target.source || (resolvedGarminId ? 'garmin' : 'fit'),
        stressSource: target.stressSource ? normalizeStressSource(target.stressSource) : undefined,
        rpe: target.rpe,
        calories: target.calories,
        bikeId: (target.sportCategory || 'cycling') === 'cycling' ? settings.activeBikeId : undefined,
        bikeScore: target.bikeScore || 0,
        duration: target.duration,
        distance: target.distance,
        avgPower: target.avgPower,
        maxPower: target.maxPower,
        xPower: target.xPower,
        relativeIntensity: target.relativeIntensity,
        avgHeartRate: target.avgHeartRate,
        maxHeartRate: target.maxHeartRate,
        avgCadence: target.avgCadence,
        maxCadence: target.maxCadence,
        avgSpeed: target.avgSpeed,
        avgPaceSecPerKm: target.avgPaceSecPerKm,
        totalAscent: target.totalAscent,
        work: target.work,
        aerobicDecoupling: target.aerobicDecoupling,
        paceEF: target.paceEF,
        paceDecoupling: target.paceDecoupling,
        powerZoneSeconds: extractZoneSeconds(target.powerZones),
        hrZoneSeconds: extractZoneSeconds(target.hrZones),
        paceZoneSeconds: extractZoneSeconds(target.paceZones),
        totalVolumeKg: target.strengthSummary?.totalVolumeKg,
        totalSets: target.strengthSummary?.activeSets,
        totalReps: target.strengthSummary?.totalReps,
        avgSwolf: target.swimSummary?.avgSwolf,
        cp: settings.cp,
        powerCurve: target.powerCurve,
        fullSummary: target,
        fullData: undefined,
        originalFile: undefined,
        originalFileName: resolvedFileName,
        garminActivityId: resolvedGarminId
      };

      batchEntries.push({
        id,
        sig: targetSig,
        activity: newActivity,
        storagePayload: {
          fullSummary: target,
          fullData: targetData,
          ...filePayload,
        }
      });
    }

    await Promise.all(
      batchEntries.map(entry =>
        saveActivityData(entry.id, entry.storagePayload).catch(e =>
          console.error('Failed to save batch activity data to IndexedDB:', e)
        )
      )
    );

    if (batchEntries.length > 0) {
      setHistory(prev => {
        const updated = [...prev];
        for (const entry of batchEntries) {
          const existingIdx = updated.findIndex(
            h => h.id === entry.id || getActivitySignature(h) === entry.sig
          );
          if (existingIdx >= 0) {
            updated[existingIdx] = entry.activity;
          } else {
            updated.push(entry.activity);
          }
        }
        return updated;
      });
    }

    return ids;
  }, [settings.cp, settings.activeBikeId]);

  const loadFromHistory = useCallback(async (id: string) => {
    let activity = history.find(h => h.id === id);
    let stored: any = null;

    try {
      stored = await getActivityData(id);
    } catch (e) {
      console.error('Failed to fetch activity data from IndexedDB:', e);
    }

    // Direct hydration even if item was just uploaded and in pending buffer
    if (!activity && stored?.fullSummary) {
      const summaryDate = stored.fullSummary.startTime instanceof Date 
        ? stored.fullSummary.startTime 
        : new Date(stored.fullSummary.startTime);
      activity = {
        id,
        date: formatLocalDate(summaryDate),
        name: stored.fullSummary.name,
        bikeId: settings.activeBikeId,
        bikeScore: stored.fullSummary.bikeScore || 0,
        duration: stored.fullSummary.duration,
        distance: stored.fullSummary.distance,
        avgPower: stored.fullSummary.avgPower,
        maxPower: stored.fullSummary.maxPower,
        xPower: stored.fullSummary.xPower,
        relativeIntensity: stored.fullSummary.relativeIntensity,
        avgHeartRate: stored.fullSummary.avgHeartRate,
        maxHeartRate: stored.fullSummary.maxHeartRate,
        avgCadence: stored.fullSummary.avgCadence,
        maxCadence: stored.fullSummary.maxCadence,
        avgSpeed: stored.fullSummary.avgSpeed,
        totalAscent: stored.fullSummary.totalAscent,
        work: stored.fullSummary.work,
        aerobicDecoupling: stored.fullSummary.aerobicDecoupling,
        paceEF: stored.fullSummary.paceEF,
        paceDecoupling: stored.fullSummary.paceDecoupling,
        powerZoneSeconds: extractZoneSeconds(stored.fullSummary.powerZones),
        hrZoneSeconds: extractZoneSeconds(stored.fullSummary.hrZones),
        paceZoneSeconds: extractZoneSeconds(stored.fullSummary.paceZones),
        cp: settings.cp,
        powerCurve: stored.fullSummary.powerCurve,
        fullSummary: stored.fullSummary,
        fullData: undefined,
        originalFile: undefined,
        originalFileName: stored.originalFileName
      };
    }

    if (!activity && !stored) return false;

    let fullSummary = activity?.fullSummary || stored?.fullSummary;
    let fullData = activity?.fullData || stored?.fullData;
    let originalFileBlob = activity?.originalFile || stored?.originalFile;
    let originalFileName = activity?.originalFileName || stored?.originalFileName;

    if (fullSummary && fullData) {
      const restoredSummary: ActivitySummary = {
        ...fullSummary!,
        ...(fullSummary!.stressSource ? { stressSource: normalizeStressSource(fullSummary!.stressSource) } : {}),
        startTime: new Date(fullSummary!.startTime),
        laps: fullSummary!.laps?.map(l => ({ ...l, startTime: new Date(l.startTime) }))
      };
      const restoredData = fullData.map(p => ({ ...p, timestamp: new Date(p.timestamp) }));

      let cpWPrimeResult: { cp: number; wPrime: number } | null = null;
      let readySummary: ActivitySummary = restoredSummary;

      // FAST PATH: If summary was already processed and has metrics/powerCurve or non-cycling stressSource,
      // hydrate immediately without re-running heavy power curve & W' simulations.
      const hasPrecomputedMetrics =
        (Array.isArray(readySummary.powerCurve) && readySummary.powerCurve.length > 0) ||
        readySummary.stressSource !== undefined ||
        (readySummary.sportCategory && readySummary.sportCategory !== 'cycling');

      if (!hasPrecomputedMetrics && restoredData.length > 0) {
        // Fallback only if activity was saved with incomplete summary data
        const ctx: ProcessingContext = {
          cp: settings.cp,
          maxHR: settings.maxHR,
          restingHR: settings.multisportThresholds?.restingHR,
          thresholdRunPaceSecPerKm: settings.multisportThresholds?.thresholdRunPaceSecPerKm,
          criticalSwimSpeedSecPer100m: settings.multisportThresholds?.criticalSwimSpeedSecPer100m,
          manualCP: settings.manualCP,
          manualWPrime: settings.manualWPrime,
          cpMode: settings.cpMode,
          userWeight: settings.userWeight,
          weightUnit: settings.weightUnit,
          bikeWeight: settings.bikeWeight,
          enableVirtualPower: settings.enableVirtualPower,
          ridingPosition: settings.ridingPosition,
          surfaceType: settings.surfaceType,
          powerZoneDefinitions: settings.powerZoneDefinitions,
          hrZoneDefinitions: settings.hrZoneDefinitions,
          sportCategory: readySummary.sportCategory,
          subSport: readySummary.subSport,
          source: readySummary.source,
          workerCalculatePowerCurve: workers.calculatePowerCurve,
          workerEstimateCPWPrime: workers.estimateCPWPrime,
          workerCalculateWPrimeBalance: workers.calculateWPrimeBalance
        };
        const processed = await processActivityData(restoredData, restoredSummary.name, ctx, restoredSummary.laps);
        cpWPrimeResult = processed.cpWPrimeResult;
        readySummary = processed.summary;
      } else if (activity.cp && (readySummary.sportCategory || 'cycling') === 'cycling') {
        cpWPrimeResult = { cp: activity.cp, wPrime: settings.manualWPrime || 20000 };
      }

      if (readySummary.aerobicDecoupling === undefined && (readySummary.sportCategory || 'cycling') === 'cycling') {
        readySummary.aerobicDecoupling = calculateAerobicDecoupling(restoredData);
      }

      const loadedPowerZones = extractZoneSeconds(readySummary.powerZones);
      const loadedHrZones = extractZoneSeconds(readySummary.hrZones);
      const loadedPaceZones = extractZoneSeconds(readySummary.paceZones);
      if (
        activity &&
        ((loadedPowerZones && !activity.powerZoneSeconds) ||
          (loadedHrZones && !activity.hrZoneSeconds) ||
          (loadedPaceZones && !activity.paceZoneSeconds) ||
          (readySummary.paceEF !== undefined && activity.paceEF === undefined) ||
          (readySummary.paceDecoupling !== undefined && activity.paceDecoupling === undefined))
      ) {
        setHistory(prev =>
          prev.map(h =>
            h.id === id
              ? {
                  ...h,
                  ...(loadedPowerZones ? { powerZoneSeconds: loadedPowerZones } : {}),
                  ...(loadedHrZones ? { hrZoneSeconds: loadedHrZones } : {}),
                  ...(loadedPaceZones ? { paceZoneSeconds: loadedPaceZones } : {}),
                  ...(readySummary.paceEF !== undefined ? { paceEF: readySummary.paceEF } : {}),
                  ...(readySummary.paceDecoupling !== undefined ? { paceDecoupling: readySummary.paceDecoupling } : {}),
                }
              : h
          )
        );
      }

      setCurrentActivityId(id);
      setSummary(readySummary);
      setData(restoredData);
      setCpWPrime(cpWPrimeResult);
      setEstimatedCp(cpWPrimeResult?.cp ? Math.round(cpWPrimeResult.cp) : (activity.cp ? Math.round(activity.cp) : null));
      
      const reconstructedFile = await reconstructStoredFile(
        stored || {
          originalFile: originalFileBlob,
          originalFileName,
        },
        restoredSummary.name
      );
      setOriginalFile(reconstructedFile);
      return true;
    }
    return false;
  }, [history, settings, workers, processActivityData]);

  const removeFromHistory = useCallback(async (id: string) => {
    setHistory(prev => prev.filter(h => h.id !== id));
    try {
      await deleteActivityData(id);
    } catch (e) {
      console.error('Failed to delete activity data from IndexedDB:', e);
    }
  }, []);

  const removeMultipleFromHistory = useCallback(async (ids: string[]) => {
    setHistory(prev => prev.filter(h => !ids.includes(h.id)));
    try {
      for (const id of ids) {
        await deleteActivityData(id);
      }
    } catch (e) {
      console.error('Failed to delete multiple activity data from IndexedDB:', e);
    }
  }, []);

  const updateActivityName = useCallback((id: string, newName: string) => {
    setHistory(prev => prev.map(h => {
      if (h.id === id) {
        const updated = { ...h, name: newName };
        if (updated.fullSummary) updated.fullSummary = { ...updated.fullSummary, name: newName };
        return updated;
      }
      return h;
    }));
    if (currentActivityId === id && summary) {
      setSummary(prev => prev ? { ...prev, name: newName } : null);
    }
  }, [currentActivityId, summary]);

  const updateActivityBike = useCallback((id: string, bikeId: string) => {
    setHistory(prev => prev.map(h => {
      if (h.id === id) {
        return { ...h, bikeId };
      }
      return h;
    }));
  }, []);

  const addManualActivity = useCallback(async (
    activitySummary: ActivitySummary,
    points: CyclingDataPoint[]
  ): Promise<string> => {
    const startDate = activitySummary.startTime instanceof Date
      ? activitySummary.startTime
      : new Date(activitySummary.startTime);
    const dateStr = formatLocalDate(startDate);
    const id = `manual-${dateStr}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const entry: HistoricalActivity = {
      id,
      date: dateStr,
      startTime: startDate.toISOString(),
      name: activitySummary.name,
      sportCategory: activitySummary.sportCategory || 'strength',
      subSport: activitySummary.subSport,
      source: 'manual',
      stressSource: activitySummary.stressSource ? normalizeStressSource(activitySummary.stressSource) : undefined,
      rpe: activitySummary.rpe,
      calories: activitySummary.calories,
      bikeId: activitySummary.sportCategory === 'cycling' ? settings.activeBikeId : undefined,
      bikeScore: activitySummary.bikeScore || 0,
      duration: activitySummary.duration,
      distance: activitySummary.distance,
      avgHeartRate: activitySummary.avgHeartRate,
      maxHeartRate: activitySummary.maxHeartRate,
      avgPaceSecPerKm: activitySummary.avgPaceSecPerKm,
      totalVolumeKg: activitySummary.strengthSummary?.totalVolumeKg,
      totalSets: activitySummary.strengthSummary?.activeSets,
      totalReps: activitySummary.strengthSummary?.totalReps,
      avgSwolf: activitySummary.swimSummary?.avgSwolf,
      fullSummary: activitySummary,
      fullData: undefined,
      originalFile: undefined,
    };

    try {
      await saveActivityData(id, {
        fullSummary: activitySummary,
        fullData: points,
      });
    } catch (e) {
      console.error('Failed to persist manual activity:', e);
    }

    setHistory(prev => [...prev, entry]);
    setCurrentActivityId(id);
    setSummary(activitySummary);
    setData(points);
    setCpWPrime(null);
    setEstimatedCp(null);
    setOriginalFile(null);

    return id;
  }, [settings.activeBikeId]);

  const updateActivitySummary = useCallback(async (
    id: string,
    updatedSummary: ActivitySummary
  ) => {
    if (currentActivityId === id) {
      setSummary(updatedSummary);
    }

    setHistory(prev => prev.map(h => {
      if (h.id !== id) return h;
      return {
        ...h,
        name: updatedSummary.name,
        bikeScore: updatedSummary.bikeScore ?? h.bikeScore,
        stressSource: updatedSummary.stressSource ? normalizeStressSource(updatedSummary.stressSource) : h.stressSource,
        rpe: updatedSummary.rpe,
        calories: updatedSummary.calories,
        totalVolumeKg: updatedSummary.strengthSummary?.totalVolumeKg,
        totalSets: updatedSummary.strengthSummary?.activeSets,
        totalReps: updatedSummary.strengthSummary?.totalReps,
        avgSwolf: updatedSummary.swimSummary?.avgSwolf,
        paceEF: updatedSummary.paceEF ?? h.paceEF,
        paceDecoupling: updatedSummary.paceDecoupling ?? h.paceDecoupling,
        powerZoneSeconds: extractZoneSeconds(updatedSummary.powerZones) ?? h.powerZoneSeconds,
        hrZoneSeconds: extractZoneSeconds(updatedSummary.hrZones) ?? h.hrZoneSeconds,
        paceZoneSeconds: extractZoneSeconds(updatedSummary.paceZones) ?? h.paceZoneSeconds,
        fullSummary: updatedSummary,
      };
    }));

    try {
      const existing = await getActivityData(id);
      await saveActivityData(id, {
        ...(existing || {}),
        fullSummary: updatedSummary,
        fullData: existing?.fullData || data,
      });
    } catch (e) {
      console.error('Failed to persist updated activity summary:', e);
    }
  }, [currentActivityId, data]);

  return {
    history, setHistory,
    data, setData,
    summary, setSummary,
    estimatedCp, setEstimatedCp,
    cpWPrime, setCpWPrime,
    originalFile, setOriginalFile,
    currentActivityId, setCurrentActivityId,
    
    pmcData, setPmcData,
    isCalculatingPmc,
    pmcDateRange, setPmcDateRange,
    pmcFocus, setPmcFocus,
    pmcSportFilter, setPmcSportFilter,
    currentPMC,
    predictedPMC,

    trainingLoadRange, setTrainingLoadRange,
    volumeTrendsRange, setVolumeTrendsRange,
    bikeScoreSummaryView, setBikeScoreSummaryView,
    
    trainingLoadData,
    volumeTrendsData,
    bikeScoreSummaryData,
    allTimeBestCurve,
    rolling90DayBestCurve,
    
    addToHistory,
    addBatchToHistory,
    addManualActivity,
    flushHistoryBuffer,
    loadFromHistory,
    removeFromHistory,
    removeMultipleFromHistory,
    updateActivityName,
    updateActivityBike,
    updateActivitySummary
  };
}
