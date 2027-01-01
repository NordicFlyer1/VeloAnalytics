import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Moon, Image, FileText, Clock } from 'lucide-react';
import { SleepMetric, HRVMetric, PMCDataPoint, AISettings } from '../../../types';
import { SectionHeader, ExportAction } from '../../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../../ui/PanelFrame';
import { SleepChart } from './SleepChart';
import { exportSleepToCSV, calculateVeloReadiness, calculateStandardReadiness } from '../../../services/wellnessService';
import { exportComponentAsImage } from '../../../lib/chartExport';
import { cn } from '../../../lib/utils';
import { METRIC_COLORS } from '../../../constants/metricColors';

interface SleepAnalysisProps {
  data: SleepMetric[];
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  hrvHistory: HRVMetric[];
  pmcData: PMCDataPoint[];
  aiSettings: AISettings;
}

export const SleepAnalysis: React.FC<SleepAnalysisProps> = ({ 
  data, 
  isExpanded, 
  setIsExpanded,
  hrvHistory,
  pmcData,
  aiSettings
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);
  
  const latest = data.length > 0 ? [...data].sort((a, b) => b.date.localeCompare(a.date))[0] : null;
  const latestWithRhr = [...data].sort((a, b) => b.date.localeCompare(a.date)).find(d => d.restingHeartRate > 0);
  const displayRhr = (latest?.restingHeartRate && latest.restingHeartRate > 0) 
    ? latest.restingHeartRate 
    : (latestWithRhr?.restingHeartRate || null);
  const rhrDateLabel = (latest?.restingHeartRate && latest.restingHeartRate > 0)
    ? ''
    : (latestWithRhr?.date ? latestWithRhr.date.slice(5) : '');

  const standardReadiness = React.useMemo(() => {
    if (!latest) return null;
    if (latest.readinessScore && latest.readinessScore > 0) return latest.readinessScore;
    const hrvOnDate = hrvHistory.find(h => h.date === latest.date);
    const pmcOnDate = pmcData.find(p => p.date === latest.date);
    return calculateStandardReadiness(latest, hrvOnDate || null, pmcOnDate?.sb || 0);
  }, [latest, hrvHistory, pmcData]);

  const veloReadiness = React.useMemo(() => {
    if (!aiSettings.useExperimentalReadiness || !latest) return null;
    const hrvOnDate = hrvHistory.find(h => h.date === latest.date);
    const pmcOnDate = pmcData.find(p => p.date === latest.date);
    return calculateVeloReadiness(
      latest, 
      hrvOnDate || null, 
      pmcOnDate?.sb || 0, 
      pmcOnDate?.sts || 0,
      pmcOnDate?.bikeScore || 0
    );
  }, [aiSettings.useExperimentalReadiness, latest, hrvHistory, pmcData]);

  const exportActions: ExportAction[] = [
    {
      label: 'Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_SleepTrends_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      }
    },
    {
      label: 'Data (CSV)',
      icon: FileText,
      onClick: () => exportSleepToCSV(data)
    }
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={Moon}
        title="Sleep Trends"
        description="Monitor sleep quality, duration, and physiological resting metrics"
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Sleep Quality & Recovery",
          description: "Sleep is the foundation of athletic recovery. This panel tracks your overall Sleep Quality (a composite of duration and architecture), deep sleep cycles, and resting heart rate trends. Higher quality directly correlates with improved training adaptation and metabolic efficiency."
        }}
      />
      
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex flex-col flex-1 min-h-0' : undefined}
          >
            {data.length === 0 ? (
              <div className="bg-app-bg/20 border border-app-border/50 rounded-2xl p-8 flex flex-col items-center justify-center text-center space-y-4">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center"
                  style={{
                    backgroundColor: `${METRIC_COLORS.sleepQuality.hex}1a`,
                    color: METRIC_COLORS.sleepQuality.hex,
                  }}
                >
                  <Moon className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-app-text uppercase tracking-widest">No Sleep Data</h3>
                  <p className="text-[10px] text-app-muted uppercase font-bold tracking-tight max-w-[200px]">
                    Upload your Garmin Sleep CSV in Settings to see trends
                  </p>
                </div>
              </div>
            ) : (
              <div className={cn(isFullscreen ? "flex flex-col flex-1 min-h-0 space-y-5" : "space-y-8")}>
                {/* Metrics Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
                  <div className={cn("bg-app-bg/30 border border-app-border/50 rounded-2xl space-y-1", isFullscreen ? "p-5" : "p-4")}>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">Latest Quality</span>
                    <div className="flex items-baseline gap-2">
                      <span className={cn("font-black", isFullscreen ? "text-2xl sm:text-3xl" : "text-xl")} style={{ color: METRIC_COLORS.sleepQuality.hex }}>{latest?.score || '--'}</span>
                      <span className={cn(
                        "text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase",
                        (latest?.score || 0) >= 80 ? "bg-green-500/10 text-green-600 dark:text-green-400" : 
                        (latest?.score || 0) >= 60 ? "bg-orange-500/10 text-orange-600 dark:text-orange-400" : "bg-red-500/10 text-red-600 dark:text-red-400"
                      )}>
                        {latest?.quality || 'N/A'}
                      </span>
                    </div>
                  </div>
                  <div className={cn("bg-app-bg/30 border border-app-border/50 rounded-2xl space-y-1", isFullscreen ? "p-5" : "p-4")}>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">Duration</span>
                    <div className="flex items-baseline gap-1">
                      <span className={cn("font-black text-app-text", isFullscreen ? "text-2xl sm:text-3xl" : "text-xl")}>
                        {latest ? `${Math.floor(latest.duration / 60)}h ${latest.duration % 60}m` : '--'}
                      </span>
                    </div>
                  </div>
                  <div className={cn("bg-app-bg/30 border border-app-border/50 rounded-2xl space-y-1", isFullscreen ? "p-5" : "p-4")}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">Resting HR</span>
                      {rhrDateLabel && (
                        <span className="text-[9px] font-bold text-app-muted uppercase">
                          {rhrDateLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className={cn("font-black", isFullscreen ? "text-2xl sm:text-3xl" : "text-xl")} style={{ color: METRIC_COLORS.restingHeartRate.hex }}>{displayRhr || '--'}</span>
                      <span className="text-[9px] font-bold text-app-muted uppercase">BPM</span>
                    </div>
                  </div>
                  <div className={cn("bg-app-bg/30 border border-app-border/50 rounded-2xl space-y-1", isFullscreen ? "p-5" : "p-4")}>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      {aiSettings.useExperimentalReadiness ? 'Velo-Readiness Score' : 'Readiness Score'}
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span
                        className={cn("font-black", isFullscreen ? "text-2xl sm:text-3xl" : "text-xl")}
                        style={{
                          color: aiSettings.useExperimentalReadiness
                            ? METRIC_COLORS.veloReadiness.hex
                            : METRIC_COLORS.standardReadiness.hex,
                        }}
                      >
                        {aiSettings.useExperimentalReadiness 
                          ? (veloReadiness?.score || '--')
                          : (standardReadiness || '--')
                        }
                      </span>
                      <span className="text-[9px] font-bold text-app-muted uppercase">Points</span>
                    </div>
                  </div>
                </div>

                <div className={cn("border border-app-border/50 rounded-2xl overflow-hidden bg-app-bg/10 p-4", isFullscreen && "flex-1 min-h-0 flex flex-col")}>
                  <SleepChart 
                    data={data} 
                    hrvHistory={hrvHistory}
                    pmcData={pmcData}
                    aiSettings={aiSettings}
                    isFullscreen={isFullscreen}
                  />
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
