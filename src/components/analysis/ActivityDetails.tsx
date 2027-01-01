import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Image, Table, FileDown, Download, Info, Pencil, Check, XCircle } from 'lucide-react';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { ActivitySummary } from '../../types';
import { formatNumericalDuration, cn } from '../../lib/utils';
import { exportToCSV } from '../../lib/csvExport';
import { format } from 'date-fns';
import { SPORT_CONFIG, formatPace, humanizeEnumLabel, normalizeStressSource } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface ActivityDetailsProps {
  isDetailsExpanded: boolean;
  setIsDetailsExpanded: (expanded: boolean) => void;
  summary: ActivitySummary | null;
  isEditingName: boolean;
  setIsEditingName: (editing: boolean) => void;
  editedName: string;
  setEditedName: (name: string) => void;
  updateActivityName: (id: string, newName: string) => void;
  currentActivityId: string | null;
  estimatedCp: number | null;
  userWeight: number | null;
  weightUnit: 'kg' | 'lbs';
  exportOriginal: () => void;
  exportGPX: () => void;
  exportFullCSV: () => void;
}

export const ActivityDetails: React.FC<ActivityDetailsProps> = ({
  isDetailsExpanded,
  setIsDetailsExpanded,
  summary,
  isEditingName,
  setIsEditingName,
  editedName,
  setEditedName,
  updateActivityName,
  currentActivityId,
  estimatedCp,
  userWeight,
  weightUnit,
  exportOriginal,
  exportGPX,
  exportFullCSV
}) => {
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isDetailsExpanded, setIsDetailsExpanded);

  if (!summary) return null;

  const sportCategory = summary.sportCategory || 'cycling';
  const sportMeta = SPORT_CONFIG[sportCategory] || SPORT_CONFIG.other;
  const subSportLabel = summary.subSport ? humanizeEnumLabel(summary.subSport) : '';
  const isCycling = sportCategory === 'cycling';
  const isStrength = sportCategory === 'strength';
  const isSwimming = sportCategory === 'swimming';
  const isRowing = sportCategory === 'rowing';
  const hasPower = isCycling || ((summary.avgPower || 0) > 0 && !isStrength);
  const normalizedStressSource = normalizeStressSource(summary.stressSource);
  const stressTitle = normalizedStressSource === 'paceLoad'
    ? 'Training Load (PaceLoad)'
    : normalizedStressSource === 'hrss'
      ? 'Training Load (HRSS)'
      : normalizedStressSource === 'srpe'
        ? 'Training Load (sRPE)'
        : 'BikeScore™';

  const handleExportSummaryCSV = () => {
    if (!summary) return;
    
    const data = [{
      Name: summary.name,
      Sport: sportMeta.label,
      LoadSource: normalizedStressSource,
      Date: format(new Date(summary.startTime), 'yyyy-MM-dd HH:mm:ss'),
      Duration: formatNumericalDuration(summary.duration),
      Distance: (summary.distance / 1000).toFixed(2),
      xPower: Math.round(summary.xPower || 0),
      TrainingStress: Math.round(summary.bikeScore || 0),
      RelIntensity: (summary.relativeIntensity || 0).toFixed(2),
      AvgPower: Math.round(summary.avgPower || 0),
      MaxPower: Math.round(summary.maxPower || 0),
      AvgHR: Math.round(summary.avgHeartRate || 0),
      MaxHR: Math.round(summary.maxHeartRate || 0),
      AvgCadence: Math.round(summary.avgCadence || 0),
      MaxCadence: Math.round(summary.maxCadence || 0),
      AvgSpeed: (summary.avgSpeed || 0).toFixed(1),
      MaxSpeed: (summary.maxSpeed || 0).toFixed(1),
      AvgPace: summary.avgPaceSecPerKm ? formatPace(summary.avgPaceSecPerKm) : '',
      Work_KJ: Math.round(summary.work || 0),
      ElevationGain_M: Math.round(summary.totalAscent || 0),
      Tonnage_KG: summary.strengthSummary?.totalVolumeKg || 0,
      RPE: summary.rpe || '',
      Calories: summary.calories || 0
    }];

    const fileName = `Velo_Details_${summary.name || 'Activity'}_${new Date().getTime()}.csv`;
    exportToCSV(data, fileName);
  };

  const exportActions: ExportAction[] = [
    {
      label: 'Summary (CSV)',
      icon: Table,
      onClick: handleExportSummaryCSV
    },
    ...(summary.source !== 'manual' ? [{
      label: 'Original File',
      icon: FileDown,
      onClick: exportOriginal
    }] : []),
    ...(!isStrength ? [{
      label: 'GPX File',
      icon: Download,
      onClick: exportGPX
    }] : [])
  ];

  const tonnageDisplay = summary.strengthSummary
    ? (weightUnit === 'lbs'
        ? `${Math.round(summary.strengthSummary.totalVolumeKg * 2.20462).toLocaleString()} LBS`
        : `${Math.round(summary.strengthSummary.totalVolumeKg).toLocaleString()} KG`)
    : null;

  return (
    <PanelFrame isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={Info}
        title="Activity Details"
        description="Key performance indicators and summary statistics"
        isExpanded={isDetailsExpanded}
        onToggle={() => setIsDetailsExpanded(!isDetailsExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Activity Details",
          description: isCycling
            ? "High-level summary of your session, including duration, distance, total work (KJ), and physiological power and load metrics like xPower and BikeScore™."
            : `Detailed ${sportMeta.label.toLowerCase()} session breakdown including duration, ${isStrength ? 'volume tonnage, sets, RPE' : 'distance, pace'}, heart rate, and unified training stress.`
        }}
      />
      
      <AnimatePresence>
        {isDetailsExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'overflow-visible flex flex-col flex-1 min-h-0' : 'overflow-hidden'}
          >
            <div className={cn(isFullscreen && 'my-auto py-2 w-full')}>
            <div className={cn(isFullscreen ? 'grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1 max-w-6xl mx-auto w-full [&>div]:py-3.5 [&_span]:sm:text-sm' : 'space-y-4')}>
              <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Activity Name</span>
                {isEditingName ? (
                  <div className="flex items-center gap-2">
                    <input 
                      type="text" 
                      value={editedName}
                      onChange={(e) => setEditedName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (currentActivityId) {
                            updateActivityName(currentActivityId, editedName);
                          }
                          setIsEditingName(false);
                        } else if (e.key === 'Escape') {
                          setIsEditingName(false);
                        }
                      }}
                      className="bg-app-bg border border-app-border rounded px-2 py-1 text-xs focus:border-orange-500 outline-none w-48"
                      autoFocus
                    />
                    <button 
                      onClick={() => {
                        if (currentActivityId) {
                          updateActivityName(currentActivityId, editedName);
                        }
                        setIsEditingName(false);
                      }}
                      className="p-1 hover:bg-orange-500/10 rounded text-orange-500"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button 
                      onClick={() => setIsEditingName(false)}
                      className="p-1 hover:bg-red-500/10 rounded text-red-500"
                    >
                      <XCircle className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">{summary.name}</span>
                    <button 
                      onClick={() => {
                        setEditedName(summary.name);
                        setIsEditingName(true);
                      }}
                      className="p-1 hover:bg-app-card rounded text-app-muted hover:text-orange-500 transition-colors export-ignore"
                      title="Edit Activity Name"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Sport / Discipline</span>
                <span className={cn("text-xs font-bold uppercase tracking-wider", sportMeta.textClass)}>
                  {sportMeta.label}{subSportLabel && subSportLabel.toLowerCase() !== sportMeta.label.toLowerCase() ? ` • ${subSportLabel}` : ''}
                </span>
              </div>

              <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Start Time</span>
                <span className="text-xs font-medium tabular-nums">{format(summary.startTime, 'h:mm:ss a')}</span>
              </div>

              <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Duration</span>
                <span className="text-xs font-medium tabular-nums">{formatNumericalDuration(summary.duration)}</span>
              </div>

              {(!isStrength && (isCycling || summary.distance > 0)) && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Distance</span>
                  <span className="text-xs font-medium tabular-nums">
                    {isSwimming && summary.distance < 2000
                      ? `${Math.round(summary.distance)} M`
                      : `${(summary.distance / 1000).toFixed(2)} KM`}
                  </span>
                </div>
              )}

              {summary.strengthSummary && (
                <>
                  <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Volume Tonnage</span>
                    <span className="text-xs font-bold tabular-nums" style={{ color: METRIC_COLORS.strengthTonnage.hex }}>{tonnageDisplay}</span>
                  </div>
                  <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Active Sets / Total Reps</span>
                    <span className="text-xs font-medium tabular-nums">
                      {summary.strengthSummary.activeSets} SETS / {summary.strengthSummary.totalReps} REPS
                    </span>
                  </div>
                </>
              )}

              {summary.swimSummary?.avgSwolf && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Average SWOLF</span>
                  <span className="text-xs font-medium tabular-nums">{summary.swimSummary.avgSwolf}</span>
                </div>
              )}

              {hasPower && (
                <>
                  <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Avg/Max Power</span>
                    <span className="text-xs font-medium tabular-nums">{Math.round(summary.avgPower || 0)} / {Math.round(summary.maxPower || 0)} W</span>
                  </div>
                  {userWeight && (
                    <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                      <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Avg/Max W/KG</span>
                      <div className="flex gap-2">
                        <span className="text-xs font-medium tabular-nums">
                          {(() => {
                            const weightKg = weightUnit === 'lbs' ? userWeight * 0.453592 : userWeight;
                            return ((summary.avgPower || 0) / weightKg).toFixed(1);
                          })()} / {(() => {
                            const weightKg = weightUnit === 'lbs' ? userWeight * 0.453592 : userWeight;
                            return ((summary.maxPower || 0) / weightKg).toFixed(1);
                          })()} W/KG
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">xPower</span>
                    <span className="text-xs font-medium tabular-nums">{Math.round(summary.xPower || 0)} W</span>
                  </div>
                  {isCycling && estimatedCp && (
                    <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                      <span className="text-[10px] uppercase tracking-widest font-bold text-orange-500/60 uppercase">ESTIMATED CP (ECP)</span>
                      <span className="text-xs font-bold text-orange-500 tabular-nums">
                        {estimatedCp} W
                      </span>
                    </div>
                  )}
                </>
              )}

              {!isStrength && (isCycling || (summary.avgCadence || 0) > 0) && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">
                    {isSwimming || isRowing ? 'Avg/Max Stroke Rate' : 'Avg/Max Cadence'}
                  </span>
                  <span className="text-xs font-medium tabular-nums">
                    {Math.round(summary.avgCadence || 0)} / {Math.round(summary.maxCadence || 0)} {isCycling ? 'RPM' : 'SPM'}
                  </span>
                </div>
              )}

              {!isStrength && (isSwimming || sportCategory === 'running' || sportCategory === 'hiking' || sportCategory === 'skiing' || isRowing) && summary.avgPaceSecPerKm && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">
                    {isSwimming ? 'Avg Swim Pace' : isRowing ? 'Avg 500M Split' : 'Avg / Best Pace'}
                  </span>
                  <span className="text-xs font-medium tabular-nums">
                    {isSwimming
                      ? `${formatPace(summary.swimSummary?.avgPaceSecPer100m || summary.avgPaceSecPerKm / 10)} MIN/100M`
                      : isRowing
                        ? `${formatPace(summary.avgPaceSecPerKm / 2)} MIN/500M`
                        : `${formatPace(summary.avgPaceSecPerKm)}${summary.bestPaceSecPerKm ? ` / ${formatPace(summary.bestPaceSecPerKm)}` : ''} MIN/KM`}
                  </span>
                </div>
              )}

              {!isStrength && (isCycling || (summary.avgSpeed || 0) > 0) && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Avg/Max Speed</span>
                  <span className="text-xs font-medium tabular-nums">{(summary.avgSpeed || 0).toFixed(1)} / {(summary.maxSpeed || 0).toFixed(1)} KM/H</span>
                </div>
              )}

              {(isCycling || (summary.avgHeartRate || 0) > 0) && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Avg/Max Heart Rate</span>
                  <span className="text-xs font-medium tabular-nums">{Math.round(summary.avgHeartRate || 0)} / {Math.round(summary.maxHeartRate || 0)} BPM</span>
                </div>
              )}

              {!isStrength && !isSwimming && (isCycling || (summary.totalAscent || 0) > 0) && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Elevation Gain</span>
                  <span className="text-xs font-medium tabular-nums">
                    {Math.round(summary.totalAscent || 0)} M
                  </span>
                </div>
              )}

              {hasPower && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Total Work</span>
                  <span className="text-xs font-medium tabular-nums">{Math.round(summary.work || 0)} KJ</span>
                </div>
              )}

              {summary.rpe && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Session RPE</span>
                  <span className="text-xs font-medium tabular-nums">{summary.rpe} / 10</span>
                </div>
              )}

              {(summary.calories || 0) > 0 && (
                <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                  <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Calories</span>
                  <span className="text-xs font-medium tabular-nums">{Math.round(summary.calories || 0)} KCAL</span>
                </div>
              )}

              <div className="flex justify-between items-center py-3 border-b border-app-border/50">
                <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">{stressTitle}</span>
                <span className="text-xs font-medium tabular-nums">{Math.round(summary.bikeScore || 0)} PTS</span>
              </div>
            </div>

            <div className={cn(
              "mt-8 grid gap-3 export-ignore",
              isFullscreen && "max-w-6xl mx-auto w-full",
              summary.source === 'manual' && isStrength ? "grid-cols-1" : (summary.source === 'manual' || isStrength) ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3"
            )}>
              {summary.source !== 'manual' && (
                <button 
                  onClick={exportOriginal}
                  className="flex items-center justify-center gap-2 py-3 bg-app-card/50 hover:bg-app-card/80 border border-app-border hover:border-orange-500/30 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all group"
                  title="Download Original File"
                >
                  <FileDown className="w-3 h-3 text-orange-500 group-hover:scale-110 transition-transform" />
                  ORIGINAL
                </button>
              )}
              {!isStrength && (
                <button 
                  onClick={exportGPX}
                  className="flex items-center justify-center gap-2 py-3 bg-app-card/50 hover:bg-app-card/80 border border-app-border hover:border-orange-500/30 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all group"
                  title="Download GPX File"
                >
                  <Download className="w-3 h-3 text-orange-500 group-hover:scale-110 transition-transform" />
                  GPX
                </button>
              )}
              <button 
                onClick={exportFullCSV}
                className="flex items-center justify-center gap-2 py-3 bg-app-card/50 hover:bg-app-card/80 border border-app-border hover:border-orange-500/30 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all group"
                title="Download Full Activity CSV"
              >
                <Table className="w-3 h-3 text-orange-500 group-hover:scale-110 transition-transform" />
                CSV
              </button>
            </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
