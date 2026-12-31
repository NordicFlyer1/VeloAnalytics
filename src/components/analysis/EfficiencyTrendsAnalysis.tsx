import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Activity, Image, TrendingUp } from 'lucide-react';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceArea,
  ReferenceLine,
} from 'recharts';
import { format, subDays } from 'date-fns';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { ScrollableCapsules } from '../ui/ScrollableCapsules';
import { cn } from '../../lib/utils';
import { exportComponentAsImage } from '../../lib/chartExport';
import { HistoricalActivity, PmcIncludedSports, SportCategory } from '../../types';
import { ALL_SPORTS_ORDER, SPORT_CONFIG } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface EfficiencyTrendsAnalysisProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  history: HistoricalActivity[];
  pmcSportFilter?: 'included' | SportCategory;
  setPmcSportFilter?: (filter: 'included' | SportCategory) => void;
  availableSports?: SportCategory[];
  pmcIncludedSports?: PmcIncludedSports;
  onSelectActivity?: (id: string) => void;
}

type DateRangeOption = '30d' | '90d' | '180d' | 'all';
type FocusOption = 'combined' | 'ef' | 'decoupling';
type EfSourceOption = 'power' | 'pace';

interface EfficiencyChartPoint {
  id: string;
  date: string;
  shortDate: string;
  name: string;
  sport: SportCategory;
  ef: number | null;
  efTrend: number | null;
  decoupling: number | null;
  avgHR: number | null;
  durationMin: number;
}

const PACE_SPORTS: SportCategory[] = ['running', 'hiking', 'swimming', 'skiing'];

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getDecouplingStatus(dec: number): { label: string; colorClass: string; hex: string } {
  if (dec < 5) {
    return { label: 'Optimal (<5%)', colorClass: 'text-emerald-500', hex: '#16a34a' };
  }
  if (dec <= 10) {
    return { label: 'Moderate Drift (5–10%)', colorClass: 'text-amber-500', hex: '#f59e0b' };
  }
  return { label: 'High Drift (>10%)', colorClass: 'text-red-500', hex: '#ef4444' };
}

export const EfficiencyTrendsAnalysis: React.FC<EfficiencyTrendsAnalysisProps> = ({
  isExpanded,
  setIsExpanded,
  history,
  pmcSportFilter = 'included',
  setPmcSportFilter,
  availableSports = ALL_SPORTS_ORDER,
  pmcIncludedSports,
  onSelectActivity,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);
  const [dateRange, setDateRange] = useState<DateRangeOption>('90d');
  const [focusMode, setFocusMode] = useState<FocusOption>('combined');
  const [manualEfSource, setManualEfSource] = useState<EfSourceOption | null>(null);

  const filteredActivities = useMemo(() => {
    const cutoffStr =
      dateRange === 'all'
        ? null
        : format(
            subDays(new Date(), dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : 180),
            'yyyy-MM-dd'
          );

    return history
      .filter((item) => {
        const sport = (item.sportCategory || 'cycling') as SportCategory;
        if (sport === 'strength') return false;

        if (pmcSportFilter === 'included') {
          if (pmcIncludedSports && pmcIncludedSports[sport] === false) return false;
        } else if (sport !== pmcSportFilter) {
          return false;
        }

        if (cutoffStr && item.date < cutoffStr) return false;
        return true;
      })
      .sort((a, b) => {
        const dateCmp = a.date.localeCompare(b.date);
        if (dateCmp !== 0) return dateCmp;
        return (a.startTime || '').localeCompare(b.startTime || '');
      });
  }, [history, dateRange, pmcSportFilter, pmcIncludedSports]);

  // Detect whether filtered sessions contain Power EF and/or Pace EF
  const availability = useMemo(() => {
    let hasPowerEf = false;
    let hasPaceEf = false;

    for (const item of filteredActivities) {
      const sport = (item.sportCategory || 'cycling') as SportCategory;
      const hasHR = typeof item.avgHeartRate === 'number' && item.avgHeartRate > 40;
      if (item.xPower && item.xPower > 0 && hasHR) {
        hasPowerEf = true;
      }
      const paceEfVal =
        item.paceEF ??
        item.fullSummary?.paceEF ??
        (PACE_SPORTS.includes(sport) && item.avgSpeed && item.avgSpeed > 0 && hasHR
          ? (item.avgSpeed * 1000) / 60 / item.avgHeartRate!
          : null);
      if (paceEfVal && paceEfVal > 0) {
        hasPaceEf = true;
      }
    }

    return { hasPowerEf, hasPaceEf };
  }, [filteredActivities]);

  // Resolve active EF channel automatically based on sport filter & available telemetry
  const activeEfSource: EfSourceOption = useMemo(() => {
    if (pmcSportFilter !== 'included') {
      if (PACE_SPORTS.includes(pmcSportFilter) && availability.hasPaceEf && !availability.hasPowerEf) {
        return 'pace';
      }
      if (pmcSportFilter === 'cycling' && availability.hasPowerEf) {
        return 'power';
      }
    }
    if (manualEfSource === 'pace' && availability.hasPaceEf) return 'pace';
    if (manualEfSource === 'power' && availability.hasPowerEf) return 'power';
    if (availability.hasPowerEf) return 'power';
    if (availability.hasPaceEf) return 'pace';
    return 'power';
  }, [pmcSportFilter, manualEfSource, availability]);

  const chartPoints = useMemo<EfficiencyChartPoint[]>(() => {
    const rawPoints: EfficiencyChartPoint[] = [];

    for (const item of filteredActivities) {
      const sport = (item.sportCategory || 'cycling') as SportCategory;
      const hasHR = typeof item.avgHeartRate === 'number' && item.avgHeartRate > 40;

      const powerEF =
        item.xPower && item.xPower > 0 && hasHR
          ? Number((item.xPower / item.avgHeartRate!).toFixed(2))
          : null;

      const rawPaceEf = item.paceEF ?? item.fullSummary?.paceEF;
      const paceEF =
        rawPaceEf !== undefined && rawPaceEf > 0
          ? Number(rawPaceEf.toFixed(2))
          : PACE_SPORTS.includes(sport) && item.avgSpeed && item.avgSpeed > 0 && hasHR
          ? Number(((item.avgSpeed * 1000) / 60 / item.avgHeartRate!).toFixed(2))
          : null;

      const ef = activeEfSource === 'power' ? powerEF : paceEF;

      const rawDecoupling =
        activeEfSource === 'power'
          ? item.aerobicDecoupling ??
            item.fullSummary?.aerobicDecoupling ??
            item.paceDecoupling ??
            item.fullSummary?.paceDecoupling
          : item.paceDecoupling ??
            item.fullSummary?.paceDecoupling ??
            item.aerobicDecoupling ??
            item.fullSummary?.aerobicDecoupling;

      const decoupling =
        typeof rawDecoupling === 'number' && Number.isFinite(rawDecoupling)
          ? Number(rawDecoupling.toFixed(1))
          : null;

      if (ef === null && decoupling === null) continue;

      rawPoints.push({
        id: item.id,
        date: item.date,
        shortDate: format(parseLocalDate(item.date), 'MMM d'),
        name: item.name,
        sport,
        ef,
        efTrend: null,
        decoupling,
        avgHR: hasHR ? Math.round(item.avgHeartRate!) : null,
        durationMin: Math.round((item.duration || 0) / 60),
      });
    }

    // Compute 5-session trailing moving average for EF
    const efWindow: number[] = [];
    return rawPoints.map((pt) => {
      if (pt.ef !== null) {
        efWindow.push(pt.ef);
        if (efWindow.length > 5) efWindow.shift();
        const avg = efWindow.reduce((sum, v) => sum + v, 0) / efWindow.length;
        return { ...pt, efTrend: Number(avg.toFixed(2)) };
      }
      return pt;
    });
  }, [filteredActivities, activeEfSource]);

  const decouplingDomain = useMemo<[number, number]>(() => {
    const decVals = chartPoints
      .map((p) => p.decoupling)
      .filter((v): v is number => v !== null);
    if (decVals.length === 0) return [0, 12];
    const minVal = Math.min(...decVals);
    const maxVal = Math.max(...decVals);
    return [
      Math.min(0, Math.floor(minVal - 1)),
      Math.max(11, Math.ceil(maxVal + 1)),
    ];
  }, [chartPoints]);

  const summaryStats = useMemo(() => {
    const efPoints = chartPoints.filter((p): p is EfficiencyChartPoint & { ef: number } => p.ef !== null);
    const decPoints = chartPoints.filter(
      (p): p is EfficiencyChartPoint & { decoupling: number } => p.decoupling !== null
    );

    const latestEf = efPoints.length > 0 ? efPoints[efPoints.length - 1].ef : null;
    const firstEf = efPoints.length > 1 ? efPoints[0].ef : null;
    const efDeltaPct =
      latestEf !== null && firstEf !== null && firstEf > 0
        ? Number((((latestEf - firstEf) / firstEf) * 100).toFixed(1))
        : null;

    const avgEf =
      efPoints.length > 0
        ? Number((efPoints.reduce((sum, p) => sum + p.ef, 0) / efPoints.length).toFixed(2))
        : null;

    const avgDecoupling =
      decPoints.length > 0
        ? Number(
            (decPoints.reduce((sum, p) => sum + p.decoupling, 0) / decPoints.length).toFixed(1)
          )
        : null;

    const coupledCount = decPoints.filter((p) => p.decoupling < 5).length;

    return {
      latestEf,
      efDeltaPct,
      avgEf,
      avgDecoupling,
      coupledCount,
      decTotalCount: decPoints.length,
    };
  }, [chartPoints]);

  const efColor =
    activeEfSource === 'pace'
      ? METRIC_COLORS.paceEfficiency.hex
      : METRIC_COLORS.efficiencyFactor.hex;
  const efLabel = activeEfSource === 'pace' ? 'PACE EF (M/MIN/BPM)' : 'EFFICIENCY FACTOR (EF)';
  const efUnit = activeEfSource === 'pace' ? 'M/MIN/BPM' : 'W/BPM';

  const handleExport = async () => {
    if (containerRef.current) {
      const fileName = `Velo_EfficiencyDecoupling_${new Date().getTime()}.png`;
      await exportComponentAsImage(containerRef.current, fileName);
    }
  };

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: handleExport,
    },
  ];

  const showEfSeries = focusMode !== 'decoupling';
  const showDecouplingSeries = focusMode !== 'ef';

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader
        icon={TrendingUp}
        title="Aerobic Efficiency & Decoupling"
        description="Longitudinal Efficiency Factor (EF) progression and cardiovascular drift (Pw:HR / Pa:HR)"
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: 'Aerobic Efficiency & Decoupling',
          description:
            'Tracks long-term aerobic fitness via Efficiency Factor (xPower ÷ Avg HR for cycling, or Speed m/min ÷ Avg HR for running/XC skiing) alongside first-to-second-half cardiac drift (Pw:HR / Pa:HR). Values below 5% indicate solid aerobic durability; rising EF across comparable sessions reflects mitochondrial and stroke-volume adaptation.',
        }}
      />

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex-1' : 'overflow-hidden'}
          >
            <div className="space-y-6">
              {/* Control Bar: Date Range & View Focus */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 export-ignore">
                <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border w-full lg:w-auto">
                  {(['30d', '90d', '180d', 'all'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDateRange(r)}
                      className={cn(
                        'flex-1 lg:flex-none px-4 lg:px-5 py-2.5 lg:py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                        dateRange === r
                          ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                          : 'text-app-muted hover:text-app-text'
                      )}
                    >
                      {r === 'all' ? 'ALL' : r.toUpperCase()}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {availability.hasPowerEf && availability.hasPaceEf && (
                    <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
                      <button
                        type="button"
                        onClick={() => setManualEfSource('power')}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                          activeEfSource === 'power'
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        Power EF
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualEfSource('pace')}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                          activeEfSource === 'pace'
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        Pace EF
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border w-full sm:w-auto">
                    {(
                      [
                        { id: 'combined', label: 'EF + Drift' },
                        { id: 'ef', label: 'EF Only' },
                        { id: 'decoupling', label: 'Drift %' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFocusMode(opt.id)}
                        className={cn(
                          'flex-1 sm:flex-none px-3.5 py-2 sm:py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                          focusMode === opt.id
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sport Filter Capsules */}
              {setPmcSportFilter && (
                <div className="export-ignore">
                  <ScrollableCapsules ariaLabel="Efficiency Sport Filter">
                    <button
                      type="button"
                      onClick={() => setPmcSportFilter('included')}
                      className={cn(
                        'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0',
                        pmcSportFilter === 'included'
                          ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                          : 'text-app-muted hover:text-app-text'
                      )}
                    >
                      INCLUDED
                    </button>
                    {availableSports
                      .filter((s) => s !== 'strength')
                      .map((sport) => {
                        const meta = SPORT_CONFIG[sport];
                        const active = pmcSportFilter === sport;
                        return (
                          <button
                            key={sport}
                            type="button"
                            onClick={() => setPmcSportFilter(sport)}
                            className={cn(
                              'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0',
                              active
                                ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                                : 'text-app-muted hover:text-app-text'
                            )}
                          >
                            {!active && (
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: meta.color }}
                              />
                            )}
                            {meta.shortLabel}
                          </button>
                        );
                      })}
                  </ScrollableCapsules>
                </div>
              )}

              {/* Chart Canvas */}
              {chartPoints.length === 0 ? (
                <div className={cn('rounded-2xl border border-dashed border-app-border flex flex-col items-center justify-center text-center px-6 gap-2 bg-app-bg/20', isFullscreen ? 'h-[calc(100vh-390px)] min-h-[260px]' : 'h-[260px]')}>
                  <Activity className="w-6 h-6 text-app-muted" />
                  <p className="text-xs font-bold uppercase tracking-widest text-app-muted">
                    No Efficiency or Decoupling Data in Selected Range
                  </p>
                  <p className="text-[11px] text-app-muted max-w-md">
                    Sessions require both Heart Rate and Power (or Pace for running, hiking, swimming, and XC skiing) to calculate EF and cardiovascular decoupling.
                  </p>
                </div>
              ) : (
                <div className={cn('w-full min-w-0', isFullscreen ? 'h-[calc(100vh-390px)] min-h-[340px]' : 'h-[340px] min-h-[340px]')}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={340}>
                    <ComposedChart
                      data={chartPoints}
                      onClick={(state: any) => {
                        const clickedPoint = state?.activePayload?.[0]?.payload as
                          | EfficiencyChartPoint
                          | undefined;
                        if (clickedPoint?.id && onSelectActivity) {
                          onSelectActivity(clickedPoint.id);
                        }
                      }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" vertical={false} />
                      <XAxis
                        dataKey="id"
                        stroke="var(--app-muted)"
                        fontSize={10}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(idVal) => {
                          const match = chartPoints.find((p) => p.id === idVal);
                          return match ? match.shortDate : '';
                        }}
                      />

                      {showEfSeries && (
                        <YAxis
                          yAxisId="ef"
                          stroke="var(--app-muted)"
                          fontSize={10}
                          axisLine={false}
                          tickLine={false}
                          domain={['auto', 'auto']}
                          tickFormatter={(val) => Number(val).toFixed(2)}
                        />
                      )}

                      {showDecouplingSeries && (
                        <YAxis
                          yAxisId="decoupling"
                          orientation={showEfSeries ? 'right' : 'left'}
                          stroke="var(--app-muted)"
                          fontSize={10}
                          axisLine={false}
                          tickLine={false}
                          domain={decouplingDomain}
                          tickFormatter={(val) => `${Number(val).toFixed(0)}%`}
                        />
                      )}

                      {/* Decoupling Physiological Threshold Bands */}
                      {showDecouplingSeries && (
                        <>
                          {decouplingDomain[0] < 5 && (
                            <ReferenceArea
                              yAxisId="decoupling"
                              y1={decouplingDomain[0]}
                              y2={Math.min(5, decouplingDomain[1])}
                              fill="#16a34a"
                              fillOpacity={0.05}
                              stroke="none"
                            />
                          )}
                          {decouplingDomain[1] > 5 && decouplingDomain[0] < 10 && (
                            <ReferenceArea
                              yAxisId="decoupling"
                              y1={Math.max(5, decouplingDomain[0])}
                              y2={Math.min(10, decouplingDomain[1])}
                              fill="#f59e0b"
                              fillOpacity={0.06}
                              stroke="none"
                            />
                          )}
                          {decouplingDomain[1] > 10 && (
                            <ReferenceArea
                              yAxisId="decoupling"
                              y1={Math.max(10, decouplingDomain[0])}
                              y2={decouplingDomain[1]}
                              fill="#ef4444"
                              fillOpacity={0.05}
                              stroke="none"
                            />
                          )}
                          <ReferenceLine
                            yAxisId="decoupling"
                            y={5}
                            stroke="#16a34a"
                            strokeDasharray="3 3"
                            strokeOpacity={0.45}
                            label={{
                              value: '5% OPTIMAL',
                              position: 'insideTopRight',
                              fill: '#16a34a',
                              fontSize: 10,
                            }}
                          />
                          <ReferenceLine
                            yAxisId="decoupling"
                            y={10}
                            stroke="#ef4444"
                            strokeDasharray="3 3"
                            strokeOpacity={0.4}
                            label={{
                              value: '10% DRIFT',
                              position: 'insideTopRight',
                              fill: '#ef4444',
                              fontSize: 10,
                            }}
                          />
                        </>
                      )}

                      <Tooltip
                        cursor={{ stroke: 'var(--app-border)', strokeDasharray: '3 3' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const pt = payload[0]?.payload as EfficiencyChartPoint | undefined;
                          if (!pt) return null;
                          const sportMeta = SPORT_CONFIG[pt.sport] || SPORT_CONFIG.cycling;
                          const decStatus =
                            pt.decoupling !== null ? getDecouplingStatus(pt.decoupling) : null;

                          return (
                            <div
                              style={{
                                backgroundColor: 'var(--app-tooltip-bg)',
                                backdropFilter: 'blur(8px)',
                                WebkitBackdropFilter: 'blur(8px)',
                                border: '1px solid var(--app-border)',
                                borderRadius: '12px',
                                fontSize: '12px',
                                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                              }}
                              className="p-3 space-y-1.5 min-w-[200px]"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                                  {format(parseLocalDate(pt.date), 'MMM d, yyyy')}
                                </span>
                                <span
                                  className="text-[10px] font-bold uppercase tracking-widest"
                                  style={{ color: sportMeta.color }}
                                >
                                  {sportMeta.shortLabel}
                                </span>
                              </div>
                              <div className="font-bold text-app-text truncate max-w-[240px]">
                                {pt.name}
                              </div>
                              <div className="pt-1 border-t border-app-border/50 space-y-1">
                                {pt.ef !== null && (
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="text-app-muted">
                                      {activeEfSource === 'pace' ? 'Pace EF' : 'Efficiency Factor'}
                                    </span>
                                    <span className="font-mono font-bold" style={{ color: efColor }}>
                                      {pt.ef.toFixed(2)} {efUnit}
                                    </span>
                                  </div>
                                )}
                                {pt.efTrend !== null && (
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="text-app-muted">5-Session Trend</span>
                                    <span className="font-mono text-app-text">
                                      {pt.efTrend.toFixed(2)}
                                    </span>
                                  </div>
                                )}
                                {pt.decoupling !== null && decStatus && (
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="text-app-muted">Decoupling</span>
                                    <span
                                      className="font-mono font-bold"
                                      style={{ color: METRIC_COLORS.decoupling.hex }}
                                    >
                                      {pt.decoupling > 0 ? `+${pt.decoupling}` : pt.decoupling}%{' '}
                                      <span className="text-[10px] font-sans" style={{ color: decStatus.hex }}>
                                        ({decStatus.label})
                                      </span>
                                    </span>
                                  </div>
                                )}
                                {(pt.durationMin > 0 || pt.avgHR !== null) && (
                                  <div className="flex items-center justify-between gap-4 text-[10px] uppercase tracking-widest text-app-muted pt-1">
                                    <span>{pt.durationMin} MIN</span>
                                    {pt.avgHR !== null && <span>AVG {pt.avgHR} BPM</span>}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        }}
                      />

                      <Legend
                        verticalAlign="top"
                        height={36}
                        wrapperStyle={{
                          paddingTop: '4px',
                          fontSize: '10px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.1em',
                          color: 'var(--app-text)',
                        }}
                      />

                      {showEfSeries && (
                        <>
                          <Line
                            yAxisId="ef"
                            type="monotone"
                            dataKey="ef"
                            name={efLabel}
                            stroke={efColor}
                            strokeWidth={2}
                            dot={{ r: 3, fill: efColor, strokeWidth: 0 }}
                            activeDot={{ r: 5, fill: efColor }}
                            connectNulls
                          />
                          <Line
                            yAxisId="ef"
                            type="monotone"
                            dataKey="efTrend"
                            name="5-SESSION EF TREND"
                            stroke={efColor}
                            strokeWidth={1.5}
                            strokeDasharray="4 4"
                            strokeOpacity={0.55}
                            dot={false}
                            connectNulls
                          />
                        </>
                      )}

                      {showDecouplingSeries && (
                        <Line
                          yAxisId="decoupling"
                          type="monotone"
                          dataKey="decoupling"
                          name="DECOUPLING (PW:HR / PA:HR)"
                          stroke={METRIC_COLORS.decoupling.hex}
                          strokeWidth={2}
                          dot={{ r: 3, fill: METRIC_COLORS.decoupling.hex, strokeWidth: 0 }}
                          activeDot={{ r: 5, fill: METRIC_COLORS.decoupling.hex }}
                          connectNulls
                        />
                      )}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Bottom Summary KPI Strip */}
              <div className={cn('grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 border-t border-app-border/50', isFullscreen ? 'pt-4' : 'pt-6 sm:pt-8')}>
                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')} style={{ color: efColor }}>
                    {summaryStats.latestEf !== null ? summaryStats.latestEf.toFixed(2) : '—'}
                    {summaryStats.efDeltaPct !== null && (
                      <span
                        className={cn(
                          'text-[10px] ml-1.5 font-bold',
                          summaryStats.efDeltaPct >= 0 ? 'text-emerald-500' : 'text-red-500'
                        )}
                      >
                        {summaryStats.efDeltaPct >= 0 ? `+${summaryStats.efDeltaPct}%` : `${summaryStats.efDeltaPct}%`}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">
                    Latest {activeEfSource === 'pace' ? 'Pace EF' : 'EF'}
                  </div>
                </div>

                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-app-text tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>
                    {summaryStats.avgEf !== null ? summaryStats.avgEf.toFixed(2) : '—'}
                    <span className="text-[10px] ml-1 uppercase font-bold text-app-muted">{efUnit}</span>
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">
                    Period Avg {activeEfSource === 'pace' ? 'Pace EF' : 'EF'}
                  </div>
                </div>

                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div
                    className={cn('font-light tracking-tighter tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}
                    style={{ color: METRIC_COLORS.decoupling.hex }}
                  >
                    {summaryStats.avgDecoupling !== null ? `${summaryStats.avgDecoupling}%` : '—'}
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">
                    Avg Decoupling
                  </div>
                </div>

                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-emerald-500 tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>
                    {summaryStats.decTotalCount > 0
                      ? `${summaryStats.coupledCount}/${summaryStats.decTotalCount}`
                      : '—'}
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">
                    Coupled (&lt;5% Drift)
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
