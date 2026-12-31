import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Layers, Image } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { format, startOfMonth, startOfWeek, subDays } from 'date-fns';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { ScrollableCapsules } from '../ui/ScrollableCapsules';
import { cn } from '../../lib/utils';
import { exportComponentAsImage } from '../../lib/chartExport';
import { HistoricalActivity, PmcIncludedSports, SportCategory, ZoneDefinition } from '../../types';
import { ALL_SPORTS_ORDER, SPORT_CONFIG } from '../../services/sportUtils';
import { DEFAULT_HR_ZONES, DEFAULT_POWER_ZONES } from '../../services/metrics';

interface TimeInZoneTrendsAnalysisProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  history: HistoricalActivity[];
  powerZoneDefinitions?: ZoneDefinition[];
  hrZoneDefinitions?: ZoneDefinition[];
  pmcSportFilter?: 'included' | SportCategory;
  setPmcSportFilter?: (filter: 'included' | SportCategory) => void;
  availableSports?: SportCategory[];
  pmcIncludedSports?: PmcIncludedSports;
}

type ZoneChannel = 'power' | 'hr' | 'pace';
type PeriodMode = 'weekly' | 'monthly';
type WindowMode = '12w' | '6m' | 'all';
type ScaleMode = 'hours' | 'percent';

interface ZoneSeriesDef {
  key: string;
  label: string;
  color: string;
}

const DEFAULT_PACE_ZONE_META: ZoneSeriesDef[] = [
  { key: 'z0', label: 'Z1 Recovery Pace', color: '#94a3b8' },
  { key: 'z1', label: 'Z2 Easy / Aerobic', color: '#22c55e' },
  { key: 'z2', label: 'Z3 Tempo / Marathon', color: '#eab308' },
  { key: 'z3', label: 'Z4 Threshold', color: '#f97316' },
  { key: 'z4', label: 'Z5 Interval / VO2', color: '#ef4444' },
];

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getZoneArrayForActivity(
  item: HistoricalActivity,
  channel: ZoneChannel
): number[] | null {
  if (channel === 'power') {
    if (item.powerZoneSeconds && item.powerZoneSeconds.length > 0) {
      return item.powerZoneSeconds;
    }
    if (item.fullSummary?.powerZones && item.fullSummary.powerZones.length > 0) {
      return item.fullSummary.powerZones.map((z) => z.seconds || 0);
    }
    return null;
  }
  if (channel === 'hr') {
    if (item.hrZoneSeconds && item.hrZoneSeconds.length > 0) {
      return item.hrZoneSeconds;
    }
    if (item.fullSummary?.hrZones && item.fullSummary.hrZones.length > 0) {
      return item.fullSummary.hrZones.map((z) => z.seconds || 0);
    }
    return null;
  }
  if (item.paceZoneSeconds && item.paceZoneSeconds.length > 0) {
    return item.paceZoneSeconds;
  }
  if (item.fullSummary?.paceZones && item.fullSummary.paceZones.length > 0) {
    return item.fullSummary.paceZones.map((z) => z.seconds || 0);
  }
  return null;
}

export const TimeInZoneTrendsAnalysis: React.FC<TimeInZoneTrendsAnalysisProps> = ({
  isExpanded,
  setIsExpanded,
  history,
  powerZoneDefinitions = DEFAULT_POWER_ZONES,
  hrZoneDefinitions = DEFAULT_HR_ZONES,
  pmcSportFilter = 'included',
  setPmcSportFilter,
  availableSports = ALL_SPORTS_ORDER,
  pmcIncludedSports,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);
  const [periodMode, setPeriodMode] = useState<PeriodMode>('weekly');
  const [windowMode, setWindowMode] = useState<WindowMode>('12w');
  const [scaleMode, setScaleMode] = useState<ScaleMode>('hours');
  const [selectedChannel, setSelectedChannel] = useState<ZoneChannel | null>(null);

  const scopedHistory = useMemo(() => {
    const cutoffStr =
      windowMode === 'all'
        ? null
        : format(subDays(new Date(), windowMode === '12w' ? 84 : 180), 'yyyy-MM-dd');

    return history.filter((item) => {
      const sport = (item.sportCategory || 'cycling') as SportCategory;
      if (pmcSportFilter === 'included') {
        if (pmcIncludedSports && pmcIncludedSports[sport] === false) return false;
      } else if (sport !== pmcSportFilter) {
        return false;
      }
      if (cutoffStr && item.date < cutoffStr) return false;
      return true;
    });
  }, [history, windowMode, pmcSportFilter, pmcIncludedSports]);

  const channelAvailability = useMemo(() => {
    let hasPower = false;
    let hasHr = false;
    let hasPace = false;

    for (const item of scopedHistory) {
      if (!hasPower) {
        const p = getZoneArrayForActivity(item, 'power');
        if (p && p.some((s) => s > 0)) hasPower = true;
      }
      if (!hasHr) {
        const h = getZoneArrayForActivity(item, 'hr');
        if (h && h.some((s) => s > 0)) hasHr = true;
      }
      if (!hasPace) {
        const pa = getZoneArrayForActivity(item, 'pace');
        if (pa && pa.some((s) => s > 0)) hasPace = true;
      }
      if (hasPower && hasHr && hasPace) break;
    }

    return { hasPower, hasHr, hasPace };
  }, [scopedHistory]);

  const isMultisportWindow = useMemo(() => {
    const sports = new Set<SportCategory>();
    for (const item of scopedHistory) {
      sports.add((item.sportCategory || 'cycling') as SportCategory);
      if (sports.size > 1) return true;
    }
    return false;
  }, [scopedHistory]);

  const activeChannel: ZoneChannel = useMemo(() => {
    if (selectedChannel === 'power' && channelAvailability.hasPower) return 'power';
    if (selectedChannel === 'hr' && channelAvailability.hasHr) return 'hr';
    if (selectedChannel === 'pace' && channelAvailability.hasPace) return 'pace';

    if (pmcSportFilter === 'cycling') {
      if (channelAvailability.hasPower) return 'power';
      if (channelAvailability.hasHr) return 'hr';
      if (channelAvailability.hasPace) return 'pace';
    } else if (pmcSportFilter === 'running' || pmcSportFilter === 'swimming') {
      if (channelAvailability.hasPace) return 'pace';
      if (channelAvailability.hasHr) return 'hr';
      if (channelAvailability.hasPower) return 'power';
    } else if (pmcSportFilter !== 'included') {
      if (channelAvailability.hasHr) return 'hr';
      if (channelAvailability.hasPace) return 'pace';
      if (channelAvailability.hasPower) return 'power';
    } else if (isMultisportWindow && channelAvailability.hasHr) {
      return 'hr';
    }

    if (channelAvailability.hasPower) return 'power';
    if (channelAvailability.hasHr) return 'hr';
    if (channelAvailability.hasPace) return 'pace';
    return selectedChannel || 'hr';
  }, [selectedChannel, channelAvailability, pmcSportFilter, isMultisportWindow]);

  const zoneSeries = useMemo<ZoneSeriesDef[]>(() => {
    if (activeChannel === 'power') {
      return powerZoneDefinitions.map((z, idx) => ({
        key: `z${idx}`,
        label: z.name,
        color: z.color,
      }));
    }
    if (activeChannel === 'hr') {
      return hrZoneDefinitions.map((z, idx) => ({
        key: `z${idx}`,
        label: z.name,
        color: z.color,
      }));
    }
    return DEFAULT_PACE_ZONE_META;
  }, [activeChannel, powerZoneDefinitions, hrZoneDefinitions]);

  const { chartRows, intensitySplit } = useMemo(() => {
    const buckets: Record<
      string,
      {
        startDate: Date;
        label: string;
        zoneSeconds: number[];
        totalSeconds: number;
      }
    > = {};

    const numZones = zoneSeries.length;
    const totalZoneSeconds = new Array(numZones).fill(0);

    for (const item of scopedHistory) {
      const zArr = getZoneArrayForActivity(item, activeChannel);
      if (!zArr || zArr.every((v) => v <= 0)) continue;

      const date = parseLocalDate(item.date);
      const startOfPeriod =
        periodMode === 'weekly'
          ? startOfWeek(date, { weekStartsOn: 1 })
          : startOfMonth(date);
      const key =
        periodMode === 'weekly'
          ? format(startOfPeriod, 'yyyy-MM-dd')
          : format(startOfPeriod, 'yyyy-MM');
      const label =
        periodMode === 'weekly'
          ? format(startOfPeriod, 'MMM d')
          : format(startOfPeriod, 'MMM yyyy');

      if (!buckets[key]) {
        buckets[key] = {
          startDate: startOfPeriod,
          label,
          zoneSeconds: new Array(numZones).fill(0),
          totalSeconds: 0,
        };
      }

      for (let i = 0; i < Math.min(numZones, zArr.length); i++) {
        const sec = Math.max(0, zArr[i] || 0);
        buckets[key].zoneSeconds[i] += sec;
        buckets[key].totalSeconds += sec;
        totalZoneSeconds[i] += sec;
      }
    }

    const sortedBuckets = Object.values(buckets).sort(
      (a, b) => a.startDate.getTime() - b.startDate.getTime()
    );

    const rows = sortedBuckets.map((b) => {
      const row: Record<string, any> = {
        label: b.label,
        totalHours: Number((b.totalSeconds / 3600).toFixed(2)),
        totalSeconds: b.totalSeconds,
      };
      for (let i = 0; i < numZones; i++) {
        const sec = b.zoneSeconds[i];
        row[`z${i}`] =
          scaleMode === 'percent'
            ? b.totalSeconds > 0
              ? Number(((sec / b.totalSeconds) * 100).toFixed(1))
              : 0
            : Number((sec / 3600).toFixed(2));
        row[`z${i}_hours`] = Number((sec / 3600).toFixed(2));
        row[`z${i}_pct`] =
          b.totalSeconds > 0 ? Number(((sec / b.totalSeconds) * 100).toFixed(1)) : 0;
      }
      return row;
    });

    const grandTotalSec = totalZoneSeconds.reduce((sum, v) => sum + v, 0);
    const lowSec = (totalZoneSeconds[0] || 0) + (totalZoneSeconds[1] || 0);
    const midSec = (totalZoneSeconds[2] || 0) + (totalZoneSeconds[3] || 0);
    const highSec = totalZoneSeconds.slice(4).reduce((sum, v) => sum + v, 0);

    return {
      chartRows: rows,
      intensitySplit: {
        totalHours: grandTotalSec / 3600,
        lowPct: grandTotalSec > 0 ? Math.round((lowSec / grandTotalSec) * 100) : 0,
        midPct: grandTotalSec > 0 ? Math.round((midSec / grandTotalSec) * 100) : 0,
        highPct: grandTotalSec > 0 ? Math.round((highSec / grandTotalSec) * 100) : 0,
      },
    };
  }, [scopedHistory, activeChannel, periodMode, scaleMode, zoneSeries.length]);

  const handleExport = async () => {
    if (containerRef.current) {
      const fileName = `Velo_TimeInZone_${new Date().getTime()}.png`;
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

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader
        icon={Layers}
        title="Time-in-Zone Distribution"
        description="Weekly and monthly intensity balance across Power, Heart Rate, and Pace training zones"
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: 'Time-in-Zone Distribution',
          description:
            'Aggregates time spent across your Power (Z1–Z7), Heart Rate (Z1–Z5), and Pace zones by week or month. Switch between Hours and % Share to audit aerobic base volume (Z1–Z2), tempo/threshold loading (Z3–Z4), and high-intensity VO2/anaerobic work (Z5+).',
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
              {/* Top Controls */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 export-ignore">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Period Mode */}
                  <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
                    {(['weekly', 'monthly'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPeriodMode(p)}
                        className={cn(
                          'px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                          periodMode === p
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  {/* Date Window */}
                  <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
                    {(
                      [
                        { id: '12w', label: '12W' },
                        { id: '6m', label: '6M' },
                        { id: 'all', label: 'ALL' },
                      ] as const
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWindowMode(w.id)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                          windowMode === w.id
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Zone Channel Selector */}
                  <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
                    {(
                      [
                        { id: 'power', label: 'Power' },
                        { id: 'hr', label: 'Heart Rate' },
                        { id: 'pace', label: 'Pace' },
                      ] as const
                    ).map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setSelectedChannel(ch.id)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                          activeChannel === ch.id
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>

                  {/* Hours vs % Scale */}
                  <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
                    {(
                      [
                        { id: 'hours', label: 'Hours' },
                        { id: 'percent', label: '% Share' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setScaleMode(s.id)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                          scaleMode === s.id
                            ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                            : 'text-app-muted hover:text-app-text'
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sport Filter Capsules */}
              {setPmcSportFilter && (
                <div className="export-ignore">
                  <ScrollableCapsules ariaLabel="Time in Zone Sport Filter">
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
                    {availableSports.map((sport) => {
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

              {/* Stacked Bar Chart */}
              {chartRows.length === 0 ? (
                <div className={cn('rounded-2xl border border-dashed border-app-border flex flex-col items-center justify-center text-center px-6 gap-2 bg-app-bg/20', isFullscreen ? 'h-[calc(100vh-390px)] min-h-[260px]' : 'h-[260px]')}>
                  <Layers className="w-6 h-6 text-app-muted" />
                  <p className="text-xs font-bold uppercase tracking-widest text-app-muted">
                    No {activeChannel === 'power' ? 'Power' : activeChannel === 'hr' ? 'Heart Rate' : 'Pace'} Zone Data in Selected Scope
                  </p>
                  <p className="text-[11px] text-app-muted max-w-md">
                    Switch channels above or widen the timeframe/sport filter to inspect zone distribution across saved sessions.
                  </p>
                </div>
              ) : (
                <div className={cn('w-full min-w-0', isFullscreen ? 'h-[calc(100vh-390px)] min-h-[340px]' : 'h-[340px] min-h-[340px]')}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={340}>
                    <BarChart data={chartRows}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="var(--app-muted)"
                        fontSize={10}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="var(--app-muted)"
                        fontSize={10}
                        axisLine={false}
                        tickLine={false}
                        domain={scaleMode === 'percent' ? [0, 100] : ['auto', 'auto']}
                        tickFormatter={(val) =>
                          scaleMode === 'percent' ? `${Math.round(val)}%` : `${Number(val).toFixed(1)}H`
                        }
                      />
                      <Tooltip
                        cursor={{ fill: 'var(--app-border)', opacity: 0.15 }}
                        content={({ active, payload, label }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const row = payload[0]?.payload;
                          if (!row) return null;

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
                              className="p-3 space-y-1.5 min-w-[210px]"
                            >
                              <div className="flex items-center justify-between gap-4 border-b border-app-border/50 pb-1">
                                <span className="font-bold text-app-text">{label}</span>
                                <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                                  {row.totalHours} H TOTAL
                                </span>
                              </div>
                              <div className="space-y-1">
                                {[...zoneSeries].reverse().map((z) => {
                                  const hrs = row[`${z.key}_hours`] || 0;
                                  const pct = row[`${z.key}_pct`] || 0;
                                  if (hrs === 0 && pct === 0) return null;
                                  return (
                                    <div key={z.key} className="flex items-center justify-between gap-3">
                                      <span className="flex items-center gap-1.5 text-app-muted truncate max-w-[130px]">
                                        <span
                                          className="w-2 h-2 rounded-full shrink-0"
                                          style={{ backgroundColor: z.color }}
                                        />
                                        {z.label}
                                      </span>
                                      <span className="font-mono text-app-text tabular-nums">
                                        {hrs.toFixed(1)} H ({pct.toFixed(0)}%)
                                      </span>
                                    </div>
                                  );
                                })}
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
                      {zoneSeries.map((z, idx) => (
                        <Bar
                          key={z.key}
                          dataKey={z.key}
                          stackId="zones"
                          name={z.label}
                          fill={z.color}
                          radius={idx === zoneSeries.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Bottom Intensity Polarization KPIs */}
              <div className={cn('grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 border-t border-app-border/50', isFullscreen ? 'pt-4' : 'pt-6 sm:pt-8')}>
                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-app-text tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>
                    {intensitySplit.totalHours.toFixed(1)}
                    <span className="text-[10px] ml-1 uppercase font-bold text-app-muted">H</span>
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">
                    Tracked Zone Time
                  </div>
                </div>

                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-emerald-500 tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>
                    {intensitySplit.lowPct}%
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">
                    Aerobic Base (Z1–Z2)
                  </div>
                </div>

                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-orange-500 tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>
                    {intensitySplit.midPct}%
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">
                    Tempo / Threshold (Z3–Z4)
                  </div>
                </div>

                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-red-500 tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>
                    {intensitySplit.highPct}%
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">
                    High Intensity (Z5+)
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
