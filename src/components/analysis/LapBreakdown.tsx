import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LayoutList, Table, Image } from 'lucide-react';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { Lap, SportCategory } from '../../types';
import { cn } from '../../lib/utils';
import { exportToCSV } from '../../lib/csvExport';
import { exportComponentAsImage } from '../../lib/chartExport';
import { formatPace, speedToPaceSecPerKm } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface LapBreakdownProps {
  isLapsExpanded: boolean;
  setIsLapsExpanded: (expanded: boolean) => void;
  currentLaps: Lap[];
  lapMode: 'file' | '1km' | '5km' | '10km' | '1min' | '5min' | '10min';
  setLapMode: (mode: 'file' | '1km' | '5km' | '10km' | '1min' | '5min' | '10min') => void;
  sportCategory?: SportCategory;
}

export const LapBreakdown: React.FC<LapBreakdownProps> = ({
  isLapsExpanded,
  setIsLapsExpanded,
  currentLaps,
  lapMode,
  setLapMode,
  sportCategory = 'cycling'
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isLapsExpanded, setIsLapsExpanded);

  const isCycling = sportCategory === 'cycling';
  const isSwimming = sportCategory === 'swimming';
  const isRowing = sportCategory === 'rowing';
  const hasPower = isCycling || currentLaps.some(l => (l.avgPower || 0) > 0);
  const cadenceUnit = isCycling ? 'RPM' : 'SPM';

  const formatLapPace = (avgSpeedKmh?: number) => {
    const secPerKm = speedToPaceSecPerKm(avgSpeedKmh);
    if (!secPerKm) return '--:--';
    if (isSwimming) return formatPace(secPerKm / 10);
    if (isRowing) return formatPace(secPerKm / 2);
    return formatPace(secPerKm);
  };

  const paceHeaderUnit = isSwimming ? 'MIN/100M' : isRowing ? 'MIN/500M' : 'MIN/KM';

  const handleExportCSV = () => {
    if (!currentLaps || !currentLaps.length) return;

    const exportData = currentLaps.map(lap => ({
      Lap: lap.id,
      Time: `${Math.floor(lap.duration / 60)}:${(lap.duration % 60).toString().padStart(2, '0')}`,
      'Distance (KM)': (lap.distance / 1000).toFixed(2),
      ...(hasPower ? {
        'Avg Power (W)': Math.round(lap.avgPower || 0),
        'Max Power (W)': Math.round(lap.maxPower || 0),
        'xPower (W)': Math.round(lap.xPower || 0),
        'Work (KJ)': Math.round((lap.avgPower || 0) * (lap.duration || 0) / 1000),
      } : {
        [`Avg Pace (${paceHeaderUnit})`]: formatLapPace(lap.avgSpeed),
      }),
      'Avg HR (BPM)': Math.round(lap.avgHeartRate || 0),
      'Max HR (BPM)': Math.round(lap.maxHeartRate || 0),
      [`Avg Cadence (${cadenceUnit})`]: Math.round(lap.avgCadence || 0),
      [`Max Cadence (${cadenceUnit})`]: Math.round(lap.maxCadence || 0),
      'Avg Speed (KM/H)': (lap.avgSpeed || 0).toFixed(1),
      'Max Speed (KM/H)': (lap.maxSpeed || 0).toFixed(1)
    }));

    const fileName = `Velo_Laps_${lapMode.toUpperCase()}_${new Date().getTime()}.csv`;
    exportToCSV(exportData, fileName);
  };

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_Laps_Full_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      }
    },
    {
      label: 'Table Data (CSV)',
      icon: Table,
      onClick: handleExportCSV
    }
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={LayoutList}
        title="Lap Breakdown"
        description="Detailed performance metrics for individual segments"
        isExpanded={isLapsExpanded}
        onToggle={() => setIsLapsExpanded(!isLapsExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Lap Breakdown",
          description: hasPower
            ? "Comprehensive analysis of automatic and manual segments. Provides granular statistics for each lap including duration, distance, intensity (relative and absolute), power distribution, heart rate response, and total work performed."
            : "Comprehensive analysis of automatic and manual segments showing split duration, distance, pace, heart rate response, and cadence."
        }}
      />

      <AnimatePresence>
        {isLapsExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'flex flex-col flex-1 min-h-0 overflow-visible' : 'overflow-hidden'}
          >
            <div className={cn('space-y-6', isFullscreen && 'flex flex-col flex-1 min-h-0')}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 export-ignore">
                <div className="flex items-center justify-between sm:justify-start gap-4">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted ml-1 sm:ml-0">Lap Mode</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex overflow-x-auto pb-1 sm:pb-0 items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border no-scrollbar scrollbar-hide -mx-1 sm:mx-0 flex-1">
                    {[
                      { id: 'file', label: 'FILE' },
                      { id: '1km', label: '1KM' },
                      { id: '5km', label: '5KM' },
                      { id: '10km', label: '10KM' },
                      { id: '1min', label: '1MIN' },
                      { id: '5min', label: '5MIN' },
                      { id: '10min', label: '10MIN' }
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        onClick={() => setLapMode(mode.id as any)}
                        className={cn(
                          "px-2.5 sm:px-3 py-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-widest rounded-full transition-all whitespace-nowrap",
                          lapMode === mode.id 
                            ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                            : "text-app-muted hover:text-app-text"
                        )}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className={cn(
                'overflow-y-auto pr-1 sm:pr-2 custom-scrollbar scroll-smooth',
                isFullscreen ? 'flex-1 min-h-0 max-h-[calc(100vh-210px)]' : 'max-h-[50vh] md:max-h-[400px] no-scrollbar'
              )}>
                {/* Desktop Table View */}
                <table className="w-full text-left border-collapse hidden md:table">
                  <thead className={cn('sticky top-0 z-10', isFullscreen ? 'bg-app-bg' : 'bg-app-card')}>
                    <tr className="border-b border-app-border">
                      <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">LAP</th>
                      <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">TIME</th>
                      <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">DIST (KM)</th>
                      {hasPower ? (
                        <>
                          <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">AVG/MAX POWER (W)</th>
                          <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">xPower (W)</th>
                          <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">WORK (KJ)</th>
                        </>
                      ) : (
                        <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">AVG PACE ({paceHeaderUnit})</th>
                      )}
                      <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">AVG/MAX HR (BPM)</th>
                      <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">AVG/MAX CADENCE ({cadenceUnit})</th>
                      <th className="py-4 text-[10px] uppercase tracking-widest text-app-muted font-bold">AVG/MAX SPEED (KM/H)</th>
                    </tr>
                  </thead>
                  <tbody className={isFullscreen ? 'text-sm' : 'text-xs'}>
                    {currentLaps.map((lap) => (
                      <tr key={lap.id} className="border-b border-app-border/50 hover:bg-app-card transition-colors group tabular-nums">
                        <td className="py-4 font-medium text-orange-500">#{lap.id}</td>
                        <td className="py-4 text-app-text/75">
                          {Math.floor(lap.duration / 60)}:{(lap.duration % 60).toString().padStart(2, '0')}
                        </td>
                        <td className="py-4 text-app-text/75">{(lap.distance / 1000).toFixed(2)}</td>
                        {hasPower ? (
                          <>
                            <td className="py-4 text-app-text/80 font-bold">
                              {Math.round(lap.avgPower || 0)} / {Math.round(lap.maxPower || 0)} W
                            </td>
                            <td className="py-4 text-app-text/75 italic">
                              {Math.round(lap.xPower || 0)}
                            </td>
                            <td className="py-4 text-orange-500/80 font-bold">
                              {Math.round((lap.avgPower || 0) * (lap.duration || 0) / 1000)}
                            </td>
                          </>
                        ) : (
                          <td className="py-4 font-bold" style={{ color: METRIC_COLORS.pace.hex }}>
                            {formatLapPace(lap.avgSpeed)}
                          </td>
                        )}
                        <td className="py-4 text-app-text/75">
                          {Math.round(lap.avgHeartRate || 0)} / {Math.round(lap.maxHeartRate || 0)}
                        </td>
                        <td className="py-4 text-app-text/75">
                          {Math.round(lap.avgCadence || 0)} / {Math.round(lap.maxCadence || 0)}
                        </td>
                        <td className="py-4 text-app-text/75">
                          {(lap.avgSpeed || 0).toFixed(1)} / {(lap.maxSpeed || 0).toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Mobile Card View */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {currentLaps.map((lap) => (
                    <div key={lap.id} className="bg-app-bg/30 border border-app-border/60 rounded-2xl p-4 space-y-4 active:scale-[0.98] transition-all">
                      <div className="flex justify-between items-center border-b border-app-border/40 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] uppercase tracking-widest font-black text-orange-500">LAP #{lap.id}</span>
                          <div className="w-1 h-3 bg-app-border rounded-full" />
                          <span className="text-[10px] uppercase tracking-widest font-bold text-app-text/80 tabular-nums">
                            {Math.floor(lap.duration / 60)}:{(lap.duration % 60).toString().padStart(2, '0')}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-app-muted tabular-nums">{(lap.distance / 1000).toFixed(2)} KM</span>
                      </div>
                      <div className="grid grid-cols-2 gap-y-3 gap-x-4">
                        {hasPower ? (
                          <>
                            <div className="space-y-0.5">
                              <span className="text-[9px] uppercase tracking-widest text-app-muted font-bold">Power (Avg/Max • xP)</span>
                              <div className="text-[11px] font-bold text-app-text tracking-tight tabular-nums">
                                {Math.round(lap.avgPower || 0)} / {Math.round(lap.maxPower || 0)} <span className="text-app-muted text-[10px] font-medium">• {Math.round(lap.xPower || 0)}W</span>
                              </div>
                            </div>
                            <div className="space-y-0.5">
                              <span className="text-[9px] uppercase tracking-widest text-app-muted font-bold">Energy</span>
                              <div className="text-[11px] font-bold text-orange-500 tracking-tight tabular-nums">{Math.round((lap.avgPower || 0) * (lap.duration || 0) / 1000)} KJ</div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="space-y-0.5">
                              <span className="text-[9px] uppercase tracking-widest text-app-muted font-bold">Avg Pace</span>
                              <div className="text-[11px] font-bold tracking-tight tabular-nums" style={{ color: METRIC_COLORS.pace.hex }}>{formatLapPace(lap.avgSpeed)} <span className="text-[8px] opacity-60">{paceHeaderUnit}</span></div>
                            </div>
                            <div className="space-y-0.5">
                              <span className="text-[9px] uppercase tracking-widest text-app-muted font-bold">Speed</span>
                              <div className="text-[11px] font-medium text-app-text/80 tabular-nums">{(lap.avgSpeed || 0).toFixed(1)} <span className="text-[8px] opacity-60">KM/H</span></div>
                            </div>
                          </>
                        )}
                        <div className="space-y-0.5">
                          <span className="text-[9px] uppercase tracking-widest text-app-muted font-bold">Heart Rate</span>
                          <div className="text-[11px] font-medium text-app-text/80 tabular-nums">{Math.round(lap.avgHeartRate || 0)} / {Math.round(lap.maxHeartRate || 0)} <span className="text-[8px] opacity-60">BPM</span></div>
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-[9px] uppercase tracking-widest text-app-muted font-bold">{isSwimming || isRowing ? 'Stroke Rate' : 'Cadence'}</span>
                          <div className="text-[11px] font-medium text-app-text/80 tabular-nums">{Math.round(lap.avgCadence || 0)} / {Math.round(lap.maxCadence || 0)} <span className="text-[8px] opacity-60">{cadenceUnit}</span></div>
                        </div>
                        {hasPower && (
                          <div className="space-y-0.5 col-span-2 border-t border-app-border/20 pt-2">
                            <span className="text-[9px] uppercase tracking-widest text-app-muted font-bold">Speed</span>
                            <div className="text-[11px] font-medium text-app-text/80 tabular-nums">{(lap.avgSpeed || 0).toFixed(1)} / {(lap.maxSpeed || 0).toFixed(1)} <span className="text-[8px] opacity-60">KM/H</span></div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
