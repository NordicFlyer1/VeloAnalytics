import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Image, TrendingUp } from 'lucide-react';
import { 
  ResponsiveContainer, 
  LineChart, 
  CartesianGrid, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  Line 
} from 'recharts';
import { format, startOfMonth, subDays } from 'date-fns';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { ActivitySummary, HistoricalActivity, PowerCurvePoint } from '../../types';
import { exportComponentAsImage } from '../../lib/chartExport';
import { METRIC_COLORS } from '../../constants/metricColors';
import { cn } from '../../lib/utils';

interface PowerCurveAnalysisProps {
  isPowerCurveExpanded: boolean;
  setIsPowerCurveExpanded: (expanded: boolean) => void;
  selectedHistoryIds: string[];
  setSelectedHistoryIds: (ids: string[]) => void;
  summary: ActivitySummary | null;
  allTimeBestCurve: PowerCurvePoint[];
  rolling90DayBestCurve: PowerCurvePoint[];
  getComparisonCurves: () => { id: string, name: string, curve: PowerCurvePoint[] }[];
  mmpCurveRef: React.RefObject<HTMLDivElement>;
  theme: 'light' | 'dark';
  history?: HistoricalActivity[];
  onSelectActivity?: (id: string) => void;
}

type CurveViewMode = 'mmp' | 'seasonal';
type SeasonalRange = '90d' | '180d' | '1y' | 'all';
type SeasonalGranularity = 'monthly' | 'sessions';

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getPeakAt(curve: PowerCurvePoint[] | undefined, durationSec: number): number | null {
  if (!curve || curve.length === 0) return null;
  const pt = curve.find(p => p.duration === durationSec);
  return pt && pt.power > 0 ? Math.round(pt.power) : null;
}

export const PowerCurveAnalysis: React.FC<PowerCurveAnalysisProps> = ({
  isPowerCurveExpanded,
  setIsPowerCurveExpanded,
  selectedHistoryIds,
  setSelectedHistoryIds,
  summary,
  allTimeBestCurve,
  rolling90DayBestCurve,
  getComparisonCurves,
  mmpCurveRef,
  theme,
  history = [],
  onSelectActivity,
}) => {
  const [viewMode, setViewMode] = useState<CurveViewMode>('mmp');
  const [seasonalRange, setSeasonalRange] = useState<SeasonalRange>('180d');
  const [granularity, setGranularity] = useState<SeasonalGranularity>('monthly');
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isPowerCurveExpanded, setIsPowerCurveExpanded);

  const seasonalData = useMemo(() => {
    const cutoffStr =
      seasonalRange === 'all'
        ? null
        : format(
            subDays(new Date(), seasonalRange === '90d' ? 90 : seasonalRange === '180d' ? 180 : 365),
            'yyyy-MM-dd'
          );

    const powerSessions = history
      .filter((h) => {
        const sport = h.sportCategory || 'cycling';
        if (sport !== 'cycling' && (h.avgPower || 0) <= 0) return false;
        if (cutoffStr && h.date < cutoffStr) return false;
        const curve = h.powerCurve || h.fullSummary?.powerCurve;
        return Boolean((curve && curve.length > 0) || (h.cp && h.cp > 0));
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    if (granularity === 'sessions') {
      return powerSessions.map((h) => {
        const curve = h.powerCurve || h.fullSummary?.powerCurve;
        return {
          id: h.id,
          key: h.id,
          label: format(parseLocalDate(h.date), 'MMM d'),
          fullLabel: `${format(parseLocalDate(h.date), 'MMM d, yyyy')} — ${h.name}`,
          p1m: getPeakAt(curve, 60),
          p5m: getPeakAt(curve, 300),
          p20m: getPeakAt(curve, 1200),
          cp: h.cp && h.cp > 0 ? Math.round(h.cp) : null,
        };
      });
    }

    const monthlyBuckets: Record<
      string,
      {
        startDate: Date;
        label: string;
        p1m: number | null;
        p5m: number | null;
        p20m: number | null;
        cp: number | null;
        sessions: number;
      }
    > = {};

    for (const h of powerSessions) {
      const curve = h.powerCurve || h.fullSummary?.powerCurve;
      const d = parseLocalDate(h.date);
      const monthStart = startOfMonth(d);
      const key = format(monthStart, 'yyyy-MM');
      if (!monthlyBuckets[key]) {
        monthlyBuckets[key] = {
          startDate: monthStart,
          label: format(monthStart, 'MMM yyyy'),
          p1m: null,
          p5m: null,
          p20m: null,
          cp: null,
          sessions: 0,
        };
      }
      const bucket = monthlyBuckets[key];
      bucket.sessions += 1;

      const v1 = getPeakAt(curve, 60);
      const v5 = getPeakAt(curve, 300);
      const v20 = getPeakAt(curve, 1200);
      const vCp = h.cp && h.cp > 0 ? Math.round(h.cp) : null;

      if (v1 !== null) bucket.p1m = Math.max(bucket.p1m ?? 0, v1);
      if (v5 !== null) bucket.p5m = Math.max(bucket.p5m ?? 0, v5);
      if (v20 !== null) bucket.p20m = Math.max(bucket.p20m ?? 0, v20);
      if (vCp !== null) bucket.cp = Math.max(bucket.cp ?? 0, vCp);
    }

    return Object.entries(monthlyBuckets)
      .sort((a, b) => a[1].startDate.getTime() - b[1].startDate.getTime())
      .map(([key, b]) => ({
        id: undefined as string | undefined,
        key,
        label: b.label,
        fullLabel: `${b.label} (${b.sessions} sessions)`,
        p1m: b.p1m,
        p5m: b.p5m,
        p20m: b.p20m,
        cp: b.cp,
      }));
  }, [history, seasonalRange, granularity]);

  const seasonalBests = useMemo(() => {
    const maxOf = (fn: (pt: (typeof seasonalData)[number]) => number | null) => {
      const vals = seasonalData.map(fn).filter((v): v is number => v !== null && v > 0);
      return vals.length > 0 ? Math.max(...vals) : null;
    };
    return {
      best1m: maxOf((p) => p.p1m),
      best5m: maxOf((p) => p.p5m),
      best20m: maxOf((p) => p.p20m),
      peakCp: maxOf((p) => p.cp),
    };
  }, [seasonalData]);

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (mmpCurveRef.current) {
          const fileName = `Velo_PowerCurve_${summary?.name || 'Activity'}_${new Date().getTime()}.png`;
          await exportComponentAsImage(mmpCurveRef.current, fileName);
        }
      }
    }
  ];

  return (
    <PanelFrame ref={mmpCurveRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={Zap}
        title="Power Curve & Seasonal Peaks"
        description="Mean maximal power across durations plus seasonal 1M, 5M, 20M, and Critical Power progression"
        isExpanded={isPowerCurveExpanded}
        onToggle={() => setIsPowerCurveExpanded(!isPowerCurveExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Power Curve & Seasonal Peaks",
          description: "Compares maximum power outputs across durations (1S to 60M) against your 90-day and all-time bests, or switch to Seasonal Peak Trend to track monthly or per-session progression for 1M, 5M, 20M peaks and Critical Power (CP)."
        }}
      />

      <AnimatePresence>
        {isPowerCurveExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex-1' : 'overflow-hidden'}
          >
            <div className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 export-ignore">
                {history.length > 0 && (
                  <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border w-fit">
                    <button
                      type="button"
                      onClick={() => setViewMode('mmp')}
                      className={cn(
                        'px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                        viewMode === 'mmp'
                          ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                          : 'text-app-muted hover:text-app-text'
                      )}
                    >
                      MMP Curve
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('seasonal')}
                      className={cn(
                        'flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                        viewMode === 'seasonal'
                          ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                          : 'text-app-muted hover:text-app-text'
                      )}
                    >
                      <TrendingUp className="w-3 h-3" />
                      <span>Seasonal Peak Trend</span>
                    </button>
                  </div>
                )}

                {viewMode === 'mmp' && selectedHistoryIds.length >= 2 && (
                  <div className="flex items-center gap-4">
                    <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">
                      OVERLAYING {selectedHistoryIds.length} ACTIVITIES
                    </div>
                    <button 
                      onClick={() => setSelectedHistoryIds([])}
                      className="px-3 py-1.5 bg-white/[0.05] border border-app-border rounded-full text-[10px] font-bold uppercase tracking-widest text-orange-500 hover:bg-orange-500/10 transition-all"
                    >
                      CLEAR COMPARISON
                    </button>
                  </div>
                )}

                {viewMode === 'seasonal' && (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
                      {(['90d', '180d', '1y', 'all'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setSeasonalRange(r)}
                          className={cn(
                            'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                            seasonalRange === r
                              ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                              : 'text-app-muted hover:text-app-text'
                          )}
                        >
                          {r.toUpperCase()}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
                      {(
                        [
                          { id: 'monthly', label: 'Monthly Best' },
                          { id: 'sessions', label: 'Per Session' },
                        ] as const
                      ).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGranularity(g.id)}
                          className={cn(
                            'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap',
                            granularity === g.id
                              ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                              : 'text-app-muted hover:text-app-text'
                          )}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {viewMode === 'mmp' ? (
                <>
                  <div className={cn('w-full min-w-0', isFullscreen ? 'h-[calc(100vh-330px)] min-h-[360px]' : 'h-[400px] min-h-[400px]')}>
                    <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={360}>
                      <LineChart data={(() => {
                        const durations = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600];
                        const comparisons = getComparisonCurves();
                        return durations.map(d => {
                          const point: any = { duration: d };
                          const current = summary?.powerCurve?.find(p => p.duration === d);
                          if (current) point.current = current.power;
                          
                          const allTime = allTimeBestCurve.find(p => p.duration === d);
                          if (allTime) point.allTime = allTime.power;

                          const ninetyDay = rolling90DayBestCurve.find(p => p.duration === d);
                          if (ninetyDay) point.ninetyDay = ninetyDay.power;

                          comparisons.forEach(comp => {
                            const p = comp.curve.find(cp => cp.duration === d);
                            if (p) point[comp.id] = p.power;
                          });
                          
                          return point;
                        });
                      })()}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" vertical={false} />
                        <XAxis 
                          dataKey="duration" 
                          type="number" 
                          scale="log" 
                          domain={[1, 3600]} 
                          ticks={[1, 2, 5, 10, 30, 60, 300, 600, 1200, 3600]}
                          tickFormatter={(tick) => {
                            if (tick < 60) return `${tick}S`;
                            if (tick < 3600) return `${tick / 60}M`;
                            return `${tick / 3600}H`;
                          }}
                          stroke="var(--app-muted)"
                          fontSize={10}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis stroke="var(--app-muted)" fontSize={10} unit="W" axisLine={false} tickLine={false} />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'var(--app-tooltip-bg)', 
                            backdropFilter: 'blur(8px)',
                            WebkitBackdropFilter: 'blur(8px)',
                            border: '1px solid var(--app-border)', 
                            borderRadius: '12px', 
                            fontSize: '12px', 
                            color: 'var(--app-text)',
                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                          }}
                          labelStyle={{ color: 'var(--app-text)', fontWeight: 'bold', marginBottom: '4px', textTransform: 'uppercase', fontSize: '10px', letterSpacing: '0.05em' }}
                          labelFormatter={(label) => {
                            const d = Number(label);
                            if (d < 60) return `${d} SECONDS`;
                            if (d < 3600) return `${d / 60} MINUTES`;
                            return `${d / 3600} HOURS`;
                          }}
                          formatter={(value: any) => [`${Math.round(value)} W`, 'Power']}
                        />
                        <Legend 
                          verticalAlign="top" 
                          align="right" 
                          iconType="circle"
                          wrapperStyle={{ 
                            fontSize: '10px', 
                            textTransform: 'uppercase', 
                            letterSpacing: '0.1em', 
                            paddingBottom: '20px', 
                            color: 'var(--app-muted)' 
                          }}
                        />
                        <Line type="monotone" dataKey="current" name="CURRENT ACTIVITY" stroke={METRIC_COLORS.power.hex} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                        <Line type="monotone" dataKey="allTime" name="ALL-TIME BEST" stroke={theme === 'dark' ? '#f8fafc' : '#1e293b'} strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
                        <Line type="monotone" dataKey="ninetyDay" name="90-DAY BEST" stroke={METRIC_COLORS.powerCurve90d.hex} strokeWidth={1.5} strokeDasharray="5 5" dot={false} />
                        
                        {getComparisonCurves().map((comp, i) => (
                          <Line 
                            key={comp.id}
                            type="monotone" 
                            dataKey={comp.id} 
                            name={comp.name} 
                            stroke={[
                              METRIC_COLORS.comparisonSlot1.hex,
                              METRIC_COLORS.comparisonSlot2.hex,
                              METRIC_COLORS.comparisonSlot3.hex,
                              METRIC_COLORS.comparisonSlot4.hex,
                            ][i % 4]} 
                            strokeWidth={1.5} 
                            strokeDasharray="2 2"
                            dot={false} 
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-4">
                    {[5, 60, 300, 600, 1200, 1800, 3600].map(d => {
                      const p = summary?.powerCurve?.find(cp => cp.duration === d);
                      return (
                        <div key={d} className="bg-app-card/50 border border-app-border rounded-xl p-3 text-center">
                          <div className="text-[10px] text-app-muted uppercase tracking-widest mb-1">
                            {d < 60 ? `${d}S` : d < 3600 ? `${d / 60}M` : `${d / 3600}H`}
                          </div>
                          <div className="text-sm font-bold text-app-text">
                            {p ? `${p.power} W` : '-'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  {seasonalData.length === 0 ? (
                    <div className={cn('rounded-2xl border border-dashed border-app-border flex flex-col items-center justify-center text-center px-6 gap-2 bg-app-bg/20', isFullscreen ? 'h-[calc(100vh-330px)] min-h-[320px]' : 'h-[320px]')}>
                      <TrendingUp className="w-6 h-6 text-app-muted" />
                      <p className="text-xs font-bold uppercase tracking-widest text-app-muted">
                        No Seasonal Power Curve History in Range
                      </p>
                      <p className="text-[11px] text-app-muted max-w-md">
                        Upload or sync power-meter cycling sessions within the selected window to chart 1M, 5M, 20M, and CP trends.
                      </p>
                    </div>
                  ) : (
                    <div className={cn('w-full min-w-0', isFullscreen ? 'h-[calc(100vh-330px)] min-h-[320px]' : 'h-[360px] min-h-[360px]')}>
                      <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={320}>
                        <LineChart
                          data={seasonalData}
                          onClick={(state: any) => {
                            const pt = state?.activePayload?.[0]?.payload;
                            if (pt?.id && onSelectActivity) {
                              onSelectActivity(pt.id);
                            }
                          }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" vertical={false} />
                          <XAxis
                            dataKey="key"
                            stroke="var(--app-muted)"
                            fontSize={10}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(k) => seasonalData.find((d) => d.key === k)?.label || ''}
                          />
                          <YAxis stroke="var(--app-muted)" fontSize={10} unit="W" axisLine={false} tickLine={false} domain={['auto', 'auto']} />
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
                            labelStyle={{ color: 'var(--app-text)', fontWeight: 'bold', marginBottom: '4px', fontSize: '11px' }}
                            labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullLabel || ''}
                            formatter={(value: any, name: string) => [`${Math.round(Number(value))} W`, name]}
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
                          <Line type="monotone" dataKey="p1m" name="1M PEAK" stroke={METRIC_COLORS.peakPower1m.hex} strokeWidth={1.75} dot={{ r: 2.5 }} connectNulls />
                          <Line type="monotone" dataKey="p5m" name="5M PEAK" stroke={METRIC_COLORS.peakPower5m.hex} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls />
                          <Line type="monotone" dataKey="p20m" name="20M PEAK" stroke={METRIC_COLORS.peakPower20m.hex} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls />
                          <Line type="monotone" dataKey="cp" name="SESSION CP" stroke={METRIC_COLORS.criticalPower.hex} strokeWidth={1.75} strokeDasharray="4 4" dot={false} connectNulls />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-app-card/50 border border-app-border rounded-xl p-3 text-center">
                      <div className="text-[10px] text-app-muted uppercase tracking-widest mb-1">1M Peak</div>
                      <div className="text-sm font-bold" style={{ color: METRIC_COLORS.peakPower1m.hex }}>
                        {seasonalBests.best1m ? `${seasonalBests.best1m} W` : '—'}
                      </div>
                    </div>
                    <div className="bg-app-card/50 border border-app-border rounded-xl p-3 text-center">
                      <div className="text-[10px] text-app-muted uppercase tracking-widest mb-1">5M Peak</div>
                      <div className="text-sm font-bold" style={{ color: METRIC_COLORS.peakPower5m.hex }}>
                        {seasonalBests.best5m ? `${seasonalBests.best5m} W` : '—'}
                      </div>
                    </div>
                    <div className="bg-app-card/50 border border-app-border rounded-xl p-3 text-center">
                      <div className="text-[10px] text-app-muted uppercase tracking-widest mb-1">20M Peak</div>
                      <div className="text-sm font-bold" style={{ color: METRIC_COLORS.peakPower20m.hex }}>
                        {seasonalBests.best20m ? `${seasonalBests.best20m} W` : '—'}
                      </div>
                    </div>
                    <div className="bg-app-card/50 border border-app-border rounded-xl p-3 text-center">
                      <div className="text-[10px] text-app-muted uppercase tracking-widest mb-1">Peak CP</div>
                      <div className="text-sm font-bold" style={{ color: METRIC_COLORS.criticalPower.hex }}>
                        {seasonalBests.peakCp ? `${seasonalBests.peakCp} W` : '—'}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};

