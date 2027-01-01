import React, { useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Image, LayoutTemplate, LayoutList } from 'lucide-react';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { SummaryCards } from './SummaryCards';
import { exportComponentAsImage } from '../../lib/chartExport';
import { ActivitySummary, PMCDataPoint, HistoricalActivity, Equipment, SleepMetric, HRVMetric, AISettings } from '../../types';
import { SPORT_CONFIG, normalizeStressSource } from '../../services/sportUtils';

interface ActivityOverviewProps {
  summary: ActivitySummary;
  data: any[];
  currentPMC: PMCDataPoint | null;
  pmcData?: PMCDataPoint[];
  history: HistoricalActivity[];
  userWeight?: number | null;
  weightUnit?: 'kg' | 'lbs';
  equipment: Equipment[];
  currentActivityId: string | null;
  updateActivityBike: (id: string, bikeId: string) => void;
  isExpanded: boolean;
  onToggle: () => void;
  sleepData?: SleepMetric[];
  hrvData?: HRVMetric[];
  aiSettings?: AISettings;
}

export const ActivityOverview: React.FC<ActivityOverviewProps> = ({
  summary,
  data,
  currentPMC,
  pmcData = [],
  history,
  userWeight,
  weightUnit,
  equipment,
  currentActivityId,
  updateActivityBike,
  isExpanded,
  onToggle,
  sleepData = [],
  hrvData = [],
  aiSettings
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const setIsExpanded = useCallback(
    (expanded: boolean) => {
      if (expanded !== isExpanded) onToggle();
    },
    [isExpanded, onToggle]
  );
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);

  const sportCategory = summary.sportCategory || 'cycling';
  const sportMeta = SPORT_CONFIG[sportCategory] || SPORT_CONFIG.other;
  const normalizedStressSource = normalizeStressSource(summary.stressSource);
  const stressLabel = normalizedStressSource === 'srpe'
    ? 'Session sRPE'
    : normalizedStressSource === 'hrss'
      ? 'Banister HRSS'
      : normalizedStressSource === 'paceLoad'
        ? 'PaceLoad'
        : 'BikeScore™';

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_Overview_Full_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      }
    },
    {
      label: 'Summary Only (PNG)',
      icon: LayoutTemplate,
      onClick: async () => {
        if (summaryRef.current) {
          const fileName = `Velo_Overview_Summary_${new Date().getTime()}.png`;
          await exportComponentAsImage(summaryRef.current, fileName);
        }
      }
    }
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={LayoutList}
        title="Activity Overview"
        description={
          sportCategory === 'cycling'
            ? "High-level performance summary and key metrics"
            : `${sportMeta.label} session summary and physiological stress metrics`
        }
        isExpanded={isExpanded}
        onToggle={onToggle}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Activity Overview",
          description: sportCategory === 'cycling'
            ? "High-level performance summary and key metrics including xPower, Efficiency Factor (EF), BikeScore™, and relative intensity."
            : `High-level ${sportMeta.label.toLowerCase()} summary including training load (${stressLabel}), pace/tonnage, heart rate, and recovery readiness.`
        }}
      />
      
      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0, overflow: 'hidden' }} 
            animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }} 
            exit={{ height: 0, opacity: 0, overflow: 'hidden' }} 
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'flex flex-col flex-1 min-h-0' : undefined}
          >
            <div ref={summaryRef} className={isFullscreen ? 'max-w-[1440px] mx-auto w-full my-auto py-2 sm:py-4' : undefined}>
              <SummaryCards 
                summary={summary} 
                data={data} 
                currentPMC={currentPMC} 
                pmcData={pmcData}
                history={history} 
                userWeight={userWeight} 
                weightUnit={weightUnit} 
                equipment={equipment}
                currentActivityId={currentActivityId}
                updateActivityBike={updateActivityBike}
                sleepData={sleepData}
                hrvData={hrvData}
                aiSettings={aiSettings}
                isFullscreen={isFullscreen}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
