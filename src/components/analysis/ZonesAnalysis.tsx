import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Image, ChartBar, BarChart3 } from 'lucide-react';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { cn } from '../../lib/utils';
import { ActivitySummary } from '../../types';
import { exportComponentAsImage } from '../../lib/chartExport';

interface ZonesAnalysisProps {
  isZonesExpanded: boolean;
  setIsZonesExpanded: (expanded: boolean) => void;
  summary: ActivitySummary | null;
}

export const ZonesAnalysis: React.FC<ZonesAnalysisProps> = ({
  isZonesExpanded,
  setIsZonesExpanded,
  summary
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isZonesExpanded, setIsZonesExpanded);

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_Zones_Full_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      }
    },
    {
      label: 'Zones Only (PNG)',
      icon: ChartBar,
      onClick: async () => {
        if (contentRef.current) {
          const fileName = `Velo_Zones_Only_${new Date().getTime()}.png`;
          await exportComponentAsImage(contentRef.current, fileName);
        }
      }
    }
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={BarChart3}
        title="Training Zones"
        description="Time distribution"
        isExpanded={isZonesExpanded}
        onToggle={() => setIsZonesExpanded(!isZonesExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Training Zones",
          description: "Distributes your total ride time into Power and Heart Rate zones. Essential for verifying if the session met its specific training objectives."
        }}
      />

      <AnimatePresence>
        {isZonesExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex-1' : 'overflow-hidden'}
          >
            {(() => {
              const primaryZones = summary?.powerZones || summary?.paceZones;
              const primaryTitle = summary?.powerZones ? 'Power Zones' : 'Pace Zones';
              const hasPrimary = Boolean(primaryZones && primaryZones.length > 0);
              const hasHR = Boolean(summary?.hrZones && summary.hrZones.length > 0);

              if (!hasPrimary && !hasHR) {
                return (
                  <div ref={contentRef} className="py-10 flex items-center justify-center text-app-muted/60 text-xs uppercase tracking-widest border border-dashed border-app-border rounded-2xl">
                    No Zone Telemetry Recorded For This Session
                  </div>
                );
              }

              return (
                <div
                  ref={contentRef}
                  className={
                    hasPrimary
                      ? "grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12"
                      : "grid grid-cols-1 gap-8"
                  }
                >
                  {hasPrimary && (
                    <div className={cn('space-y-6', isFullscreen && 'flex flex-col justify-center')}>
                      <h4 className={cn('font-bold uppercase tracking-widest text-app-muted', isFullscreen ? 'text-xs' : 'text-[10px]')}>{primaryTitle}</h4>
                      <div className={isFullscreen ? 'space-y-5' : 'space-y-3'}>
                        {primaryZones!.map((z) => (
                          <div key={z.name} className={isFullscreen ? 'space-y-2' : 'space-y-1'}>
                            <div className={cn('flex justify-between uppercase font-bold tracking-widest', isFullscreen ? 'text-xs' : 'text-[10px]')}>
                              <span className="text-app-text/70">{z.name}</span>
                              <span className="text-app-muted tabular-nums">{Math.floor(z.seconds / 60)}M {z.seconds % 60}S ({z.percentage.toFixed(1)}%)</span>
                            </div>
                            <div className={cn('w-full bg-app-card rounded-full overflow-hidden', isFullscreen ? 'h-3' : 'h-1.5')}>
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${z.percentage}%` }}
                                transition={{ duration: 0.8, ease: "easeOut" }}
                                className="h-full rounded-full" 
                                style={{ backgroundColor: z.color }} 
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className={cn('space-y-6', isFullscreen && 'flex flex-col justify-center')}>
                    <h4 className={cn('font-bold uppercase tracking-widest text-app-muted', isFullscreen ? 'text-xs' : 'text-[10px]')}>Heart Rate Zones</h4>
                    {hasHR ? (
                      <div className={isFullscreen ? 'space-y-5' : 'space-y-3'}>
                        {summary!.hrZones!.map((z) => (
                          <div key={z.name} className={isFullscreen ? 'space-y-2' : 'space-y-1'}>
                            <div className={cn('flex justify-between uppercase font-bold tracking-widest', isFullscreen ? 'text-xs' : 'text-[10px]')}>
                              <span className="text-app-text/70">{z.name}</span>
                              <span className="text-app-muted tabular-nums">{Math.floor(z.seconds / 60)}M {z.seconds % 60}S ({z.percentage.toFixed(1)}%)</span>
                            </div>
                            <div className={cn('w-full bg-app-card rounded-full overflow-hidden', isFullscreen ? 'h-3' : 'h-1.5')}>
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${z.percentage}%` }}
                                transition={{ duration: 0.8, ease: "easeOut" }}
                                className="h-full rounded-full" 
                                style={{ backgroundColor: z.color }} 
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="h-full min-h-[120px] flex items-center justify-center text-app-muted/50 text-xs uppercase tracking-widest border border-dashed border-app-border rounded-2xl">
                        No HR Data
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
