import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LineChart as LineChartIcon, Image } from 'lucide-react';
import { 
  ComposedChart, 
  Bar, 
  Line, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  ReferenceArea,
  ReferenceLine
} from 'recharts';
import { format } from 'date-fns';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { cn } from '../../lib/utils';
import { exportComponentAsImage } from '../../lib/chartExport';
import { SportCategory } from '../../types';
import { ALL_SPORTS_ORDER, SPORT_CONFIG } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface PmcAnalysisProps {
  isPmcExpanded: boolean;
  setIsPmcExpanded: (expanded: boolean) => void;
  currentPMC: any;
  pmcData: any[];
  pmcFocus: string | null;
  setPmcFocus: (focus: string | null) => void;
  pmcDateRange: 'all' | '1year' | '6months' | '3months' | '6weeks';
  setPmcDateRange: (range: 'all' | '1year' | '6months' | '3months' | '6weeks') => void;
  pmcSportFilter?: 'included' | SportCategory;
  setPmcSportFilter?: (filter: 'included' | SportCategory) => void;
  availableSports?: SportCategory[];
}

export const PmcAnalysis: React.FC<PmcAnalysisProps> = ({
  isPmcExpanded,
  setIsPmcExpanded,
  currentPMC,
  pmcData,
  pmcFocus,
  setPmcFocus,
  pmcDateRange,
  setPmcDateRange,
  pmcSportFilter = 'included',
  setPmcSportFilter,
  availableSports = ALL_SPORTS_ORDER
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(
    isPmcExpanded,
    setIsPmcExpanded
  );

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_PMC_Full_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      }
    }
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={LineChartIcon}
        title="PMC Analysis"
        description="Performance Management Chart showing fitness, fatigue, form, and daily training impulse"
        isExpanded={isPmcExpanded}
        onToggle={() => setIsPmcExpanded(!isPmcExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "PMC Analysis & Training Impulse",
          description: "Tracks continuous Long-Term Stress (Fitness), Short-Term Stress (Fatigue), and Stress Balance (Form) over time, driven by your daily training dose (BikeScore™ / PaceLoad / HRSS / sRPE) and Relative Intensity (RI) impulse history."
        }}
      />

      <AnimatePresence>
        {isPmcExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex flex-col flex-1 min-h-0' : 'overflow-hidden'}
          >
            <div className={cn(isFullscreen ? 'flex flex-col flex-1 min-h-0 space-y-4' : 'space-y-6')}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 export-ignore">
                {/* Range Selector - Aligned under Title (Top Left) */}
                <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border w-full md:w-auto overflow-x-auto sm:overflow-x-visible">
                  {[
                    { id: 'all', label: 'ALL' },
                    { id: '1year', label: '1Y' },
                    { id: '6months', label: '6M' },
                    { id: '3months', label: '3M' },
                    { id: '6weeks', label: '6W' }
                  ].map(range => (
                    <button
                      key={range.id}
                      onClick={() => setPmcDateRange(range.id as any)}
                      className={cn(
                        "flex-1 md:flex-none px-3 md:px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap",
                        pmcDateRange === range.id 
                          ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                          : "text-app-muted hover:text-app-text"
                      )}
                    >
                      {range.label}
                    </button>
                  ))}
                </div>

                {/* Sport Scope Filter */}
                {setPmcSportFilter && (
                  <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border overflow-x-auto no-scrollbar max-w-full">
                    <button
                      onClick={() => setPmcSportFilter('included')}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                        pmcSportFilter === 'included'
                          ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                          : "text-app-muted hover:text-app-text"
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
                          onClick={() => setPmcSportFilter(sport)}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                            active
                              ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                              : "text-app-muted hover:text-app-text"
                          )}
                        >
                          {!active && (
                            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                          )}
                          {meta.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Top Canvas: Pure Banister Impulse-Response Curves (Fitness, Fatigue, Form) */}
              <div
                className={
                  isFullscreen
                    ? 'flex-1 min-h-[280px] h-[calc(100vh-440px)] w-full min-w-0'
                    : 'h-[310px] w-full min-w-0'
                }
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={pmcData} syncId="velo-pmc-sync">
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" vertical={false} />
                    <XAxis 
                      dataKey="date" 
                      stroke="var(--app-muted)" 
                      fontSize={10} 
                      tickFormatter={(str) => {
                        const [y, m, d] = str.split('-').map(Number);
                        return format(new Date(y, m - 1, d), 'MMM d');
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      yAxisId="fitness" 
                      stroke="var(--app-muted)" 
                      fontSize={10} 
                      axisLine={false} 
                      tickLine={false} 
                      domain={['auto', 'auto']}
                    />
                    <YAxis 
                      yAxisId="form" 
                      orientation="right" 
                      stroke="var(--app-muted)" 
                      fontSize={10} 
                      axisLine={false} 
                      tickLine={false} 
                    />
                    <ReferenceLine yAxisId="form" y={0} stroke="var(--app-border)" strokeDasharray="3 3" />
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
                      labelFormatter={(label, payload) => {
                        const isPredictive = payload?.[0]?.payload?.isPredictive;
                        const [y, m, d] = label.split('-').map(Number);
                        const date = format(new Date(y, m - 1, d), 'EEEE, MMMM d, yyyy');
                        return isPredictive ? `${date} (Projected)` : date;
                      }}
                      formatter={(value: any, name: string) => {
                        return [`${Number(value).toFixed(1)} PTS`, name];
                      }}
                    />
                    <Legend 
                      verticalAlign="top" 
                      height={36}
                      onMouseEnter={(e) => setPmcFocus(e.dataKey as string)}
                      onMouseLeave={() => setPmcFocus(null)}
                      wrapperStyle={{ 
                        paddingTop: '6px',
                        fontSize: '10px', 
                        textTransform: 'uppercase', 
                        letterSpacing: '0.1em', 
                        color: 'var(--app-muted)' 
                      }}
                    />
                    {pmcData.some(d => d.isPredictive) && (() => {
                      const firstPredictive = pmcData.find(d => d.isPredictive);
                      if (firstPredictive) {
                        return (
                          <ReferenceArea 
                            yAxisId="fitness"
                            x1={firstPredictive.date} 
                            fill="rgba(249, 115, 22, 0.05)" 
                            stroke="none"
                            label={{ 
                              value: 'PREDICTED DECAY', 
                              position: 'insideTopRight', 
                              fill: 'var(--app-muted)', 
                              fontSize: 9, 
                              fontWeight: 'bold',
                              letterSpacing: '0.1em',
                              offset: 10
                            }}
                          />
                        );
                      }
                      return null;
                    })()}
                    <Line 
                      yAxisId="fitness" 
                      type="monotone" 
                      dataKey="lts" 
                      stroke={METRIC_COLORS.fitnessLts.hex} 
                      strokeWidth={pmcFocus === 'lts' ? 3.5 : 2} 
                      opacity={pmcFocus === 'lts' ? 1 : pmcFocus ? 0.2 : 1}
                      dot={false} 
                      name="FITNESS (LTS)" 
                    />
                    <Line 
                      yAxisId="fitness" 
                      type="monotone" 
                      dataKey="sts" 
                      stroke={METRIC_COLORS.fatigueSts.hex} 
                      strokeWidth={pmcFocus === 'sts' ? 3.5 : 2} 
                      opacity={pmcFocus === 'sts' ? 1 : pmcFocus ? 0.2 : 1}
                      dot={false} 
                      name="FATIGUE (STS)" 
                    />
                    <Area 
                      yAxisId="form" 
                      type="monotone" 
                      dataKey="sb" 
                      fill={METRIC_COLORS.formSb.hex} 
                      stroke={METRIC_COLORS.formSb.hex} 
                      strokeWidth={pmcFocus === 'sb' ? 2.5 : 1}
                      fillOpacity={pmcFocus === 'sb' ? 0.35 : 0.12} 
                      opacity={pmcFocus === 'sb' ? 1 : pmcFocus ? 0.2 : 1}
                      name="FORM (SB)" 
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* Sub-Lane Divider & Legends */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-app-border/40">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">
                    Daily Training Dose & Intensity
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 font-bold border border-orange-500/20">
                    IMPULSE & RI
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[9px] uppercase tracking-widest font-bold text-app-muted">
                  <span 
                    className={cn(
                      "flex items-center gap-1.5 cursor-pointer transition-colors", 
                      pmcFocus === 'bikeScore' ? "font-black" : ""
                    )}
                    style={pmcFocus === 'bikeScore' ? { color: METRIC_COLORS.trainingStress.hex } : undefined}
                    onMouseEnter={() => setPmcFocus('bikeScore')} 
                    onMouseLeave={() => setPmcFocus(null)}
                  >
                    <span className="w-2.5 h-2.5 rounded-xs inline-block shadow-sm" style={{ backgroundColor: METRIC_COLORS.trainingStress.hex }} />
                    BikeScore (Dose)
                  </span>
                  <span 
                    className={cn(
                      "flex items-center gap-1.5 cursor-pointer transition-colors", 
                      pmcFocus === 'relativeIntensity' ? "font-black" : ""
                    )}
                    style={pmcFocus === 'relativeIntensity' ? { color: METRIC_COLORS.relativeIntensity.hex } : undefined}
                    onMouseEnter={() => setPmcFocus('relativeIntensity')} 
                    onMouseLeave={() => setPmcFocus(null)}
                  >
                    <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: METRIC_COLORS.relativeIntensity.hex }} />
                    Relative Intensity (RI)
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 text-app-muted/60">
                    <span className="w-3 border-t border-dashed inline-block" style={{ borderColor: METRIC_COLORS.relativeIntensity.hex }} />
                    1.00 Threshold
                  </span>
                </div>
              </div>

              {/* Lower Canvas: Synchronized Daily Impulse Sub-Lane (BikeScore Bars & RI Line/Dots) */}
              <div
                className={
                  isFullscreen
                    ? 'h-[clamp(145px,20vh,220px)] shrink-0 w-full min-w-0'
                    : 'h-[135px] w-full min-w-0'
                }
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={pmcData} syncId="velo-pmc-sync">
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" vertical={false} />
                    <XAxis 
                      dataKey="date" 
                      stroke="var(--app-muted)" 
                      fontSize={10} 
                      tickFormatter={(str) => {
                        const [y, m, d] = str.split('-').map(Number);
                        return format(new Date(y, m - 1, d), 'MMM d');
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      yAxisId="dose" 
                      stroke="var(--app-muted)" 
                      fontSize={10} 
                      axisLine={false} 
                      tickLine={false}
                      domain={[0, 'auto']}
                      tickFormatter={(v) => String(Math.round(v))}
                    />
                    <YAxis 
                      yAxisId="ri" 
                      orientation="right" 
                      stroke="var(--app-muted)" 
                      fontSize={10} 
                      axisLine={false} 
                      tickLine={false}
                      domain={[0, 1.4]}
                      ticks={[0.5, 0.8, 1.0, 1.2]}
                      tickFormatter={(v) => Number(v).toFixed(1)}
                    />
                    <ReferenceLine yAxisId="ri" y={1.0} stroke={METRIC_COLORS.relativeIntensity.hex} strokeDasharray="3 3" opacity={0.35} />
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
                      labelFormatter={(label, payload) => {
                        const isPredictive = payload?.[0]?.payload?.isPredictive;
                        const [y, m, d] = label.split('-').map(Number);
                        const date = format(new Date(y, m - 1, d), 'EEEE, MMMM d, yyyy');
                        return isPredictive ? `${date} (Projected)` : date;
                      }}
                      formatter={(value: any, name: string) => {
                        if (name === 'BIKESCORE') return [`${Math.round(value)} PTS`, 'BIKESCORE'];
                        if (name === 'RELATIVE INTENSITY (RI)') return [`${Number(value).toFixed(2)} RI`, 'INTENSITY (RI)'];
                        return [value, name];
                      }}
                    />
                    <Bar 
                      yAxisId="dose" 
                      dataKey="bikeScore" 
                      fill={METRIC_COLORS.trainingStress.hex} 
                      radius={[3, 3, 0, 0]}
                      opacity={pmcFocus === 'bikeScore' ? 0.95 : pmcFocus ? 0.2 : 0.75} 
                      name="BIKESCORE" 
                    />
                    <Line 
                      yAxisId="ri" 
                      type="monotone" 
                      dataKey="relativeIntensity" 
                      stroke={METRIC_COLORS.relativeIntensity.hex} 
                      strokeWidth={1.5}
                      strokeDasharray="2 2"
                      connectNulls={false}
                      dot={{ r: 3, fill: METRIC_COLORS.relativeIntensity.hex, stroke: METRIC_COLORS.relativeIntensity.hex, strokeWidth: 1 }}
                      activeDot={{ r: 5, fill: METRIC_COLORS.relativeIntensity.hex, stroke: '#fff', strokeWidth: 1.5 }}
                      opacity={pmcFocus === 'relativeIntensity' ? 1 : pmcFocus ? 0.2 : 0.9} 
                      name="RELATIVE INTENSITY (RI)" 
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* Summary Metrics - 5 Columns: Impulse & Banister States */}
              <div className={cn("grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 border-t border-app-border/50 shrink-0", isFullscreen ? "pt-5 pb-1" : "pt-6")}>
                <div 
                  className={cn(
                    "text-center cursor-pointer transition-all duration-300",
                    pmcFocus === 'bikeScore' ? "scale-105" : pmcFocus && pmcFocus !== 'bikeScore' ? "opacity-30" : ""
                  )}
                  onMouseEnter={() => setPmcFocus('bikeScore')}
                  onMouseLeave={() => setPmcFocus(null)}
                >
                  <div className={cn(isFullscreen ? "text-3xl sm:text-4xl" : "text-2xl", "font-light tracking-tighter")} style={{ color: METRIC_COLORS.trainingStress.hex }}>{Math.round(currentPMC?.bikeScore || 0)}</div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">BIKESCORE</div>
                </div>

                <div 
                  className={cn(
                    "text-center cursor-pointer transition-all duration-300",
                    pmcFocus === 'relativeIntensity' ? "scale-105" : pmcFocus && pmcFocus !== 'relativeIntensity' ? "opacity-30" : ""
                  )}
                  onMouseEnter={() => setPmcFocus('relativeIntensity')}
                  onMouseLeave={() => setPmcFocus(null)}
                >
                  <div className={cn(isFullscreen ? "text-3xl sm:text-4xl" : "text-2xl", "font-light tracking-tighter")} style={{ color: METRIC_COLORS.relativeIntensity.hex }}>
                    {currentPMC?.relativeIntensity !== undefined && currentPMC.relativeIntensity > 0 
                      ? currentPMC.relativeIntensity.toFixed(2) 
                      : '--'}
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">INTENSITY (RI)</div>
                </div>

                <div 
                  className={cn(
                    "text-center cursor-pointer transition-all duration-300",
                    pmcFocus === 'lts' ? "scale-105" : pmcFocus && pmcFocus !== 'lts' ? "opacity-30" : ""
                  )}
                  onMouseEnter={() => setPmcFocus('lts')}
                  onMouseLeave={() => setPmcFocus(null)}
                >
                  <div className={cn(isFullscreen ? "text-3xl sm:text-4xl" : "text-2xl", "font-light tracking-tighter")} style={{ color: METRIC_COLORS.fitnessLts.hex }}>{Math.round(currentPMC?.lts || 0)}</div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">FITNESS (LTS)</div>
                </div>

                <div 
                  className={cn(
                    "text-center cursor-pointer transition-all duration-300",
                    pmcFocus === 'sts' ? "scale-105" : pmcFocus && pmcFocus !== 'sts' ? "opacity-30" : ""
                  )}
                  onMouseEnter={() => setPmcFocus('sts')}
                  onMouseLeave={() => setPmcFocus(null)}
                >
                  <div className={cn(isFullscreen ? "text-3xl sm:text-4xl" : "text-2xl", "font-light tracking-tighter")} style={{ color: METRIC_COLORS.fatigueSts.hex }}>{Math.round(currentPMC?.sts || 0)}</div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">FATIGUE (STS)</div>
                </div>

                <div 
                  className={cn(
                    "text-center cursor-pointer transition-all duration-300",
                    pmcFocus === 'sb' ? "scale-105" : pmcFocus && pmcFocus !== 'sb' ? "opacity-30" : ""
                  )}
                  onMouseEnter={() => setPmcFocus('sb')}
                  onMouseLeave={() => setPmcFocus(null)}
                >
                  <div className={cn(isFullscreen ? "text-3xl sm:text-4xl" : "text-2xl", "font-light tracking-tighter")} style={{ color: METRIC_COLORS.formSb.hex }}>
                    {currentPMC?.sb > 0 ? `+${Math.round(currentPMC.sb)}` : Math.round(currentPMC?.sb || 0)}
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">FORM (SB)</div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
