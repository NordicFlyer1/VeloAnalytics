import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BarChart3, Activity, Clock, Mountain, Image } from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { cn } from '../../lib/utils';
import { exportComponentAsImage } from '../../lib/chartExport';
import { SportCategory } from '../../types';
import { ALL_SPORTS_ORDER, SPORT_CONFIG } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface VolumeTrendsAnalysisProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  range: 'weekly' | 'monthly' | 'yearly';
  setRange: (range: 'weekly' | 'monthly' | 'yearly') => void;
  data: any[];
  pmcSportFilter?: 'included' | SportCategory;
  setPmcSportFilter?: (filter: 'included' | SportCategory) => void;
  availableSports?: SportCategory[];
}

type MetricType = 'distance' | 'duration' | 'elevation';

const metrics: { id: MetricType; label: string; icon: any; color: string; unit: string }[] = [
  { id: 'distance', label: 'Distance', icon: Activity, color: METRIC_COLORS.distance.hex, unit: 'KM' },
  { id: 'duration', label: 'Time', icon: Clock, color: METRIC_COLORS.duration.hex, unit: 'H' },
  { id: 'elevation', label: 'Elevation', icon: Mountain, color: METRIC_COLORS.elevationGain.hex, unit: 'M' },
];

export const VolumeTrendsAnalysis: React.FC<VolumeTrendsAnalysisProps> = ({
  isExpanded,
  setIsExpanded,
  range,
  setRange,
  data,
  pmcSportFilter = 'included',
  setPmcSportFilter,
  availableSports = ALL_SPORTS_ORDER
}) => {
  const [activeMetric, setActiveMetric] = React.useState<MetricType>('distance');
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);
  
  const activeMetricConfig = metrics.find(m => m.id === activeMetric)!;

  const currentStats = React.useMemo(() => {
    if (data.length === 0) return { total: 0, avg: 0 };
    const total = data.reduce((sum, d) => sum + (d[activeMetric] || 0), 0);
    return {
      total,
      avg: total / data.length
    };
  }, [data, activeMetric]);

  const formatValue = (val: number) => {
    if (activeMetric === 'duration') return (val / 3600).toFixed(1);
    if (activeMetric === 'distance') return (val / 1000).toFixed(1);
    return Math.round(val).toString();
  };

  const handleExport = async () => {
    if (containerRef.current) {
      const fileName = `Velo_VolumeTrends_Full_${new Date().getTime()}.png`;
      await exportComponentAsImage(containerRef.current, fileName);
    }
  };

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: handleExport
    }
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={BarChart3}
        title="Volume Trends"
        description="Historical analysis of distance, time, and elevation gain"
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Volume Trends",
          description: "Analyzes your weekly and monthly activity volume. Tracks total distance, elevation gain, and time to ensure consistent training progression."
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
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 export-ignore">
                {/* Range Selector - Matched with TrainingLoadSummary (Top Left) */}
                <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border w-full lg:w-auto">
                  {(['weekly', 'monthly', 'yearly'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setRange(r)}
                      className={cn(
                        "flex-1 lg:flex-none px-4 lg:px-6 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all",
                        range === r 
                          ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                          : "text-app-muted hover:text-app-text"
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                {/* Metric Selector - Capsule style (Top Right) */}
                <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border w-full lg:w-auto overflow-x-auto no-scrollbar">
                  {metrics.map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setActiveMetric(m.id)}
                        className={cn(
                          "flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap",
                          activeMetric === m.id 
                            ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                            : "text-app-muted hover:text-app-text"
                        )}
                      >
                        <Icon size={12} className={cn(activeMetric === m.id ? "text-black/40" : "")} style={activeMetric !== m.id ? { color: m.color } : {}} />
                        <span className="sm:inline">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {setPmcSportFilter && (
                <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border overflow-x-auto no-scrollbar w-full sm:w-fit export-ignore">
                  <button
                    onClick={() => setPmcSportFilter('included')}
                    className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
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
                          "flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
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

              {/* Chart Container */}
              <div className={cn('w-full min-w-0', isFullscreen ? 'h-[calc(100vh-380px)] min-h-[320px]' : 'h-[350px] min-h-[350px]')}>
                <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={320}>
                  <BarChart data={data}>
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
                      tickFormatter={(val) => formatValue(val)}
                    />
                    <Tooltip 
                      cursor={false}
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
                      labelStyle={{ color: 'var(--app-text)', fontWeight: 'bold', marginBottom: '4px' }}
                      formatter={(value: any) => [
                        <span style={{ color: activeMetricConfig.color }}>{`${formatValue(value)} ${activeMetricConfig.unit}`}</span>, 
                        activeMetricConfig.label
                      ]}
                    />
                    <Bar 
                      dataKey={activeMetric} 
                      radius={[6, 6, 0, 0]} 
                      name={activeMetricConfig.label}
                      fill={activeMetricConfig.color}
                      activeBar={{ fillOpacity: 0.8 }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Summary Stats - Moved to bottom like TrainingLoadSummary */}
              <div className={cn('grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 border-t border-app-border/50', isFullscreen ? 'pt-4' : 'pt-6 sm:pt-8')}>
                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')} style={{ color: activeMetricConfig.color }}>
                    {formatValue(currentStats.total)}
                    <span className="text-[10px] ml-1 uppercase font-bold opacity-70">{activeMetricConfig.unit}</span>
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">TOTAL {activeMetricConfig.label}</div>
                </div>
                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-app-text', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>
                    {formatValue(currentStats.avg)}
                    <span className="text-[10px] ml-1 uppercase font-bold opacity-70">{activeMetricConfig.unit}</span>
                  </div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold text-center">AVG / {range === 'weekly' ? 'WEEK' : range === 'monthly' ? 'MONTH' : 'YEAR'}</div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
