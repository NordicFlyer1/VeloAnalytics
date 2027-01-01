import React from 'react';
import { motion } from 'motion/react';
import { 
  Timer, 
  Zap, 
  Activity, 
  Heart, 
  Navigation, 
  Clock, 
  BarChart3, 
  TrendingUp, 
  Thermometer,
  Bike,
  ChevronDown,
  Moon,
  RefreshCw,
  AlertTriangle,
  Dumbbell,
  Waves,
  Footprints,
  Flame,
  Gauge,
  Snowflake
} from 'lucide-react';
import { cn, formatDuration, formatLocalDate } from '../../lib/utils';
import { 
  ActivitySummary, 
  PMCDataPoint, 
  HistoricalActivity, 
  Equipment,
  SleepMetric,
  HRVMetric,
  AISettings
} from '../../types';
import { calculateVeloReadiness, calculateStandardReadiness } from '../../services/wellnessService';
import { SPORT_CONFIG, formatPace, normalizeStressSource } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface SummaryCardsProps {
  summary: ActivitySummary;
  data: any[];
  currentPMC: PMCDataPoint | null;
  pmcData?: PMCDataPoint[];
  history: HistoricalActivity[];
  userWeight?: number | null;
  weightUnit?: 'kg' | 'lbs';
  equipment: Equipment[];
  currentActivityId: string | null;
  updateActivityBike: (id: string, bikeId: string) => void;
  sleepData?: SleepMetric[];
  hrvData?: HRVMetric[];
  aiSettings?: AISettings;
  isFullscreen?: boolean;
}

export const SummaryCards = React.memo(({ 
  summary, 
  data, 
  currentPMC, 
  pmcData = [],
  history,
  userWeight,
  weightUnit,
  equipment,
  currentActivityId,
  updateActivityBike,
  sleepData = [],
  hrvData = [],
  aiSettings,
  isFullscreen = false
}: SummaryCardsProps) => {
  const currentActivityInHistory = currentActivityId ? history.find(h => h.id === currentActivityId) : null;
  const activityBikeId = currentActivityInHistory?.bikeId || (history.length > 0 ? history[0].bikeId : null);
  const activeBike = equipment.find(b => b.id === activityBikeId) || equipment[0];

  const sportCategory = summary.sportCategory || 'cycling';
  const sportMeta = SPORT_CONFIG[sportCategory] || SPORT_CONFIG.other;
  const isCycling = sportCategory === 'cycling';
  const isStrength = sportCategory === 'strength';
  const isSwimming = sportCategory === 'swimming';
  const isRunningOrHiking = sportCategory === 'running' || sportCategory === 'hiking';
  const isSkiing = sportCategory === 'skiing';
  const isRowing = sportCategory === 'rowing';
  const hasPower = isCycling || ((summary.avgPower || 0) > 0 && !isStrength);

  const normalizedStressSource = normalizeStressSource(summary.stressSource);
  const stressUnitLabel = normalizedStressSource === 'hrss'
    ? 'HRSS'
    : normalizedStressSource === 'srpe'
      ? 'SRPE'
      : normalizedStressSource === 'paceLoad'
        ? 'PACELOAD'
        : 'BIKESCORE';

  const stressFooterLabel = normalizedStressSource === 'hrss'
    ? 'BANISTER HRR TRIMP'
    : normalizedStressSource === 'srpe'
      ? (summary.rpe ? `FOSTER RPE ${summary.rpe}/10` : 'FOSTER SESSION RPE')
      : `RI: ${(summary.relativeIntensity || 0).toFixed(2)}`;

  const latestSleep = React.useMemo(() => {
    if (sleepData.length === 0) return null;
    
    // Sort descending by date to get most recent first
    const sorted = [...sleepData].sort((a, b) => b.date.localeCompare(a.date));
    
    // Always return absolute latest record for trend-based summary
    return sorted[0];
  }, [sleepData]);

  const latestHRV = React.useMemo(() => {
    if (!latestSleep || hrvData.length === 0) return null;
    
    // Align with the latest sleep date to match trend chart calculation logic
    return hrvData.find(h => h.date === latestSleep.date) || null;
  }, [hrvData, latestSleep]);

  const latestPMC = React.useMemo(() => {
    if (!latestSleep) return currentPMC;
    
    // Align with the latest sleep date
    const onDate = pmcData.find(p => p.date === latestSleep.date);
    if (onDate) return onDate;

    if (pmcData.length === 0) return currentPMC;
    
    // Filter out predictive points to find the latest "real" state in history as fallback
    const realPoints = pmcData.filter(p => !p.isPredictive);
    if (realPoints.length > 0) {
      return [...realPoints].sort((a, b) => b.date.localeCompare(a.date))[0];
    }
    
    return currentPMC;
  }, [pmcData, currentPMC, latestSleep]);

  const standardReadiness = React.useMemo(() => {
    if (!latestSleep) return null;
    if (latestSleep.readinessScore && latestSleep.readinessScore > 0) return latestSleep.readinessScore;
    return calculateStandardReadiness(
      latestSleep,
      latestHRV || null,
      latestPMC?.sb || 0
    );
  }, [latestSleep, latestHRV, latestPMC]);

  const veloReadiness = React.useMemo(() => {
    if (!aiSettings?.useExperimentalReadiness || !latestSleep || !latestPMC) return null;
    return calculateVeloReadiness(
      latestSleep, 
      latestHRV || null, 
      latestPMC.sb, 
      latestPMC.sts,
      latestPMC.bikeScore || 0
    );
  }, [aiSettings?.useExperimentalReadiness, latestSleep, latestHRV, latestPMC]);

  const ef = React.useMemo(() => {
    if (!hasPower || !summary.xPower || !summary.avgHeartRate || summary.avgHeartRate === 0) return null;
    return (summary.xPower / summary.avgHeartRate).toFixed(2);
  }, [hasPower, summary.xPower, summary.avgHeartRate]);

  const displayTonnage = React.useMemo(() => {
    const kg = summary.strengthSummary?.totalVolumeKg || 0;
    return weightUnit === 'lbs' ? Math.round(kg * 2.20462) : Math.round(kg);
  }, [summary.strengthSummary?.totalVolumeKg, weightUnit]);

  const swimPace100m = summary.swimSummary?.avgPaceSecPer100m
    || (summary.avgPaceSecPerKm ? summary.avgPaceSecPerKm / 10 : undefined);

  return (
    <div className="@container relative -mx-4 px-4 overflow-x-auto hide-scrollbar sm:mx-0 sm:px-0 sm:overflow-visible">
      <div
        className={cn(
          'flex flex-nowrap @sm:grid pb-4 @sm:pb-0',
          isFullscreen
            ? 'gap-4 sm:gap-5 @sm:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-4'
            : 'gap-3 @xl:gap-3.5 @sm:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-5'
        )}
      >
        
        {/* Equipment Profile Card (Cycling only) */}
        {isCycling && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[200px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Equipment used</span>
              <Bike className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: activeBike?.color || '#f97316' }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="relative group">
                <select 
                  value={activeBike?.id || ''}
                  onChange={(e) => currentActivityId && updateActivityBike(currentActivityId, e.target.value)}
                  className="w-full bg-transparent text-base sm:text-lg md:text-xl font-bold tracking-tight appearance-none cursor-pointer focus:outline-none pr-8 truncate"
                >
                  {equipment.map(bike => (
                    <option key={bike.id} value={bike.id} className="bg-app-card text-app-text text-sm">{bike.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 text-app-muted pointer-events-none group-hover:text-app-text transition-colors" />
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              {activeBike?.bikeWeight} KG • {activeBike?.ridingPosition} • {activeBike?.surfaceType}
            </div>
          </div>
        )}

        {/* Duration Card */}
        <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
          <div className="flex justify-between items-start mb-2 sm:mb-4">
            <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">
              {isCycling ? 'Duration & Work' : isStrength ? 'Duration & Effort' : 'Duration'}
            </span>
            <Timer className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: sportMeta.color }} />
          </div>
          <div className="flex-1 flex flex-col justify-center">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{formatDuration(summary.duration)}</span>
            </div>
          </div>
          <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
            {isCycling
              ? `Work: ${Math.round((summary.avgPower || 0) * summary.duration / 1000)} KJ`
              : isStrength
                ? `${summary.rpe ? `RPE: ${summary.rpe}/10 • ` : ''}${sportMeta.shortLabel}`
                : `${sportMeta.shortLabel}${summary.calories ? ` • ${Math.round(summary.calories)} KCAL` : ''}`}
          </div>
        </div>

        {/* Strength Specific KPI Cards */}
        {isStrength && (
          <>
            <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[180px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
              <div className="flex justify-between items-start mb-2 sm:mb-4">
                <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Total Tonnage</span>
                <Dumbbell className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.strengthTonnage.hex }} />
              </div>
              <div className="flex-1 flex flex-col justify-center">
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>
                    {displayTonnage.toLocaleString()}
                  </span>
                  <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">
                    {weightUnit === 'lbs' ? 'LBS' : 'KG'}
                  </span>
                </div>
              </div>
              <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
                {summary.strengthSummary?.exercises?.length || 0} EXERCISES
              </div>
            </div>

            <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
              <div className="flex justify-between items-start mb-2 sm:mb-4">
                <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Sets & Reps</span>
                <BarChart3 className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.strengthSets.hex }} />
              </div>
              <div className="flex-1 flex flex-col justify-center">
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>
                    {summary.strengthSummary?.activeSets || 0}
                  </span>
                  <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">SETS</span>
                </div>
              </div>
              <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
                TOTAL REPS: {summary.strengthSummary?.totalReps || 0}
              </div>
            </div>
          </>
        )}

        {/* Power Card (Cycling or sports with native power) */}
        {hasPower && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[200px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Power Metrics</span>
              <Zap className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.power.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{Math.round(summary.xPower || 0)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">W xPower</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-4 flex flex-wrap items-start sm:items-center gap-x-2 sm:gap-x-6 gap-y-1 text-[10px] text-app-muted font-bold uppercase tracking-widest justify-start">
              <div className="flex flex-col sm:flex-row gap-0.5 sm:gap-3">
                <span>AVG: {Math.round(summary.avgPower || 0)}W</span>
                <span>MAX: {Math.round(summary.maxPower || 0)}W</span>
              </div>
              {isCycling && data.some(p => p.leftRightBalance !== undefined) && (
                <div>
                  <span>L/R: {(() => {
                    if (summary.cyclingDynamics?.avgLeftBalance !== undefined && summary.cyclingDynamics?.avgRightBalance !== undefined) {
                      return `${summary.cyclingDynamics.avgLeftBalance.toFixed(0)}/${summary.cyclingDynamics.avgRightBalance.toFixed(0)}`;
                    }
                    const balances = data.filter(p => p.leftRightBalance !== undefined).map(p => p.leftRightBalance!);
                    if (balances.length === 0) return '50/50';
                    const avgRight = balances.reduce((a, b) => a + b, 0) / balances.length;
                    return `${Math.round(100 - avgRight)}/${Math.round(avgRight)}`;
                  })()}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Training Stress Card (Universal) */}
        <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
          <div className="flex justify-between items-start mb-2 sm:mb-4">
            <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Training Load</span>
            <Activity className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.trainingStress.hex }} />
          </div>
          <div className="flex-1 flex flex-col justify-center">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{Math.round(summary.bikeScore || 0)}</span>
              <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">{stressUnitLabel}</span>
            </div>
          </div>
          <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
            {stressFooterLabel}
          </div>
        </div>

        {/* Heart Rate Card */}
        {(isCycling || (summary.avgHeartRate || 0) > 0) && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Heart Rate</span>
              <Heart className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.heartRate.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{Math.round(summary.avgHeartRate || 0)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">BPM</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              MAX: {Math.round(summary.maxHeartRate || 0)} BPM
            </div>
          </div>
        )}

        {/* Calories Card (Strength or non-cycling when calories present) */}
        {isStrength && (summary.calories || 0) > 0 && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Calories</span>
              <Flame className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.calories.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{Math.round(summary.calories || 0)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">KCAL</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              ACTIVE METABOLIC
            </div>
          </div>
        )}

        {ef && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Efficiency Factor</span>
              <Activity className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.efficiencyFactor.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{ef}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">EF</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              XPOWER BY HEART RATE
            </div>
          </div>
        )}

        {/* Distance & Elevation Card */}
        {!isStrength && (isCycling || summary.distance > 0) && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">
                {isSwimming ? 'Swim Distance' : 'Distance & Elevation'}
              </span>
              {isSwimming ? (
                <Waves className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.distance.hex }} />
              ) : isSkiing ? (
                <Snowflake className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.distance.hex }} />
              ) : isRunningOrHiking ? (
                <Footprints className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.distance.hex }} />
              ) : (
                <Navigation className="w-3 h-3 sm:w-4 sm:h-4 rotate-45" style={{ color: METRIC_COLORS.distance.hex }} />
              )}
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                {isSwimming && summary.distance < 2000 ? (
                  <>
                    <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{Math.round(summary.distance)}</span>
                    <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">M</span>
                  </>
                ) : (
                  <>
                    <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{(summary.distance / 1000).toFixed(isRunningOrHiking || isSwimming || isSkiing ? 2 : 1)}</span>
                    <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">KM</span>
                  </>
                )}
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              {isSwimming
                ? (summary.swimSummary?.activeLengths
                    ? `${summary.swimSummary.activeLengths} LENGTHS${summary.swimSummary.poolLengthM ? ` • ${summary.swimSummary.poolLengthM}M POOL` : ''}`
                    : 'OPEN WATER / SWIM')
                : `ASCENT: ${Math.round(summary.totalAscent || 0)} M`}
            </div>
          </div>
        )}

        {/* Pace or Speed Card */}
        {isSwimming && swimPace100m ? (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Avg Swim Pace</span>
              <Gauge className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.pace.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{formatPace(swimPace100m)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">MIN/100M</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              {summary.swimSummary?.avgSwolf ? `SWOLF: ${summary.swimSummary.avgSwolf}` : `AVG: ${(summary.avgSpeed || 0).toFixed(1)} KM/H`}
            </div>
          </div>
        ) : (isRunningOrHiking || isSkiing) && summary.avgPaceSecPerKm ? (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Avg Pace</span>
              <Gauge className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.pace.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{formatPace(summary.avgPaceSecPerKm)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">MIN/KM</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              {isSkiing
                ? `SPEED: ${(summary.avgSpeed || 0).toFixed(1)} KM/H${summary.bestPaceSecPerKm ? ` • BEST: ${formatPace(summary.bestPaceSecPerKm)}` : ''}`
                : summary.bestPaceSecPerKm
                  ? `BEST: ${formatPace(summary.bestPaceSecPerKm)} MIN/KM`
                  : `SPEED: ${(summary.avgSpeed || 0).toFixed(1)} KM/H`}
            </div>
          </div>
        ) : isRowing && summary.avgPaceSecPerKm ? (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Avg 500M Split</span>
              <Gauge className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.pace.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{formatPace(summary.avgPaceSecPerKm / 2)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">MIN/500M</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              MAX: {(summary.maxSpeed || 0).toFixed(1)} KM/H
            </div>
          </div>
        ) : !isStrength && (isCycling || (summary.avgSpeed || 0) > 0) ? (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Speed</span>
              <Clock className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.speed.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{(summary.avgSpeed || 0).toFixed(1)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">KM/H</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              MAX: {(summary.maxSpeed || 0).toFixed(1)} KM/H
            </div>
          </div>
        ) : null}

        {/* Cadence / Stroke Rate Card */}
        {!isStrength && (isCycling || (summary.avgCadence || 0) > 0) && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">
                {isSwimming || isRowing ? 'Stroke Rate' : 'Cadence'}
              </span>
              <BarChart3 className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.cadence.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{Math.round(summary.avgCadence || 0)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">
                  {isCycling ? 'RPM' : 'SPM'}
                </span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              MAX: {Math.round(summary.maxCadence || 0)} {isCycling ? 'RPM' : 'SPM'}
            </div>
          </div>
        )}

        {/* Pace EF for Running/Rowing/Hiking */}
        {!hasPower && summary.paceEF !== undefined && summary.paceEF > 0 && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Pace Efficiency</span>
              <Activity className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.paceEfficiency.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{summary.paceEF.toFixed(2)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">EF</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              SPEED BY HEART RATE
            </div>
          </div>
        )}

        {/* Aerobic / Pace Decoupling */}
        {(summary.aerobicDecoupling !== undefined || summary.paceDecoupling !== undefined) && !isStrength && (
          (() => {
            const dec = summary.aerobicDecoupling !== undefined ? summary.aerobicDecoupling : (summary.paceDecoupling || 0);
            const isPaceDec = summary.aerobicDecoupling === undefined && summary.paceDecoupling !== undefined;
            return (
              <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
                <div className="flex justify-between items-start mb-2 sm:mb-4">
                  <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">
                    {isPaceDec ? 'Pace Decoupling' : 'Aerobic Decoupling'}
                  </span>
                  <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.decoupling.hex }} />
                </div>
                <div className="flex-1 flex flex-col justify-center">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span className={cn(
                      "font-light tracking-tighter tabular-nums",
                      isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl",
                      dec < 5 ? "text-green-600 dark:text-green-500" :
                      dec < 10 ? "text-orange-600 dark:text-orange-500" : "text-red-600 dark:text-red-500"
                    )}>
                      {dec.toFixed(1)}
                    </span>
                    <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">%</span>
                  </div>
                </div>
                <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
                  {isPaceDec ? 'PA:HR' : 'PW:HR'} • {dec < 5 ? "GOOD" : dec < 10 ? "MODERATE" : "HIGH"}
                </div>
              </div>
            );
          })()
        )}

        {summary.avgTemperature !== undefined && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Temperature</span>
              <Thermometer className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.temperature.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter tabular-nums", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}>{Math.round(summary.avgTemperature || 0)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">°C</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              AVG AMBIENT
            </div>
          </div>
        )}
        
        {history.length > 0 && currentPMC && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Performance (PMC)</span>
              <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.fitnessLts.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")} style={{ color: METRIC_COLORS.fitnessLts.hex }}>{Math.round(currentPMC.lts || 0)}</span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest">FITNESS</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              SB: {Math.round(currentPMC.sb || 0)}
            </div>
          </div>
        )}
        {latestSleep && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[160px] sm:min-w-0", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">Sleep Trends</span>
              <Moon className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.sleepQuality.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className={cn("font-light tracking-tighter", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")} style={{ color: METRIC_COLORS.sleepQuality.hex }}>{latestSleep.score}</span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              DUR: {Math.floor(latestSleep.duration / 60)}h {latestSleep.duration % 60}m • {latestSleep.quality.toUpperCase()}
            </div>
          </div>
        )}

        {(latestHRV || latestSleep) && (
          <div className={cn("bg-app-bg border border-app-border rounded-2xl hover:bg-app-card/80 transition-colors h-full flex flex-col min-w-[200px] sm:min-w-0 relative group", isFullscreen ? "p-5 sm:p-6 min-h-[168px] sm:min-h-[188px]" : "p-3.5 sm:p-4 min-h-[132px] sm:min-h-[144px]")}>
            <div className="flex justify-between items-start mb-2 sm:mb-4">
              <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold">
                Recovery Status
              </span>
              <RefreshCw className="w-3 h-3 sm:w-4 sm:h-4" style={{ color: METRIC_COLORS.hrv.hex }} />
            </div>
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span
                  className={cn("font-light tracking-tighter", isFullscreen ? "text-3xl sm:text-4xl xl:text-5xl" : "text-2xl sm:text-3xl md:text-4xl")}
                  style={{ color: veloReadiness ? METRIC_COLORS.veloReadiness.hex : METRIC_COLORS.standardReadiness.hex }}
                >
                  {veloReadiness ? veloReadiness.score : (standardReadiness || '--')}
                </span>
                <span className="text-[10px] sm:text-xs text-app-muted font-bold uppercase tracking-widest flex items-center gap-1">
                  {veloReadiness ? "VELO-READINESS" : "READINESS"}
                </span>
              </div>
            </div>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-app-muted font-bold uppercase tracking-widest">
              {latestHRV && (
                <div className="flex flex-wrap items-center gap-1">
                  HRV {latestHRV.overnightHRV} MS ({latestHRV.baselineMin}-{latestHRV.baselineMax})
                </div>
              )}
              {veloReadiness && veloReadiness.penalties.length > 0 && (
                <div className="flex items-center gap-1 text-red-500">
                  <AlertTriangle className="w-2.5 h-2.5 animate-pulse" />
                  STRESS
                </div>
              )}
            </div>

            {/* Velo Details Dropdown (Desktop Only View) */}
            {veloReadiness && (
              <div className="absolute top-[calc(100%+8px)] left-0 xl:left-auto xl:right-0 mb-2 p-4 bg-slate-900 border border-white/10 rounded-2xl w-64 shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity z-50 pointer-events-none backdrop-blur-xl">
                <h4 className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: METRIC_COLORS.veloReadiness.hex }}>Velo Readiness Factors</h4>
                <div className="space-y-1.5 mb-3">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-400">Sleep (35%)</span>
                    <span className="font-bold text-slate-100">{veloReadiness.contributors.sleep}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-400">Recovery (25%)</span>
                    <span className="font-bold text-slate-100">{veloReadiness.contributors.recovery}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-400">HRV (20%)</span>
                    <span className="font-bold text-slate-100">{veloReadiness.contributors.hrv}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-400">Load/SB (20%)</span>
                    <span className="font-bold text-slate-100">{veloReadiness.contributors.load}</span>
                  </div>
                </div>
                {veloReadiness.penalties.length > 0 && (
                  <div className="border-t border-white/5 pt-2">
                    <h5 className="text-[9px] font-bold uppercase text-red-400 mb-1">Capped by deficit:</h5>
                    <div className="space-y-1">
                      {veloReadiness.penalties.map(p => (
                        <div key={p} className="text-[9px] text-red-300 flex items-center gap-1">
                          <AlertTriangle className="w-2.5 h-2.5" />
                          {p}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

SummaryCards.displayName = 'SummaryCards';
