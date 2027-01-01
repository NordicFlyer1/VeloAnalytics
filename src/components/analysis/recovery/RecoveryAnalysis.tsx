import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { RefreshCw, Image, FileText } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { HRVMetric, SleepMetric, PMCDataPoint, AISettings } from '../../../types';
import { SectionHeader, ExportAction } from '../../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../../ui/PanelFrame';
import { HRVChart } from './HRVChart';
import {
  exportHRVToCSV,
  calculateVeloReadiness,
  calculateStandardReadiness,
  safeFormatDate,
} from '../../../services/wellnessService';
import { exportComponentAsImage } from '../../../lib/chartExport';
import { cn } from '../../../lib/utils';
import { METRIC_COLORS } from '../../../constants/metricColors';

interface RecoveryAnalysisProps {
  hrvData: HRVMetric[];
  sleepData: SleepMetric[];
  pmcData?: PMCDataPoint[];
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  aiSettings?: AISettings;
}

type RecoveryViewMode = 'hrv' | 'readiness-sb';
type OverlayRange = '14d' | '30d' | '60d';

export const RecoveryAnalysis: React.FC<RecoveryAnalysisProps> = ({
  hrvData,
  sleepData,
  pmcData = [],
  isExpanded,
  setIsExpanded,
  aiSettings,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);
  const [viewMode, setViewMode] = useState<RecoveryViewMode>('hrv');
  const [overlayRange, setOverlayRange] = useState<OverlayRange>('30d');
  const isVrsMode = Boolean(aiSettings?.useExperimentalReadiness);
  const readinessColor = isVrsMode
    ? METRIC_COLORS.veloReadiness.hex
    : METRIC_COLORS.standardReadiness.hex;
  const readinessLabel = isVrsMode ? 'Velo Readiness' : 'Readiness';
  const readinessUnit = isVrsMode ? 'VRS' : 'PTS';
  const readinessSeriesName = isVrsMode ? 'VELO READINESS (VRS)' : 'READINESS SCORE';
  const overlayToggleLabel = isVrsMode ? 'VRS vs Form (SB)' : 'Readiness vs Form (SB)';

  const exportActions: ExportAction[] = [
    {
      label: 'Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_RecoveryStatus_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      },
    },
    {
      label: 'Data (CSV)',
      icon: FileText,
      onClick: () => exportHRVToCSV(hrvData),
    },
  ];

  const latestHRV =
    hrvData.length > 0 ? [...hrvData].sort((a, b) => b.date.localeCompare(a.date))[0] : null;
  const latestSleep =
    sleepData.length > 0 ? [...sleepData].sort((a, b) => b.date.localeCompare(a.date))[0] : null;
  const matchingSleep = latestHRV ? sleepData.find((s) => s.date === latestHRV.date) : null;
  const effectiveSleep = matchingSleep || latestSleep;

  // Fallback to latest record with a valid RHR if the newest record's RHR is not yet finalized
  const sleepWithRhr = [...sleepData]
    .sort((a, b) => b.date.localeCompare(a.date))
    .find((s) => s.restingHeartRate > 0);
  const displayRhr =
    effectiveSleep?.restingHeartRate && effectiveSleep.restingHeartRate > 0
      ? effectiveSleep.restingHeartRate
      : sleepWithRhr?.restingHeartRate || null;
  const rhrDateLabel =
    effectiveSleep?.restingHeartRate && effectiveSleep.restingHeartRate > 0
      ? matchingSleep
        ? 'Today'
        : effectiveSleep.date.slice(5)
      : sleepWithRhr?.date
      ? sleepWithRhr.date.slice(5)
      : '';

  const readinessSeries = useMemo(() => {
    if (sleepData.length === 0) return [];
    const hrvByDate = new Map<string, HRVMetric>();
    for (const h of hrvData) hrvByDate.set(h.date, h);

    const pmcByDate = new Map<string, PMCDataPoint>();
    for (const p of pmcData) pmcByDate.set(p.date, p);

    const sleepByDate = new Map<string, SleepMetric>();
    for (const s of sleepData) sleepByDate.set(s.date, s);

    const sortedDates = Array.from(sleepByDate.keys()).sort((a, b) => a.localeCompare(b));
    const daysCount = overlayRange === '14d' ? 14 : overlayRange === '30d' ? 30 : 60;
    const slicedDates = sortedDates.slice(-daysCount);

    return slicedDates.map((date) => {
      const sleepForDate = sleepByDate.get(date) || null;
      const hrvForDate = hrvByDate.get(date) || null;
      const pmcForDate = pmcByDate.get(date);
      const score = !sleepForDate
        ? null
        : isVrsMode
        ? calculateVeloReadiness(
            sleepForDate,
            hrvForDate,
            pmcForDate?.sb || 0,
            pmcForDate?.sts || 0,
            pmcForDate?.bikeScore || 0
          ).score
        : sleepForDate.readinessScore > 0
        ? sleepForDate.readinessScore
        : calculateStandardReadiness(sleepForDate, hrvForDate, pmcForDate?.sb || 0);
      return {
        date,
        readiness: score,
        sb: pmcForDate !== undefined ? Number(pmcForDate.sb.toFixed(1)) : null,
        overnightHrv: hrvForDate?.overnightHRV || null,
        sleepScore: sleepForDate?.score || null,
      };
    });
  }, [hrvData, sleepData, pmcData, overlayRange, isVrsMode]);

  const latestReadinessPoint =
    readinessSeries.length > 0 ? readinessSeries[readinessSeries.length - 1] : null;
  const hasAnyRecoveryData = hrvData.length > 0 || sleepData.length > 0;

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader
        icon={RefreshCw}
        title="Recovery Status"
        description="Physiological readiness based on Heart Rate Variability, Autonomic balance, and Form (SB)"
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: isVrsMode
            ? 'HRV, VRS & Form (SB) Recovery'
            : 'HRV, Readiness & Form (SB) Recovery',
          description: isVrsMode
            ? "Heart Rate Variability (HRV) reflects Autonomic Nervous System balance. Switch to 'VRS vs Form (SB)' to correlate your experimental 5-pillar Velo Readiness Score (0–100) directly against Training Stress Balance (Form SB), highlighting whether fatigue accumulation is suppressing physiological readiness."
            : "Heart Rate Variability (HRV) reflects Autonomic Nervous System balance. Switch to 'Readiness vs Form (SB)' to correlate your daily Readiness Score (0–100) directly against Training Stress Balance (Form SB), highlighting whether fatigue accumulation is suppressing physiological readiness.",
        }}
      />

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex-1' : undefined}
          >
            {!hasAnyRecoveryData ? (
              <div className="bg-app-bg/20 border border-app-border/50 rounded-2xl p-8 flex flex-col items-center justify-center text-center space-y-4">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center"
                  style={{
                    backgroundColor: `${METRIC_COLORS.hrv.hex}1a`,
                    color: METRIC_COLORS.hrv.hex,
                  }}
                >
                  <RefreshCw className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-app-text uppercase tracking-widest">
                    No HRV Data
                  </h3>
                  <p className="text-[10px] text-app-muted uppercase font-bold tracking-tight max-w-[200px]">
                    Upload your Garmin HRV CSV in Settings to see trends
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Metrics Grid */}
                <div className="@container">
                <div className="grid grid-cols-2 @xl:grid-cols-3 @4xl:grid-cols-5 gap-3 @xl:gap-4">
                  <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      Overnight HRV
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span
                        className="text-xl font-black"
                        style={{ color: METRIC_COLORS.hrv.hex }}
                      >
                        {latestHRV?.overnightHRV || '--'}
                      </span>
                      <span className="text-[10px] font-bold text-app-muted uppercase">MS</span>
                    </div>
                  </div>
                  <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      Baseline
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-black text-app-text">
                        {latestHRV ? `${latestHRV.baselineMin}-${latestHRV.baselineMax}` : '--'}
                      </span>
                      <span className="text-[10px] font-bold text-app-muted uppercase">MS</span>
                    </div>
                  </div>
                  <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      7D Average
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span
                        className="text-xl font-black"
                        style={{ color: METRIC_COLORS.hrv.hex }}
                      >
                        {latestHRV?.sevenDayAvg || '--'}
                      </span>
                      <span className="text-[10px] font-bold text-app-muted uppercase">MS</span>
                    </div>
                  </div>
                  <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        Resting HR
                      </span>
                      {rhrDateLabel && (
                        <span className="text-[10px] font-bold text-app-muted uppercase">
                          {rhrDateLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span
                        className="text-xl font-black"
                        style={{ color: METRIC_COLORS.restingHeartRate.hex }}
                      >
                        {displayRhr || '--'}
                      </span>
                      <span className="text-[10px] font-bold text-app-muted uppercase">BPM</span>
                    </div>
                  </div>
                  <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        {readinessLabel}
                      </span>
                      {latestReadinessPoint?.sb !== null && latestReadinessPoint?.sb !== undefined && (
                        <span
                          className="text-[10px] font-bold uppercase whitespace-nowrap"
                          style={{ color: METRIC_COLORS.formSb.hex }}
                        >
                          SB{' '}
                          {latestReadinessPoint.sb > 0
                            ? `+${latestReadinessPoint.sb}`
                            : latestReadinessPoint.sb}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-baseline gap-1">
                      <span
                        className="text-xl font-black"
                        style={{ color: readinessColor }}
                      >
                        {latestReadinessPoint?.readiness ?? '--'}
                      </span>
                      <span className="text-[10px] font-bold text-app-muted uppercase">
                        {readinessUnit}
                      </span>
                    </div>
                  </div>
                </div>
                </div>

                {/* Chart Controls + Canvas */}
                <div className="border border-app-border/50 rounded-2xl overflow-hidden bg-app-bg/10 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="inline-flex items-center bg-app-bg/50 p-1 rounded-full border border-app-border">
                      <button
                        type="button"
                        onClick={() => setViewMode('hrv')}
                        className={cn(
                          'px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all',
                          viewMode === 'hrv'
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        HRV Baseline
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('readiness-sb')}
                        className={cn(
                          'px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all',
                          viewMode === 'readiness-sb'
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        {overlayToggleLabel}
                      </button>
                    </div>

                    {viewMode === 'readiness-sb' && (
                      <div className="inline-flex items-center bg-app-bg/50 p-1 rounded-full border border-app-border">
                        {(['14d', '30d', '60d'] as OverlayRange[]).map((rangeOpt) => (
                          <button
                            key={rangeOpt}
                            type="button"
                            onClick={() => setOverlayRange(rangeOpt)}
                            className={cn(
                              'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all',
                              overlayRange === rangeOpt
                                ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                                : 'text-app-muted hover:text-app-text'
                            )}
                          >
                            {rangeOpt.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {viewMode === 'hrv' ? (
                    hrvData.length === 0 ? (
                      <div className={cn('flex flex-col items-center justify-center text-center space-y-2', isFullscreen ? 'h-[calc(100vh-390px)] min-h-[300px]' : 'h-[300px]')}>
                        <p className="text-xs font-bold uppercase tracking-widest text-app-muted">
                          No HRV Data Available
                        </p>
                        <p className="text-[11px] text-app-muted max-w-sm">
                          Upload your Garmin HRV CSV in Settings to chart overnight HRV against your baseline.
                        </p>
                      </div>
                    ) : (
                      <HRVChart data={hrvData} isFullscreen={isFullscreen} />
                    )
                  ) : readinessSeries.length === 0 || pmcData.length === 0 ? (
                    <div className={cn('flex flex-col items-center justify-center text-center space-y-2', isFullscreen ? 'h-[calc(100vh-390px)] min-h-[300px]' : 'h-[300px]')}>
                      <p className="text-xs font-bold uppercase tracking-widest text-app-muted">
                        Sleep & Training Load Required
                      </p>
                      <p className="text-[11px] text-app-muted max-w-md">
                        Import Garmin Sleep metrics alongside activity history (PMC) to overlay{' '}
                        {isVrsMode ? 'Velo Readiness (VRS)' : 'Readiness'} with daily Form (SB).
                      </p>
                    </div>
                  ) : (
                    <div className={cn('w-full min-h-[300px] mt-2', isFullscreen ? 'h-[calc(100vh-390px)]' : 'h-[300px]')}>
                      <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={300}>
                        <ComposedChart
                          data={readinessSeries}
                          margin={{ top: 20, right: 16, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="var(--app-border)"
                          />
                          <XAxis
                            dataKey="date"
                            axisLine={false}
                            tickLine={false}
                            fontSize={10}
                            stroke="var(--app-muted)"
                            dy={10}
                            tick={{ fill: 'var(--app-muted)' }}
                            tickFormatter={(d) => safeFormatDate(String(d))}
                          />
                          <YAxis
                            yAxisId="readiness"
                            axisLine={false}
                            tickLine={false}
                            fontSize={10}
                            stroke="var(--app-muted)"
                            domain={[0, 100]}
                            tick={{ fill: 'var(--app-muted)' }}
                          />
                          <YAxis
                            yAxisId="sb"
                            orientation="right"
                            axisLine={false}
                            tickLine={false}
                            fontSize={10}
                            stroke="var(--app-muted)"
                            domain={['auto', 'auto']}
                            tick={{ fill: 'var(--app-muted)' }}
                          />
                          <ReferenceLine
                            yAxisId="sb"
                            y={0}
                            stroke="var(--app-muted)"
                            strokeDasharray="3 3"
                            strokeOpacity={0.6}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'var(--app-tooltip-bg)',
                              backdropFilter: 'blur(8px)',
                              WebkitBackdropFilter: 'blur(8px)',
                              border: '1px solid var(--app-border)',
                              borderRadius: '12px',
                              fontSize: '12px',
                              color: 'var(--app-text)',
                              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                            }}
                            itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                            labelStyle={{
                              color: 'var(--app-text)',
                              fontWeight: 'bold',
                              marginBottom: '4px',
                            }}
                            labelFormatter={(label) => safeFormatDate(String(label), 'MMM dd, yyyy')}
                            formatter={(value: any, name: any, item: any) => {
                              const num = Number(value);
                              if (!Number.isFinite(num)) return ['--', String(name)];
                              if (item?.dataKey === 'readiness') {
                                return [`${Math.round(num)} ${readinessUnit}`, String(name)];
                              }
                              return [`${num > 0 ? `+${num.toFixed(1)}` : num.toFixed(1)}`, String(name)];
                            }}
                          />
                          <Legend
                            verticalAlign="top"
                            align="right"
                            iconType="circle"
                            wrapperStyle={{
                              fontSize: '10px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.1em',
                              paddingBottom: '16px',
                              color: 'var(--app-text)',
                            }}
                          />
                          <Area
                            yAxisId="readiness"
                            type="monotone"
                            dataKey="readiness"
                            name={readinessSeriesName}
                            stroke={readinessColor}
                            fill={readinessColor}
                            fillOpacity={0.14}
                            strokeWidth={2.5}
                            dot={{ r: 3, fill: readinessColor, strokeWidth: 0 }}
                            activeDot={{ r: 5, strokeWidth: 0 }}
                          />
                          <Line
                            yAxisId="sb"
                            type="monotone"
                            dataKey="sb"
                            name="FORM (SB)"
                            stroke={METRIC_COLORS.formSb.hex}
                            strokeWidth={2}
                            dot={{ r: 2.5, fill: METRIC_COLORS.formSb.hex, strokeWidth: 0 }}
                            activeDot={{ r: 5, strokeWidth: 0 }}
                            connectNulls
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};

