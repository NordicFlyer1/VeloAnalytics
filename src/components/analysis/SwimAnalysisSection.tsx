import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Waves, Image, Table } from 'lucide-react';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { ActivitySummary } from '../../types';
import { exportComponentAsImage } from '../../lib/chartExport';
import { exportToCSV } from '../../lib/csvExport';
import { cn } from '../../lib/utils';
import { formatPace } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface SwimAnalysisSectionProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  summary: ActivitySummary;
}

export const SwimAnalysisSection: React.FC<SwimAnalysisSectionProps> = ({
  isExpanded,
  setIsExpanded,
  summary,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);
  const swim = summary.swimSummary;
  if (!swim) return null;

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          await exportComponentAsImage(containerRef.current, `Velo_Swim_${Date.now()}.png`);
        }
      },
    },
    {
      label: 'Lengths (CSV)',
      icon: Table,
      onClick: () => {
        const rows = swim.lengths.map((l) => ({
          Length: l.id,
          Type: l.isActive ? 'Active' : 'Rest',
          Stroke: l.strokeType || '-',
          Distance_M: l.distance,
          Duration_S: l.duration,
          Pace_100M: l.distance > 0 ? formatPace((l.duration / l.distance) * 100) : '--:--',
          Strokes: l.strokes || 0,
          SWOLF: l.swolf || '-',
        }));
        exportToCSV(rows, `Velo_Swim_${summary.name || 'Session'}.csv`);
      },
    },
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader
        icon={Waves}
        title="Pool & Swim Lengths"
        description="Length splits, stroke efficiency (SWOLF), and stroke rate"
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: 'Swim Telemetry',
          description:
            'Displays pool length, active lengths, pace per 100M, stroke rate (SPM), and SWOLF (seconds per length + strokes per length—lower indicates greater efficiency).',
        }}
      />

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'flex flex-col flex-1 min-h-0 overflow-visible' : 'overflow-hidden'}
          >
            <div className={cn('space-y-6', isFullscreen && 'flex flex-col flex-1 min-h-0')}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-app-bg border border-app-border rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Avg Swim Pace</div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-light tracking-tighter tabular-nums" style={{ color: METRIC_COLORS.pace.hex }}>
                      {formatPace(swim.avgPaceSecPer100m)}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">MIN/100M</span>
                  </div>
                </div>

                <div className="bg-app-bg border border-app-border rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Avg SWOLF</div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-light tracking-tighter tabular-nums" style={{ color: METRIC_COLORS.swimSwolf.hex }}>
                      {swim.avgSwolf ?? '--'}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">EFFICIENCY</span>
                  </div>
                </div>

                <div className="bg-app-bg border border-app-border rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Active Lengths</div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-light tracking-tighter tabular-nums" style={{ color: METRIC_COLORS.swimLengths.hex }}>
                      {swim.activeLengths}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      {swim.poolLengthM ? `${swim.poolLengthM}M POOL` : `OF ${swim.totalLengths}`}
                    </span>
                  </div>
                </div>

                <div className="bg-app-bg border border-app-border rounded-2xl p-4">
                  <div className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Stroke Rate</div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-light tracking-tighter tabular-nums" style={{ color: METRIC_COLORS.cadence.hex }}>
                      {swim.avgStrokeRate ?? '--'}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      SPM{swim.primaryStroke ? ` · ${swim.primaryStroke.toUpperCase()}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              {swim.lengths.length > 0 && (
                <div className={cn(
                  'border border-app-border rounded-2xl overflow-x-auto overflow-y-auto custom-scrollbar',
                  isFullscreen ? 'flex-1 min-h-0 max-h-[calc(100vh-300px)]' : 'max-h-[340px]'
                )}>
                  <table className="w-full text-left border-collapse">
                    <thead className={cn('sticky top-0 border-b border-app-border text-[10px] uppercase tracking-widest font-bold text-app-muted', isFullscreen ? 'bg-app-bg' : 'bg-app-card')}>
                      <tr>
                        <th className="py-3 px-4">#</th>
                        <th className="py-3 px-4">Stroke</th>
                        <th className="py-3 px-4 text-right">Distance (M)</th>
                        <th className="py-3 px-4 text-right">Time</th>
                        <th className="py-3 px-4 text-right">Pace /100M</th>
                        <th className="py-3 px-4 text-right">Strokes</th>
                        <th className="py-3 px-4 text-right">SWOLF</th>
                      </tr>
                    </thead>
                    <tbody className={cn('divide-y divide-app-border/40', isFullscreen ? 'text-sm' : 'text-xs')}>
                      {swim.lengths.map((len) => {
                        const pace100 = len.isActive && len.distance > 0 ? (len.duration / len.distance) * 100 : undefined;
                        return (
                          <tr
                            key={len.id}
                            className={len.isActive ? 'hover:bg-app-bg/40 transition-colors h-[38px]' : 'opacity-50 h-[36px]'}
                          >
                            <td className="py-2 px-4 font-mono text-app-muted tabular-nums">{len.id}</td>
                            <td className="py-2 px-4 font-medium text-app-text">
                              {len.isActive ? len.strokeType || 'Swim' : 'Rest'}
                            </td>
                            <td className="py-2 px-4 text-right font-mono tabular-nums">{len.distance}</td>
                            <td className="py-2 px-4 text-right font-mono tabular-nums">{len.duration.toFixed(1)}S</td>
                            <td className="py-2 px-4 text-right font-mono tabular-nums" style={{ color: METRIC_COLORS.pace.hex }}>
                              {pace100 ? formatPace(pace100) : '--:--'}
                            </td>
                            <td className="py-2 px-4 text-right font-mono tabular-nums">{len.strokes ?? '-'}</td>
                            <td className="py-2 px-4 text-right font-mono tabular-nums">{len.swolf ?? '-'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
