import React, { useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sunrise,
  Sparkle,
  RefreshCw,
  Image,
  Moon,
  HeartPulse,
  Gauge,
  Activity,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Layers,
} from 'lucide-react';
import {
  AISettings,
  HRVMetric,
  HistoricalActivity,
  PMCDataPoint,
  PmcIncludedSports,
  SleepMetric,
  SportCategory,
} from '../../types';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import {
  calculateStandardReadiness,
  calculateVeloReadiness,
  safeFormatDate,
} from '../../services/wellnessService';
import { exportComponentAsImage } from '../../lib/chartExport';
import { cn } from '../../lib/utils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface MorningBriefingCardProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  history: HistoricalActivity[];
  pmcData: PMCDataPoint[];
  currentPMC: PMCDataPoint | null;
  sleepData: SleepMetric[];
  hrvData: HRVMetric[];
  aiSettings: AISettings;
  pmcIncludedSports?: PmcIncludedSports;
  onAskCoachForBriefing?: () => void;
  onOpenGarminSync?: () => void;
}

interface ReadinessTier {
  label: string;
  guidance: string;
  badgeClass: string;
  dotClass: string;
  icon: React.ElementType;
}

function getReadinessTier(score: number): ReadinessTier {
  if (score >= 80) {
    return {
      label: 'Green Light',
      guidance: 'High physiological readiness — cleared for key intervals, race efforts, or progressive overload.',
      badgeClass: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
      dotClass: 'bg-emerald-500',
      icon: CheckCircle2,
    };
  }
  if (score >= 60) {
    return {
      label: 'Steady State',
      guidance: 'Moderate readiness — ideal for aerobic endurance (Z2), tempo work, or controlled skill volume.',
      badgeClass: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/30',
      dotClass: 'bg-cyan-500',
      icon: Activity,
    };
  }
  if (score >= 40) {
    return {
      label: 'Caution',
      guidance: 'Suppressed recovery signals — bias toward low-intensity Z1/Z2 recovery or reduced volume today.',
      badgeClass: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
      dotClass: 'bg-amber-500',
      icon: AlertTriangle,
    };
  }
  return {
    label: 'Red Flag',
    guidance: 'Acute fatigue or sleep/HRV suppression — prioritize complete rest, mobility, and sleep restoration.',
    badgeClass: 'bg-red-500/10 text-red-500 border-red-500/30',
    dotClass: 'bg-red-500',
    icon: ShieldAlert,
  };
}

function formatMinutesAsHours(mins: number): string {
  if (!mins || mins <= 0) return '--';
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `${h}H ${String(m).padStart(2, '0')}M`;
}

export const MorningBriefingCard: React.FC<MorningBriefingCardProps> = ({
  isExpanded,
  setIsExpanded,
  history,
  pmcData,
  currentPMC,
  sleepData,
  hrvData,
  aiSettings,
  pmcIncludedSports,
  onAskCoachForBriefing,
  onOpenGarminSync,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);

  const exportActions: ExportAction[] = [
    {
      label: 'Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_MorningBriefing_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      },
    },
  ];

  const briefing = useMemo(() => {
    const sortedSleep = [...sleepData].sort((a, b) => b.date.localeCompare(a.date));
    const sortedHRV = [...hrvData].sort((a, b) => b.date.localeCompare(a.date));

    const latestSleep = sortedSleep[0] || null;
    const alignedHRV = latestSleep
      ? hrvData.find((h) => h.date === latestSleep.date) || sortedHRV[0] || null
      : sortedHRV[0] || null;

    // Align PMC to latest sleep date, else latest non-predictive point
    let latestPMC: PMCDataPoint | null = null;
    if (latestSleep) {
      latestPMC = pmcData.find((p) => p.date === latestSleep.date) || null;
    }
    if (!latestPMC && pmcData.length > 0) {
      const realPoints = pmcData.filter((p) => !p.isPredictive);
      if (realPoints.length > 0) {
        latestPMC = [...realPoints].sort((a, b) => b.date.localeCompare(a.date))[0];
      }
    }
    if (!latestPMC) {
      latestPMC = currentPMC;
    }

    const isVrsMode = Boolean(aiSettings?.useExperimentalReadiness);
    let readinessScore: number | null = null;
    let readinessSourceLabel = isVrsMode ? 'Velo Readiness (VRS)' : 'Standard Readiness';
    let vrsPenalties: string[] = [];

    if (latestSleep) {
      if (isVrsMode) {
        const vrs = calculateVeloReadiness(
          latestSleep,
          alignedHRV,
          latestPMC?.sb || 0,
          latestPMC?.sts || 0,
          latestPMC?.bikeScore || 0
        );
        readinessScore = vrs.score;
        vrsPenalties = vrs.penalties;
      } else if (latestSleep.readinessScore && latestSleep.readinessScore > 0) {
        readinessScore = latestSleep.readinessScore;
        readinessSourceLabel = 'Garmin Readiness';
      } else {
        readinessScore = calculateStandardReadiness(
          latestSleep,
          alignedHRV,
          latestPMC?.sb || 0
        );
        readinessSourceLabel = 'Standard 5-Pillar';
      }
    }

    const tier = readinessScore !== null ? getReadinessTier(readinessScore) : null;

    // 7D Sleep & HRV Baselines
    const sleepWindow7d = sortedSleep.slice(0, 7).filter((s) => s.duration > 0);
    const avgSleepDuration7d =
      sleepWindow7d.length > 0
        ? Math.round(sleepWindow7d.reduce((acc, s) => acc + s.duration, 0) / sleepWindow7d.length)
        : null;

    const rhrWindow7d = sortedSleep.slice(0, 7).filter((s) => s.restingHeartRate > 0);
    const avgRhr7d =
      rhrWindow7d.length > 0
        ? Math.round(rhrWindow7d.reduce((acc, s) => acc + s.restingHeartRate, 0) / rhrWindow7d.length)
        : null;

    const hrvWindow7d = sortedHRV.slice(0, 7).filter((h) => h.overnightHRV > 0);
    const avgHrv7d =
      hrvWindow7d.length > 0
        ? Math.round(hrvWindow7d.reduce((acc, h) => acc + h.overnightHRV, 0) / hrvWindow7d.length)
        : null;

    // PMC & ACWR
    const lts = latestPMC?.lts ?? 0;
    const sts = latestPMC?.sts ?? 0;
    const sb = latestPMC?.sb ?? 0;
    const acwr = lts > 0 ? sts / lts : null;

    // Trailing 7D Training Load & Time-in-Zone Polarization
    const nowMs = Date.now();
    const sevenDaysAgoMs = nowMs - 7 * 86400000;
    const sortedHistory = [...history].sort((a, b) => b.date.localeCompare(a.date));

    let sessions7d = 0;
    let durationSec7d = 0;
    let stress7d = 0;

    const powerBins7d: number[] = [];
    const hrBins7d: number[] = [];
    const paceBins7d: number[] = [];

    const addBins = (target: number[], src?: number[]) => {
      if (!src || src.length === 0) return;
      for (let i = 0; i < src.length; i++) {
        target[i] = (target[i] || 0) + (src[i] || 0);
      }
    };

    for (const act of sortedHistory) {
      if (!act?.date && !act?.startTime) continue;
      const actTime = act.startTime
        ? new Date(act.startTime).getTime()
        : new Date(`${act.date}T12:00:00`).getTime();
      if (isNaN(actTime) || actTime < sevenDaysAgoMs) continue;

      const sport = (act.sportCategory || 'cycling') as SportCategory;
      const countsForPmc = !pmcIncludedSports || pmcIncludedSports[sport] !== false;

      sessions7d++;
      durationSec7d += act.duration || 0;
      if (countsForPmc) stress7d += act.bikeScore || 0;

      addBins(powerBins7d, act.powerZoneSeconds);
      addBins(hrBins7d, act.hrZoneSeconds);
      addBins(paceBins7d, act.paceZoneSeconds);
    }

    const computePolarization = (bins: number[], channelLabel: string) => {
      const total = bins.reduce((sum, v) => sum + (v || 0), 0);
      if (total <= 0) return null;
      const z1z2 = (bins[0] || 0) + (bins[1] || 0);
      const z3z4 = (bins[2] || 0) + (bins[3] || 0);
      const z5plus = bins.slice(4).reduce((sum, v) => sum + (v || 0), 0);
      return {
        channelLabel,
        totalHours: Number((total / 3600).toFixed(1)),
        basePct: Math.round((z1z2 / total) * 100),
        tempoPct: Math.round((z3z4 / total) * 100),
        highPct: Math.round((z5plus / total) * 100),
      };
    };

    const zonePolarization =
      computePolarization(powerBins7d, 'Power') ||
      computePolarization(hrBins7d, 'HR') ||
      computePolarization(paceBins7d, 'Pace');

    // Latest aerobic session EF / Decoupling
    const latestEnduranceAct = sortedHistory.find(
      (a) =>
        (a.xPower && a.avgHeartRate && a.avgHeartRate > 0) ||
        a.aerobicDecoupling !== undefined ||
        a.paceDecoupling !== undefined
    );
    const latestEf =
      latestEnduranceAct?.xPower && latestEnduranceAct.avgHeartRate
        ? Number((latestEnduranceAct.xPower / latestEnduranceAct.avgHeartRate).toFixed(2))
        : latestEnduranceAct?.paceEF
        ? Number(latestEnduranceAct.paceEF.toFixed(2))
        : null;
    const latestDecoupling =
      latestEnduranceAct?.aerobicDecoupling !== undefined
        ? latestEnduranceAct.aerobicDecoupling
        : latestEnduranceAct?.paceDecoupling !== undefined
        ? latestEnduranceAct.paceDecoupling
        : null;

    // 3 Deterministic Coaching Bullets
    const bullets: Array<{ label: string; text: string; tone: 'neutral' | 'positive' | 'caution' }> = [];

    // Bullet 1: Overnight Sleep & HRV
    if (latestSleep) {
      const sleepDeltaMin =
        avgSleepDuration7d !== null ? Math.round(latestSleep.duration - avgSleepDuration7d) : null;
      const deltaStr =
        sleepDeltaMin !== null && sleepDeltaMin !== 0
          ? ` (${sleepDeltaMin > 0 ? '+' : ''}${sleepDeltaMin}M vs 7D avg)`
          : '';
      const hrvText = alignedHRV?.overnightHRV
        ? `Overnight HRV is ${alignedHRV.overnightHRV} MS${
            alignedHRV.baselineMin && alignedHRV.baselineMax
              ? ` (baseline ${alignedHRV.baselineMin}–${alignedHRV.baselineMax} MS)`
              : avgHrv7d
              ? ` (7D avg ${avgHrv7d} MS)`
              : ''
          }.`
        : 'Sync HRV status for deeper autonomic tracking.';

      const hrvSuppressed =
        alignedHRV && alignedHRV.baselineMin > 0 && alignedHRV.overnightHRV < alignedHRV.baselineMin;
      const sleepShort = latestSleep.duration > 0 && latestSleep.duration < 390;

      bullets.push({
        label: 'Sleep & HRV',
        text: `Sleep score ${latestSleep.score || '--'} across ${formatMinutesAsHours(
          latestSleep.duration
        )}${deltaStr}${
          latestSleep.restingHeartRate > 0 ? ` with RHR ${latestSleep.restingHeartRate} BPM` : ''
        }. ${hrvText}`,
        tone: hrvSuppressed || sleepShort ? 'caution' : 'positive',
      });
    } else {
      bullets.push({
        label: 'Sleep & HRV',
        text: 'No sleep or HRV telemetry synced yet. Connect Garmin Health or import a wellness CSV to unlock daily VRS and recovery baselines.',
        tone: 'neutral',
      });
    }

    // Bullet 2: Training Load, Form & Zone Polarization
    const acwrStr = acwr !== null ? `, ACWR ${acwr.toFixed(2)}` : '';
    const zoneStr = zonePolarization
      ? ` Intensity mix (${zonePolarization.channelLabel}): ${zonePolarization.basePct}% Base Z1–Z2, ${zonePolarization.tempoPct}% Tempo/Threshold Z3–Z4, ${zonePolarization.highPct}% High Z5+.`
      : '';
    const efStr =
      latestDecoupling !== null
        ? ` Latest session drift: ${latestDecoupling.toFixed(1)}%${
            latestEf !== null ? ` (EF ${latestEf})` : ''
          }.`
        : '';

    const loadCautionary = (acwr !== null && acwr > 1.35) || sb < -25;
    bullets.push({
      label: 'Load & Polarization',
      text: `7D block: ${sessions7d} session${sessions7d === 1 ? '' : 's'} totaling ${(
        durationSec7d / 3600
      ).toFixed(1)} H and ${Math.round(stress7d)} load PTS (Form ${
        sb >= 0 ? '+' : ''
      }${sb.toFixed(1)}${acwrStr}).${zoneStr}${efStr}`,
      tone: loadCautionary ? 'caution' : 'neutral',
    });

    // Bullet 3: Today's Recommended Focus
    let focusText = '';
    let focusTone: 'neutral' | 'positive' | 'caution' = 'neutral';
    if (readinessScore !== null && tier) {
      if (readinessScore >= 80 && sb >= -15 && (acwr === null || acwr <= 1.3)) {
        focusText =
          zonePolarization && zonePolarization.tempoPct + zonePolarization.highPct < 15
            ? 'Readiness and Form support quality work today — prime window for threshold, sweet spot, or VO2 intervals.'
            : 'Physiology is primed for peak output — execute today’s key session as planned.';
        focusTone = 'positive';
      } else if (readinessScore >= 60) {
        focusText =
          zonePolarization && zonePolarization.basePct < 65
            ? 'Moderate readiness with elevated intensity share this week — lean into disciplined Z2 aerobic endurance.'
            : 'Cleared for steady aerobic training or technical skills; cap high-intensity efforts if HR drift exceeds 5%.';
        focusTone = 'neutral';
      } else {
        focusText =
          'Recovery guard active — swap high-intensity intervals for 30–60 MIN easy Z1/Z2 spin, mobility, or an extra rest day.';
        focusTone = 'caution';
      }
    } else if (latestPMC) {
      if (sb < -25 || (acwr !== null && acwr > 1.35)) {
        focusText = `Elevated fatigue load (Form ${sb.toFixed(
          1
        )}${acwrStr}) — bias today toward Z1/Z2 active recovery to consolidate recent training.`;
        focusTone = 'caution';
      } else if (sb >= 5) {
        focusText = `Freshness is positive (Form +${sb.toFixed(
          1
        )}) — strong day for benchmark intervals or high-quality endurance work.`;
        focusTone = 'positive';
      } else {
        focusText = `Steady training balance (Form ${sb.toFixed(
          1
        )}) — continue progressive aerobic volume and monitor session cardiac drift.`;
        focusTone = 'neutral';
      }
    } else {
      focusText = 'Upload activities or sync Garmin to generate personalized daily training guidance.';
    }

    bullets.push({
      label: "Today's Focus",
      text: focusText,
      tone: focusTone,
    });

    return {
      latestSleep,
      alignedHRV,
      latestPMC,
      readinessScore,
      readinessSourceLabel,
      isVrsMode,
      vrsPenalties,
      tier,
      avgSleepDuration7d,
      avgRhr7d,
      avgHrv7d,
      lts,
      sts,
      sb,
      acwr,
      sessions7d,
      durationHours7d: durationSec7d / 3600,
      stress7d: Math.round(stress7d),
      zonePolarization,
      latestEf,
      latestDecoupling,
      bullets,
    };
  }, [sleepData, hrvData, pmcData, currentPMC, history, aiSettings, pmcIncludedSports]);

  const TierIcon = briefing.tier?.icon || Sunrise;
  const readinessHex = briefing.isVrsMode
    ? METRIC_COLORS.veloReadiness.hex
    : METRIC_COLORS.standardReadiness.hex;

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader
        icon={Sunrise}
        title="Morning Briefing"
        description={
          briefing.latestSleep
            ? `Daily physiological synthesis anchored to ${safeFormatDate(
                briefing.latestSleep.date,
                'MMM d, yyyy'
              )}`
            : 'Daily readiness, overnight recovery & 7-day training balance'
        }
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        renderRight={
          <div className="flex items-center gap-2 export-ignore">
            {!briefing.latestSleep && onOpenGarminSync && (
              <button
                type="button"
                onClick={onOpenGarminSync}
                className="px-3 py-1.5 bg-app-card border border-app-border rounded-full text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-orange-500 hover:border-orange-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
                title="Sync Garmin Sleep & HRV"
              >
                <RefreshCw className="w-3 h-3" />
                <span className="hidden sm:inline">Sync Garmin</span>
              </button>
            )}
            {onAskCoachForBriefing && (
              <button
                type="button"
                onClick={onAskCoachForBriefing}
                className="px-3 py-1.5 bg-orange-500 text-black rounded-full text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-orange-500/20 hover:bg-orange-400 transition-all flex items-center gap-1.5 cursor-pointer"
                title="Open Velo Coach with a full AI Morning Briefing prompt"
              >
                <Sparkle className="w-3 h-3" />
                <span className="hidden sm:inline">Ask Coach Briefing</span>
                <span className="sm:hidden">Briefing</span>
              </button>
            )}
          </div>
        }
        infoContent={{
          title: 'Morning Briefing & Automated Readiness',
          description:
            'Synthesizes your latest overnight Sleep Score, HRV baseline status, Resting Heart Rate, Training Load (LTS/STS/Form), ACWR, and 7-day Time-in-Zone polarization completely offline on-device. Use "Ask Coach Briefing" to send these signals directly to Velo Coach for personalized session prescription.',
        }}
      />

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
            className={isFullscreen ? 'overflow-visible flex flex-col flex-1 min-h-0' : 'overflow-hidden'}
          >
            <div className={cn(isFullscreen ? 'space-y-6 sm:space-y-7 max-w-6xl mx-auto w-full my-auto py-2 sm:py-4' : 'space-y-6')}>
              {/* Top Status Banner */}
              <div className={cn('flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl bg-app-bg/60 border border-app-border', isFullscreen ? 'p-5 sm:p-6' : 'p-4 sm:p-5')}>
                <div className="flex items-start sm:items-center gap-3.5">
                  <div
                    className={cn(
                      'p-2.5 rounded-xl border shrink-0',
                      briefing.tier
                        ? briefing.tier.badgeClass
                        : 'bg-orange-500/10 text-orange-500 border-orange-500/30'
                    )}
                  >
                    <TierIcon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        {briefing.readinessSourceLabel}
                      </span>
                      {briefing.tier && (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-widest',
                            briefing.tier.badgeClass
                          )}
                        >
                          <span className={cn('w-1.5 h-1.5 rounded-full', briefing.tier.dotClass)} />
                          {briefing.tier.label}
                        </span>
                      )}
                      {briefing.vrsPenalties.map((penalty) => (
                        <span
                          key={penalty}
                          className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-red-500/10 border border-red-500/30 text-red-500 text-[10px] font-bold uppercase tracking-widest"
                        >
                          {penalty}
                        </span>
                      ))}
                    </div>
                    <p className={cn('font-medium text-app-text', isFullscreen ? 'text-sm sm:text-base' : 'text-sm')}>
                      {briefing.tier
                        ? briefing.tier.guidance
                        : 'Showing training load & polarization signals. Sync Sleep & HRV telemetry for full readiness scoring.'}
                    </p>
                  </div>
                </div>

                {briefing.readinessScore !== null && (
                  <div className="flex items-baseline gap-1.5 md:text-right shrink-0 pl-12 md:pl-0">
                    <span
                      className={cn(
                        'font-bold tracking-tight tabular-nums',
                        isFullscreen ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl'
                      )}
                      style={{ color: readinessHex }}
                    >
                      {briefing.readinessScore}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      / 100 {briefing.isVrsMode ? 'VRS' : 'PTS'}
                    </span>
                  </div>
                )}
              </div>

              {/* 4-Tile KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {/* Tile 1: Sleep & RHR */}
                <div className={cn('bg-app-bg border border-app-border rounded-2xl flex flex-col justify-between', isFullscreen ? 'p-5 sm:p-6' : 'p-4 sm:p-5')}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">
                      Overnight Sleep
                    </span>
                    <Moon className="w-4 h-4" style={{ color: METRIC_COLORS.sleepQuality.hex }} />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={cn('font-bold tracking-tight tabular-nums', isFullscreen ? 'text-3xl sm:text-4xl' : 'text-2xl')}
                      style={{ color: METRIC_COLORS.sleepQuality.hex }}
                    >
                      {briefing.latestSleep?.score || '--'}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      {briefing.latestSleep
                        ? formatMinutesAsHours(briefing.latestSleep.duration)
                        : 'NO SYNC'}
                    </span>
                  </div>
                  <p className="text-[10px] uppercase tracking-widest text-app-muted mt-2">
                    {briefing.latestSleep?.restingHeartRate
                      ? `RHR ${briefing.latestSleep.restingHeartRate} BPM${
                          briefing.avgRhr7d ? ` (7D ${briefing.avgRhr7d})` : ''
                        }`
                      : briefing.avgSleepDuration7d
                      ? `7D AVG ${formatMinutesAsHours(briefing.avgSleepDuration7d)}`
                      : 'GARMIN SLEEP TELEMETRY'}
                  </p>
                </div>

                {/* Tile 2: HRV Balance */}
                <div className={cn('bg-app-bg border border-app-border rounded-2xl flex flex-col justify-between', isFullscreen ? 'p-5 sm:p-6' : 'p-4 sm:p-5')}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">
                      Overnight HRV
                    </span>
                    <HeartPulse className="w-4 h-4" style={{ color: METRIC_COLORS.hrv.hex }} />
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className={cn('font-bold tracking-tight tabular-nums', isFullscreen ? 'text-3xl sm:text-4xl' : 'text-2xl')}
                      style={{ color: METRIC_COLORS.hrv.hex }}
                    >
                      {briefing.alignedHRV?.overnightHRV || '--'}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      MS
                    </span>
                  </div>
                  <p className="text-[10px] uppercase tracking-widest text-app-muted mt-2">
                    {briefing.alignedHRV &&
                    briefing.alignedHRV.baselineMin > 0 &&
                    briefing.alignedHRV.baselineMax > 0
                      ? `BASE ${briefing.alignedHRV.baselineMin}–${briefing.alignedHRV.baselineMax} MS`
                      : briefing.avgHrv7d
                      ? `7D AVG ${briefing.avgHrv7d} MS`
                      : 'AUTONOMIC RECOVERY'}
                  </p>
                </div>

                {/* Tile 3: Form (SB) & ACWR */}
                <div className={cn('bg-app-bg border border-app-border rounded-2xl flex flex-col justify-between', isFullscreen ? 'p-5 sm:p-6' : 'p-4 sm:p-5')}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">
                      Form (SB) & ACWR
                    </span>
                    <Gauge className="w-4 h-4" style={{ color: METRIC_COLORS.formSb.hex }} />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={cn('font-bold tracking-tight tabular-nums', isFullscreen ? 'text-3xl sm:text-4xl' : 'text-2xl')}
                      style={{ color: METRIC_COLORS.formSb.hex }}
                    >
                      {briefing.latestPMC
                        ? `${briefing.sb >= 0 ? '+' : ''}${briefing.sb.toFixed(1)}`
                        : '--'}
                    </span>
                    <span
                      className={cn(
                        'text-[10px] font-bold uppercase tracking-widest',
                        briefing.acwr !== null && briefing.acwr > 1.35
                          ? 'text-amber-500'
                          : 'text-app-muted'
                      )}
                    >
                      {briefing.acwr !== null ? `ACWR ${briefing.acwr.toFixed(2)}` : 'PTS'}
                    </span>
                  </div>
                  <p className="text-[10px] uppercase tracking-widest text-app-muted mt-2">
                    {briefing.latestPMC
                      ? `LTS ${Math.round(briefing.lts)} · STS ${Math.round(briefing.sts)}`
                      : 'PMC BALANCE'}
                  </p>
                </div>

                {/* Tile 4: 7D Volume & Polarization */}
                <div className={cn('bg-app-bg border border-app-border rounded-2xl flex flex-col justify-between', isFullscreen ? 'p-5 sm:p-6' : 'p-4 sm:p-5')}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">
                      7-Day Load
                    </span>
                    <Layers
                      className="w-4 h-4"
                      style={{ color: METRIC_COLORS.trainingStress.hex }}
                    />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={cn('font-bold tracking-tight tabular-nums', isFullscreen ? 'text-3xl sm:text-4xl' : 'text-2xl')}
                      style={{ color: METRIC_COLORS.trainingStress.hex }}
                    >
                      {briefing.stress7d}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      PTS · {briefing.durationHours7d.toFixed(1)} H
                    </span>
                  </div>
                  <p className="text-[10px] uppercase tracking-widest text-app-muted mt-2">
                    {briefing.sessions7d} SESSION{briefing.sessions7d === 1 ? '' : 'S'}
                    {briefing.latestDecoupling !== null
                      ? ` · DRIFT ${briefing.latestDecoupling.toFixed(1)}%`
                      : ''}
                  </p>
                </div>
              </div>

              {/* Automated Morning Synthesis + 7D Polarization Bar */}
              <div className={cn('grid grid-cols-1 lg:grid-cols-3', isFullscreen ? 'gap-5' : 'gap-4')}>
                <div className={cn('lg:col-span-2 bg-app-bg border border-app-border rounded-2xl', isFullscreen ? 'p-5 sm:p-6 space-y-4' : 'p-4 sm:p-5 space-y-3')}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-orange-500">
                      Automated Morning Synthesis
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      OFFLINE · ON-DEVICE
                    </span>
                  </div>
                  <ul className={cn(isFullscreen ? 'space-y-3.5' : 'space-y-2.5')}>
                    {briefing.bullets.map((bullet) => (
                      <li key={bullet.label} className="flex items-start gap-2.5 text-sm">
                        <span
                          className={cn(
                            'mt-1.5 w-2 h-2 rounded-full shrink-0',
                            bullet.tone === 'positive'
                              ? 'bg-emerald-500'
                              : bullet.tone === 'caution'
                              ? 'bg-amber-500'
                              : 'bg-orange-500'
                          )}
                        />
                        <p className={cn('text-app-text/90 leading-relaxed', isFullscreen ? 'text-sm sm:text-base' : 'text-xs sm:text-sm')}>
                          <span className="font-bold text-app-text">{bullet.label}: </span>
                          {bullet.text}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 7D Time-in-Zone Polarization Widget */}
                <div className={cn('bg-app-bg border border-app-border rounded-2xl flex flex-col justify-between space-y-3', isFullscreen ? 'p-5 sm:p-6' : 'p-4 sm:p-5')}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      7D Zone Polarization
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      {briefing.zonePolarization
                        ? `${briefing.zonePolarization.channelLabel} · ${briefing.zonePolarization.totalHours} H`
                        : 'NO ZONES'}
                    </span>
                  </div>

                  {briefing.zonePolarization ? (
                    <div className="space-y-3">
                      <div className={cn('w-full rounded-full overflow-hidden flex bg-app-card border border-app-border', isFullscreen ? 'h-4' : 'h-3')}>
                        {briefing.zonePolarization.basePct > 0 && (
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${briefing.zonePolarization.basePct}%` }}
                            title={`Base Z1–Z2: ${briefing.zonePolarization.basePct}%`}
                          />
                        )}
                        {briefing.zonePolarization.tempoPct > 0 && (
                          <div
                            className="h-full bg-amber-500 transition-all"
                            style={{ width: `${briefing.zonePolarization.tempoPct}%` }}
                            title={`Tempo/Threshold Z3–Z4: ${briefing.zonePolarization.tempoPct}%`}
                          />
                        )}
                        {briefing.zonePolarization.highPct > 0 && (
                          <div
                            className="h-full bg-red-500 transition-all"
                            style={{ width: `${briefing.zonePolarization.highPct}%` }}
                            title={`High Intensity Z5+: ${briefing.zonePolarization.highPct}%`}
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                              Z1–Z2
                            </span>
                          </div>
                          <p className="text-sm font-bold text-app-text tabular-nums mt-0.5">
                            {briefing.zonePolarization.basePct}%
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                              Z3–Z4
                            </span>
                          </div>
                          <p className="text-sm font-bold text-app-text tabular-nums mt-0.5">
                            {briefing.zonePolarization.tempoPct}%
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-red-500" />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                              Z5+
                            </span>
                          </div>
                          <p className="text-sm font-bold text-app-text tabular-nums mt-0.5">
                            {briefing.zonePolarization.highPct}%
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-app-muted leading-relaxed">
                      Zone distribution appears here once recent workouts include power, heart rate, or pace zone telemetry.
                    </p>
                  )}

                  {briefing.latestEf !== null && (
                    <div className="pt-2 border-t border-app-border flex items-center justify-between text-[10px] font-bold uppercase tracking-widest">
                      <span className="text-app-muted">Latest Efficiency</span>
                      <span style={{ color: METRIC_COLORS.efficiencyFactor.hex }}>
                        EF {briefing.latestEf}
                        {briefing.latestDecoupling !== null
                          ? ` · ${briefing.latestDecoupling.toFixed(1)}% DRIFT`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
