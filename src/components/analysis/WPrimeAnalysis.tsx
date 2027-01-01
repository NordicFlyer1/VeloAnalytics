import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Image, ChartArea, TrendingUp, Zap } from 'lucide-react';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { MetricLane } from './MetricLane';
import { cn } from '../../lib/utils';
import { CyclingDataPoint } from '../../types';
import { exportComponentAsImage } from '../../lib/chartExport';
import { METRIC_COLORS } from '../../constants/metricColors';

interface WPrimeAnalysisProps {
  isWPrimeExpanded: boolean;
  setIsWPrimeExpanded: (expanded: boolean) => void;
  cpWPrime: { cp: number; wPrime: number } | null;
  manualCP: number | null;
  manualWPrime: number | null;
  smoothedData: CyclingDataPoint[];
  activePoint: number | null;
  setActivePoint: (index: number | null) => void;
  isPointLocked: boolean;
  setIsPointLocked: (locked: boolean) => void;
  cp: number;
  cpMode: 'manual' | 'estimated';
  setCpMode: (mode: 'manual' | 'estimated') => void;
}

export const WPrimeAnalysis: React.FC<WPrimeAnalysisProps> = ({
  isWPrimeExpanded,
  setIsWPrimeExpanded,
  cpWPrime,
  manualCP,
  manualWPrime,
  smoothedData,
  activePoint,
  setActivePoint,
  isPointLocked,
  setIsPointLocked,
  cp,
  cpMode,
  setCpMode
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartAreaRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isWPrimeExpanded, setIsWPrimeExpanded);
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 900
  );

  useEffect(() => {
    if (!isFullscreen) return;
    const handleResize = () => setViewportHeight(window.innerHeight);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isFullscreen]);

  const laneHeight = isFullscreen
    ? Math.max(220, Math.round((Math.max(700, viewportHeight) - 380) / 2))
    : 160;

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_WPrime_Full_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      }
    },
    {
      label: 'Chart Area (PNG)',
      icon: ChartArea,
      onClick: async () => {
        if (chartAreaRef.current) {
          const fileName = `Velo_WPrime_Chart_${new Date().getTime()}.png`;
          await exportComponentAsImage(chartAreaRef.current, fileName);
        }
      }
    }
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={TrendingUp}
        title="W' Balance Analysis"
        description="Anaerobic capacity utilization and recovery tracking"
        isExpanded={isWPrimeExpanded}
        onToggle={() => setIsWPrimeExpanded(!isWPrimeExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "W' Balance",
          description: "Your real-time anaerobic capacity reservoir (W'). It depletes when your power output exceeds Critical Power (CP) and recovers when you ride below it. The recovery model is fatigue-adjusted, meaning it becomes less efficient over the duration of long rides."
        }}
      />

      <AnimatePresence>
        {isWPrimeExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex flex-col flex-1 min-h-0' : undefined}
          >
            <div className={cn("animate-in fade-in slide-in-from-bottom-4 duration-700", isFullscreen ? "flex flex-col flex-1 min-h-0 space-y-5" : "space-y-6")}>
              <div ref={chartAreaRef} className="flex flex-col border border-app-border/50 rounded-2xl overflow-hidden bg-app-bg/20">
                {/* Power Lane */}
                <MetricLane 
                  metric="power"
                  config={{ label: 'Power', color: METRIC_COLORS.power.hex, unit: 'W' }}
                  data={smoothedData}
                  activePoint={activePoint}
                  onMouseMove={(e) => {
                    if (!isPointLocked && e && e.activeTooltipIndex !== undefined) {
                      setActivePoint(e.activeTooltipIndex);
                    }
                  }}
                  onMouseLeave={() => {
                    if (!isPointLocked) setActivePoint(null);
                  }}
                  onClick={(e) => {
                    if (e && e.activeTooltipIndex !== undefined) {
                      setActivePoint(e.activeTooltipIndex);
                      setIsPointLocked(true);
                    } else {
                      setIsPointLocked(false);
                      setActivePoint(null);
                    }
                  }}
                  isLast={false}
                  syncId="activityAnalysis"
                  height={laneHeight}
                  estimatedCp={cpWPrime?.cp}
                  cp={cp}
                  manualCP={manualCP}
                  showCP={cpMode === 'manual'}
                  showECP={cpMode === 'estimated'}
                />
                {/* W' Balance Lane */}
                <MetricLane 
                  metric="wPrimeBalance"
                  config={{ label: "W' Balance", color: METRIC_COLORS.wPrimeBalance.hex, unit: 'KJ' }}
                  data={smoothedData}
                  activePoint={activePoint}
                  onMouseMove={(e) => {
                    if (!isPointLocked && e && e.activeTooltipIndex !== undefined) {
                      setActivePoint(e.activeTooltipIndex);
                    }
                  }}
                  onMouseLeave={() => {
                    if (!isPointLocked) setActivePoint(null);
                  }}
                  onClick={(e) => {
                    if (e && e.activeTooltipIndex !== undefined) {
                      setActivePoint(e.activeTooltipIndex);
                      setIsPointLocked(true);
                    } else {
                      setIsPointLocked(false);
                      setActivePoint(null);
                    }
                  }}
                  isLast={true}
                  syncId="activityAnalysis"
                  height={laneHeight}
                />
              </div>

              <div className="flex items-center justify-center gap-3 py-3 border-t border-app-border/30 bg-app-card/10 export-ignore">
                <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">Analysis Mode</span>
                <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border">
                  <button 
                    onClick={() => setCpMode('manual')}
                    className={cn(
                      "px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all",
                      cpMode === 'manual' 
                        ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                        : "text-app-muted hover:text-app-text"
                    )}
                  >
                    Active CP
                  </button>
                  <button 
                    onClick={() => setCpMode('estimated')}
                    className={cn(
                      "px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all",
                      cpMode === 'estimated' 
                        ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                        : "text-app-muted hover:text-app-text"
                    )}
                  >
                    Estimated CP
                  </button>
                </div>
              </div>

              {/* CP & W' Analysis */}
              <div className={cn("bg-app-card border border-app-border rounded-3xl shrink-0", isFullscreen ? "p-6 sm:p-7" : "p-6")}>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-[10px] font-bold tracking-widest text-app-muted uppercase">
                    {cpMode === 'manual' ? 'Manual Performance Model' : 'Estimated Performance Model'}
                  </h3>
                  <Zap className="w-4 h-4 text-orange-500" />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] tracking-widest text-app-muted/60 font-medium uppercase">
                      {cpMode === 'estimated' ? 'Estimated CP' : 'Active CP'}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className={cn("font-light tracking-tighter text-app-text", isFullscreen ? "text-4xl sm:text-5xl" : "text-3xl")}>
                        {Math.round(cpMode === 'estimated' ? (cpWPrime?.cp || 0) : (manualCP ?? cpWPrime?.cp ?? 0))}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">W</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] tracking-widest text-app-muted/60 font-medium uppercase">
                      {cpMode === 'estimated' ? "Estimated W'" : "Active W'"}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className={cn("font-light tracking-tighter text-app-text", isFullscreen ? "text-4xl sm:text-5xl" : "text-3xl")}>
                        {Math.round((cpMode === 'estimated' ? (cpWPrime?.wPrime || 0) : (manualWPrime ?? cpWPrime?.wPrime ?? 0)) / 1000)}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">KJ</span>
                    </div>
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
