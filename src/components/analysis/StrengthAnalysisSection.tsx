import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Dumbbell, Image, Table, Plus, Trash2 } from 'lucide-react';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { ActivitySummary, StrengthSet } from '../../types';
import { exportComponentAsImage } from '../../lib/chartExport';
import { exportToCSV } from '../../lib/csvExport';
import { computeStrengthSummary, calculateSRPE, calculateImpliedRI, normalizeStressSource } from '../../services/sportUtils';
import { cn } from '../../lib/utils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface StrengthAnalysisSectionProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  summary: ActivitySummary;
  weightUnit: 'kg' | 'lbs';
  currentActivityId: string | null;
  onUpdateSummary: (id: string, updated: ActivitySummary) => void;
}

export const StrengthAnalysisSection: React.FC<StrengthAnalysisSectionProps> = ({
  isExpanded,
  setIsExpanded,
  summary,
  weightUnit,
  currentActivityId,
  onUpdateSummary,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);
  const [newExercise, setNewExercise] = useState('Back Squat');
  const [newReps, setNewReps] = useState(8);
  const [newWeightDisplay, setNewWeightDisplay] = useState(weightUnit === 'lbs' ? 135 : 60);

  const sets = summary.strengthSummary?.sets || [];
  const computed = summary.strengthSummary || computeStrengthSummary(sets);
  const hasTimeData = sets.some((s) => typeof s.durationSec === 'number' && s.durationSec > 0);
  const hasRestData = sets.some((s) => typeof s.restSec === 'number' && s.restSec > 0);

  const sequentialSetNumbers = React.useMemo(() => {
    let seq = 0;
    return sets.map((s) => {
      if (s.setType === 'rest') return null;
      seq += 1;
      return seq;
    });
  }, [sets]);

  const formatSetSeconds = (sec?: number): string => {
    if (sec === undefined || !Number.isFinite(sec) || sec <= 0) return '--';
    const rounded = Math.round(sec);
    const mins = Math.floor(rounded / 60);
    const rem = rounded % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  };

  const toDisplayWeight = (kg?: number) => {
    if (!kg || !Number.isFinite(kg)) return 0;
    return Math.round((weightUnit === 'lbs' ? kg * 2.20462 : kg) * 10) / 10;
  };
  const toKg = (disp: number) => (weightUnit === 'lbs' ? disp / 2.20462 : disp);

  const commitSets = (nextSets: StrengthSet[]) => {
    if (!currentActivityId) return;
    const nextStrengthSummary = computeStrengthSummary(nextSets);
    onUpdateSummary(currentActivityId, {
      ...summary,
      strengthSummary: nextStrengthSummary,
    });
  };

  const handleSetUpdate = (setId: string, patch: Partial<StrengthSet>) => {
    const next = sets.map((s) => (s.id === setId ? { ...s, ...patch } : s));
    commitSets(next);
  };

  const handleDeleteSet = (setId: string) => {
    const next = sets.filter((s) => s.id !== setId).map((s, idx) => ({ ...s, index: idx + 1 }));
    commitSets(next);
  };

  const handleAddSet = () => {
    const nextSet: StrengthSet = {
      id: `set-${Date.now()}-${sets.length + 1}`,
      index: sets.length + 1,
      exerciseCategory: 'strength',
      exerciseName: newExercise.trim() || 'Strength Set',
      setType: 'active',
      reps: Math.max(0, newReps),
      weightKg: Math.round(toKg(Math.max(0, newWeightDisplay)) * 10) / 10,
    };
    commitSets([...sets, nextSet]);
  };

  const handleRpeChange = (nextRpe: number) => {
    if (!currentActivityId) return;
    const isSrpeMode = normalizeStressSource(summary.stressSource) === 'srpe' || (!summary.avgHeartRate && !summary.xPower);
    const nextBikeScore = isSrpeMode
      ? calculateSRPE(summary.duration, nextRpe)
      : summary.bikeScore;

    onUpdateSummary(currentActivityId, {
      ...summary,
      rpe: nextRpe,
      ...(isSrpeMode
        ? {
            stressSource: 'srpe',
            bikeScore: nextBikeScore,
            relativeIntensity: calculateImpliedRI(nextBikeScore, summary.duration),
          }
        : {}),
    });
  };

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          await exportComponentAsImage(containerRef.current, `Velo_Strength_${Date.now()}.png`);
        }
      },
    },
    {
      label: 'Sets (CSV)',
      icon: Table,
      onClick: () => {
        const rows = sets.map((s, idx) => ({
          Sets: sequentialSetNumbers[idx] ?? 'REST',
          Exercise: s.exerciseName,
          Type: s.setType,
          ...(hasTimeData ? { Time: formatSetSeconds(s.durationSec) } : {}),
          ...(hasRestData ? { Rest: formatSetSeconds(s.restSec) } : {}),
          Reps: s.reps || 0,
          [`Weight_${weightUnit.toUpperCase()}`]: toDisplayWeight(s.weightKg),
          [`Volume_${weightUnit.toUpperCase()}`]: Math.round((s.reps || 0) * toDisplayWeight(s.weightKg)),
        }));
        exportToCSV(rows, `Velo_Strength_${summary.name || 'Session'}.csv`);
      },
    },
  ];

  const totalTonnageDisplay = Math.round(toDisplayWeight(computed.totalVolumeKg));

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader
        icon={Dumbbell}
        title="Strength & Sets"
        description="Exercise volume, reps, tonnage, and inline set editor"
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: 'Strength & Sets Breakdown',
          description:
            'Tracks total training tonnage (sets × reps × weight), active sets, and session RPE. Edit weights or add sets inline—ideal when Garmin records sets without load values.',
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
              {/* 4-Card KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(275px,1.45fr)] gap-3 sm:gap-4">
                <div className="bg-app-bg border border-app-border rounded-2xl p-4 min-w-0">
                  <div className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Total Tonnage</div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-light tracking-tighter tabular-nums" style={{ color: METRIC_COLORS.strengthTonnage.hex }}>
                      {totalTonnageDisplay.toLocaleString()}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      {weightUnit.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="bg-app-bg border border-app-border rounded-2xl p-4 min-w-0">
                  <div className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Active Sets / Reps</div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-light tracking-tighter tabular-nums" style={{ color: METRIC_COLORS.strengthSets.hex }}>
                      {computed.activeSets}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted tabular-nums">
                      / {computed.totalReps} REPS
                    </span>
                  </div>
                </div>

                <div className="col-span-2 sm:col-span-1 bg-app-bg border border-app-border rounded-2xl p-4 min-w-0">
                  <div className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Exercises</div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-light tracking-tighter tabular-nums">
                      {computed.exercises.length}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">MOVEMENTS</span>
                  </div>
                </div>

                <div className="col-span-2 sm:col-span-3 lg:col-span-1 bg-app-bg border border-app-border rounded-2xl p-4 flex flex-col justify-between min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-app-muted">Session RPE</span>
                    {summary.rpe !== undefined && (
                      <span className="text-[10px] font-bold uppercase tracking-widest text-orange-500 tabular-nums">
                        {summary.rpe}/10
                      </span>
                    )}
                  </div>
                  <div className="mt-2">
                    <div className="grid grid-cols-10 gap-0.5 bg-app-card/60 p-1 rounded-full border border-app-border">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => handleRpeChange(val)}
                          title={`Set Session RPE ${val}/10`}
                          className={cn(
                            'py-1 rounded-full text-[10px] font-bold tabular-nums transition-all cursor-pointer text-center',
                            summary.rpe === val
                              ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                              : 'text-app-muted hover:text-app-text'
                          )}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Sets Table */}
              {sets.length > 0 ? (
                <div className={cn(
                  'border border-app-border rounded-2xl overflow-x-auto',
                  isFullscreen && 'flex-1 min-h-0 max-h-[calc(100vh-360px)] overflow-y-auto custom-scrollbar'
                )}>
                  <table className="w-full text-left border-collapse">
                    <thead className={isFullscreen ? 'sticky top-0 z-10 bg-app-bg' : undefined}>
                      <tr className="border-b border-app-border bg-app-bg/50 text-[10px] uppercase tracking-widest font-bold text-app-muted">
                        <th className="py-3 px-4">Sets</th>
                        <th className="py-3 px-4">Exercise</th>
                        {hasTimeData && <th className="py-3 px-4 text-right">Time</th>}
                        {hasRestData && <th className="py-3 px-4 text-right">Rest</th>}
                        <th className="py-3 px-4 text-right">Reps</th>
                        <th className="py-3 px-4 text-right">Weight ({weightUnit.toUpperCase()})</th>
                        <th className="py-3 px-4 text-right">Volume ({weightUnit.toUpperCase()})</th>
                        <th className="py-3 px-4 text-right export-ignore">Action</th>
                      </tr>
                    </thead>
                    <tbody className={cn('divide-y divide-app-border/40', isFullscreen ? 'text-sm' : 'text-xs')}>
                      {sets.map((s, idx) => {
                        const dispWeight = toDisplayWeight(s.weightKg);
                        const volDisplay = Math.round((s.reps || 0) * dispWeight);
                        const setNum = sequentialSetNumbers[idx];
                        return (
                          <tr key={s.id} className="hover:bg-app-bg/40 transition-colors h-[42px]">
                            <td className="py-2 px-4 font-mono text-app-muted tabular-nums">
                              {setNum !== null ? setNum : 'REST'}
                            </td>
                            <td className="py-2 px-4">
                              <input
                                type="text"
                                value={s.exerciseName}
                                onChange={(e) => handleSetUpdate(s.id, { exerciseName: e.target.value })}
                                className="bg-transparent border border-transparent focus:border-orange-500/60 focus:bg-app-bg rounded px-2 py-1 text-xs font-medium text-app-text outline-none w-full max-w-[240px]"
                              />
                            </td>
                            {hasTimeData && (
                              <td className="py-2 px-4 text-right font-mono tabular-nums text-app-muted">
                                {formatSetSeconds(s.durationSec)}
                              </td>
                            )}
                            {hasRestData && (
                              <td className="py-2 px-4 text-right font-mono tabular-nums text-app-muted">
                                {formatSetSeconds(s.restSec)}
                              </td>
                            )}
                            <td className="py-2 px-4 text-right">
                              <input
                                type="number"
                                min={0}
                                value={s.reps ?? 0}
                                onChange={(e) => handleSetUpdate(s.id, { reps: Math.max(0, Number(e.target.value) || 0) })}
                                className="w-16 bg-app-bg/40 border border-app-border rounded px-2 py-1 text-xs text-right tabular-nums outline-none focus:border-orange-500"
                              />
                            </td>
                            <td className="py-2 px-4 text-right">
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={dispWeight}
                                onChange={(e) =>
                                  handleSetUpdate(s.id, {
                                    weightKg: Math.round(toKg(Math.max(0, Number(e.target.value) || 0)) * 10) / 10,
                                  })
                                }
                                className="w-20 bg-app-bg/40 border border-app-border rounded px-2 py-1 text-xs text-right tabular-nums outline-none focus:border-orange-500"
                              />
                            </td>
                            <td className="py-2 px-4 text-right font-mono tabular-nums text-app-text">
                              {volDisplay.toLocaleString()}
                            </td>
                            <td className="py-2 px-4 text-right export-ignore">
                              <button
                                type="button"
                                onClick={() => handleDeleteSet(s.id)}
                                className="p-1 text-app-muted hover:text-red-500 transition-colors cursor-pointer"
                                title="Delete Set"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 rounded-2xl border border-dashed border-app-border text-center text-xs text-app-muted">
                  No individual set weights were recorded in this file. Add sets below to log exercises and tonnage.
                </div>
              )}

              {/* Quick Inline Add Set Bar */}
              <div className="flex flex-wrap items-center gap-2 pt-2 export-ignore">
                <input
                  type="text"
                  value={newExercise}
                  onChange={(e) => setNewExercise(e.target.value)}
                  placeholder="Exercise name"
                  className="flex-1 min-w-[160px] bg-app-bg border border-app-border rounded-full px-4 py-2 text-xs text-app-text focus:border-orange-500 outline-none"
                />
                <div className="flex items-center gap-1.5 bg-app-bg border border-app-border rounded-full px-3 py-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">REPS</span>
                  <input
                    type="number"
                    min={0}
                    value={newReps}
                    onChange={(e) => setNewReps(Math.max(0, Number(e.target.value) || 0))}
                    className="w-12 bg-transparent text-xs text-right tabular-nums outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5 bg-app-bg border border-app-border rounded-full px-3 py-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">{weightUnit.toUpperCase()}</span>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={newWeightDisplay}
                    onChange={(e) => setNewWeightDisplay(Math.max(0, Number(e.target.value) || 0))}
                    className="w-14 bg-transparent text-xs text-right tabular-nums outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddSet}
                  className="px-4 py-2.5 rounded-full bg-orange-500 hover:bg-orange-400 text-black text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 shadow-lg shadow-orange-500/20 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Set</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
