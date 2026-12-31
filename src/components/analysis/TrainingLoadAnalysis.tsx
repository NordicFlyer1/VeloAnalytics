import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Image } from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  ResponsiveContainer 
} from 'recharts';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { cn } from '../../lib/utils';
import { exportComponentAsImage } from '../../lib/chartExport';
import { SportCategory } from '../../types';
import { ALL_SPORTS_ORDER, SPORT_CONFIG } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface TrainingLoadAnalysisProps {
  isTrainingLoadExpanded: boolean;
  setIsTrainingLoadExpanded: (expanded: boolean) => void;
  trainingLoadRange: 'weekly' | 'monthly' | 'yearly';
  setTrainingLoadRange: (range: 'weekly' | 'monthly' | 'yearly') => void;
  trainingLoadData: any[];
  trainingLoadStats: {
    totalBikeScore: number;
    avgBikeScore: number;
    totalWork: number;
    totalDuration: number;
  };
  pmcSportFilter?: 'included' | SportCategory;
  setPmcSportFilter?: (filter: 'included' | SportCategory) => void;
  availableSports?: SportCategory[];
}

const SPORT_STACK_KEYS: Array<{ sport: SportCategory; dataKey: string }> = [
  { sport: 'cycling', dataKey: 'cyclingStress' },
  { sport: 'running', dataKey: 'runningStress' },
  { sport: 'swimming', dataKey: 'swimmingStress' },
  { sport: 'skiing', dataKey: 'skiingStress' },
  { sport: 'strength', dataKey: 'strengthStress' },
  { sport: 'rowing', dataKey: 'rowingStress' },
  { sport: 'hiking', dataKey: 'hikingStress' },
  { sport: 'other', dataKey: 'otherStress' },
];

export const TrainingLoadAnalysis: React.FC<TrainingLoadAnalysisProps> = ({
  isTrainingLoadExpanded,
  setIsTrainingLoadExpanded,
  trainingLoadRange,
  setTrainingLoadRange,
  trainingLoadData,
  trainingLoadStats,
  pmcSportFilter = 'included',
  setPmcSportFilter,
  availableSports = ALL_SPORTS_ORDER
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isTrainingLoadExpanded, setIsTrainingLoadExpanded);

  const activeStackSports = React.useMemo(() => {
    return SPORT_STACK_KEYS.filter(({ dataKey }) =>
      trainingLoadData.some((row) => (row[dataKey] || 0) > 0)
    );
  }, [trainingLoadData]);

  const isMultisportStacked = pmcSportFilter === 'included' && activeStackSports.length > 1;
  const stressTitle = isMultisportStacked ? 'TRAINING LOAD' : 'BIKESCORE';

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_TrainingLoad_Full_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      }
    }
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={Calendar}
        title="Training Load Summary"
        description="Weekly and monthly aggregation of training stress and volume"
        isExpanded={isTrainingLoadExpanded}
        onToggle={() => setIsTrainingLoadExpanded(!isTrainingLoadExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Training Load",
          description: "Quantifies the physiological cost of your workouts using BikeScore™, PaceLoad, Banister HRSS, and Foster sRPE across all included sports."
        }}
      />

      <AnimatePresence>
        {isTrainingLoadExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex-1' : 'overflow-hidden'}
          >
            <div className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 export-ignore">
                <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border w-full lg:w-auto">
                  {(['weekly', 'monthly', 'yearly'] as const).map((range) => (
                    <button
                      key={range}
                      onClick={() => setTrainingLoadRange(range)}
                      className={cn(
                        "flex-1 lg:flex-none px-4 lg:px-6 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all",
                        trainingLoadRange === range 
                          ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                          : "text-app-muted hover:text-app-text"
                      )}
                    >
                      {range}
                    </button>
                  ))}
                </div>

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

              <div className={cn('w-full min-w-0', isFullscreen ? 'h-[calc(100vh-340px)] min-h-[340px]' : 'h-[400px] min-h-[400px]')}>
                <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={340}>
                  <BarChart data={trainingLoadData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" vertical={false} />
                    <XAxis 
                      dataKey="label" 
                      stroke="var(--app-muted)" 
                      fontSize={10} 
                      tickFormatter={(str) => str}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      stroke="var(--app-muted)" 
                      fontSize={10} 
                      axisLine={false} 
                      tickLine={false} 
                      label={{ value: stressTitle, angle: -90, position: 'insideLeft', style: { fill: 'var(--app-muted)', fontSize: '10px', fontWeight: 'bold', letterSpacing: '0.1em' } }} 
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
                      formatter={(value: any, name: string) => {
                        if (name.toLowerCase() === 'work') return [`${Math.round(value)} KJ`, 'TOTAL WORK'];
                        if (name.toLowerCase() === 'bikescore') return [Math.round(value), 'BIKESCORE'];
                        if (name.toLowerCase() === 'duration') return [`${(value / 3600).toFixed(1)} H`, 'TOTAL TIME'];
                        return [`${Math.round(value)} PTS`, name.toUpperCase()];
                      }}
                    />
                    {isMultisportStacked ? (
                      <>
                        <Legend
                          verticalAlign="top"
                          height={32}
                          wrapperStyle={{
                            fontSize: '10px',
                            textTransform: 'uppercase',
                            letterSpacing: '0.1em',
                            color: 'var(--app-text)'
                          }}
                        />
                        {activeStackSports.map(({ sport, dataKey }, idx) => {
                          const meta = SPORT_CONFIG[sport];
                          const isTop = idx === activeStackSports.length - 1;
                          return (
                            <Bar
                              key={dataKey}
                              dataKey={dataKey}
                              stackId="stress"
                              fill={meta.color}
                              name={meta.label}
                              radius={isTop ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                            />
                          );
                        })}
                      </>
                    ) : (
                      <Bar 
                        dataKey="bikeScore" 
                        fill={pmcSportFilter !== 'included' ? SPORT_CONFIG[pmcSportFilter].color : METRIC_COLORS.trainingStress.hex} 
                        radius={[6, 6, 0, 0]} 
                        name={pmcSportFilter !== 'included' ? `${SPORT_CONFIG[pmcSportFilter].label} LOAD` : 'BIKESCORE'}
                        activeBar={{ fillOpacity: 0.85 }}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className={cn('grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 border-t border-app-border/50', isFullscreen ? 'pt-4' : 'pt-6 sm:pt-8')}>
                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')} style={{ color: pmcSportFilter !== 'included' ? SPORT_CONFIG[pmcSportFilter].color : METRIC_COLORS.trainingStress.hex }}>{Math.round(trainingLoadStats.totalBikeScore || 0)}</div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">Total {isMultisportStacked ? 'LOAD' : 'BIKESCORE'}</div>
                </div>
                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-app-text tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>{Math.round(trainingLoadStats.avgBikeScore || 0)}</div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">Avg {isMultisportStacked ? 'LOAD' : 'BIKESCORE'}</div>
                </div>
                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-app-text tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>{Math.round(trainingLoadStats.totalWork || 0)} <span className="text-[10px] tracking-normal font-bold opacity-60">KJ</span></div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">TOTAL WORK</div>
                </div>
                <div className="text-center p-2 rounded-2xl bg-app-bg/20 border border-app-border/10 sm:bg-transparent sm:border-none">
                  <div className={cn('font-light tracking-tighter text-app-text tabular-nums', isFullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-2xl')}>{Math.round((trainingLoadStats.totalDuration || 0) / 3600)} <span className="text-[10px] tracking-normal font-bold opacity-60">H</span></div>
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold">TOTAL TIME</div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
