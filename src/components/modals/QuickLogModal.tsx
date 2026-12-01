import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  X,
  Dumbbell,
  Plus,
  Trash2,
  Copy,
  BookmarkPlus,
  Activity,
  Clock,
  Heart,
  Flame,
  Check,
} from 'lucide-react';
import {
  ActivitySummary,
  CyclingDataPoint,
  HistoricalActivity,
  MultisportThresholds,
  PmcIncludedSports,
  SportCategory,
  StrengthSet,
  StrengthTemplate,
  StrengthTemplateSet,
} from '../../types';
import { cn, formatLocalDate } from '../../lib/utils';
import {
  ALL_SPORTS_ORDER,
  DEFAULT_MULTISPORT_THRESHOLDS,
  SPORT_CONFIG,
  calculateHRSS,
  calculatePaceLoad,
  calculateSRPE,
  calculateImpliedRI,
  computeStrengthSummary,
  speedToPaceSecPerKm,
} from '../../services/sportUtils';
import { getActivityData } from '../../services/storage';

interface QuickLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  weightUnit: 'kg' | 'lbs';
  maxHR: number;
  restingHR: number;
  multisportThresholds?: MultisportThresholds;
  pmcIncludedSports: PmcIncludedSports;
  strengthTemplates: StrengthTemplate[];
  onSaveTemplate: (template: StrengthTemplate) => void;
  history: HistoricalActivity[];
  onCreateActivity: (summary: ActivitySummary, points: CyclingDataPoint[]) => Promise<string>;
}

interface DraftExerciseRow {
  id: string;
  exerciseName: string;
  exerciseCategory: string;
  sets: number;
  reps: number;
  weightDisplay: number;
  restSec?: number;
}

const SPORT_DEFAULT_TITLES: Record<SportCategory, string> = {
  strength: 'Strength & Conditioning',
  running: 'Run Session',
  swimming: 'Pool Swim',
  skiing: 'XC Ski Session',
  rowing: 'Rowing Erg Session',
  hiking: 'Hike / Trail Walk',
  cycling: 'Bike Session',
  other: 'Cross-Training Session',
};

const QUICK_EXERCISES = [
  { name: 'Back Squat', category: 'squat' },
  { name: 'Romanian Deadlift', category: 'deadlift' },
  { name: 'Bulgarian Split Squat', category: 'lunge' },
  { name: 'Bench Press', category: 'bench_press' },
  { name: 'Bent-Over Row', category: 'row' },
  { name: 'Overhead Press', category: 'shoulder_press' },
  { name: 'Pull-Ups', category: 'pull_up' },
  { name: 'Single-Leg Glute Bridge', category: 'hip_raise' },
  { name: 'Weighted Plank', category: 'plank' },
  { name: 'Standing Calf Raise', category: 'calf_raise' },
];

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  isOpen,
  onClose,
  weightUnit,
  maxHR,
  restingHR,
  multisportThresholds,
  pmcIncludedSports,
  strengthTemplates,
  onSaveTemplate,
  history,
  onCreateActivity,
}) => {
  const [sportCategory, setSportCategory] = useState<SportCategory>('strength');
  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState(() => formatLocalDate(new Date()));
  const [timeStr, setTimeStr] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const [durationMin, setDurationMin] = useState<number>(45);
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [avgHRInput, setAvgHRInput] = useState<string>('');
  const [caloriesInput, setCaloriesInput] = useState<string>('');
  const [rpe, setRpe] = useState<number>(7);
  const [notes, setNotes] = useState<string>('');
  const [rows, setRows] = useState<DraftExerciseRow[]>([
    { id: 'row-1', exerciseName: 'Back Squat', exerciseCategory: 'squat', sets: 4, reps: 5, weightDisplay: weightUnit === 'lbs' ? 225 : 100, restSec: 120 },
    { id: 'row-2', exerciseName: 'Romanian Deadlift', exerciseCategory: 'deadlift', sets: 3, reps: 8, weightDisplay: weightUnit === 'lbs' ? 185 : 85, restSec: 90 },
  ]);
  const [templateName, setTemplateName] = useState('');
  const [showTemplateSave, setShowTemplateSave] = useState(false);
  const [isCopyingLast, setIsCopyingLast] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDateStr(formatLocalDate(new Date()));
    }
  }, [isOpen]);

  const toKg = (val: number) => (weightUnit === 'lbs' ? val / 2.20462 : val);
  const fromKg = (kg: number) => Math.round((weightUnit === 'lbs' ? kg * 2.20462 : kg) * 10) / 10;

  const estimatedStress = useMemo(() => {
    const durSec = Math.max(60, (durationMin || 0) * 60);
    const rawDist = parseFloat(distanceInput);
    const distMeters =
      Number.isFinite(rawDist) && rawDist > 0
        ? sportCategory === 'swimming' || sportCategory === 'rowing'
          ? rawDist
          : rawDist * 1000
        : 0;
    const avgSpeedKmh = distMeters > 0 ? (distMeters / durSec) * 3.6 : undefined;

    if ((sportCategory === 'running' || sportCategory === 'swimming') && avgSpeedKmh) {
      const thresholds: MultisportThresholds = {
        ...DEFAULT_MULTISPORT_THRESHOLDS,
        ...(multisportThresholds || {}),
        restingHR,
      };
      const paceLoad = calculatePaceLoad({
        sportCategory,
        durationSec: durSec,
        avgSpeedKmh,
        thresholds,
      });
      if (paceLoad !== undefined && paceLoad > 0) {
        return { value: paceLoad, source: 'paceLoad' as const };
      }
    }

    const hrVal = Number(avgHRInput);
    if (hrVal > restingHR && hrVal <= 230) {
      const hrss = calculateHRSS({
        durationSec: durSec,
        avgHR: hrVal,
        maxHR,
        restingHR,
      });
      if (hrss !== undefined && hrss > 0) {
        return { value: hrss, source: 'hrss' as const };
      }
    }
    return { value: calculateSRPE(durSec, rpe), source: 'srpe' as const };
  }, [sportCategory, durationMin, distanceInput, avgHRInput, restingHR, maxHR, multisportThresholds, rpe]);

  const strengthPreview = useMemo(() => {
    let totalSets = 0;
    let totalReps = 0;
    let totalVolumeKg = 0;
    for (const r of rows) {
      const s = Math.max(0, r.sets || 0);
      const reps = Math.max(0, r.reps || 0);
      const wKg = Math.max(0, toKg(r.weightDisplay || 0));
      totalSets += s;
      totalReps += s * reps;
      totalVolumeKg += s * reps * wKg;
    }
    return {
      totalSets,
      totalReps,
      totalVolumeDisplay: Math.round(fromKg(totalVolumeKg)),
    };
  }, [rows, weightUnit]);

  const lastStrengthActivity = useMemo(() => {
    return [...history]
      .filter((h) => h.sportCategory === 'strength')
      .sort((a, b) => (b.startTime || b.date).localeCompare(a.startTime || a.date))[0];
  }, [history]);

  if (!isOpen) return null;

  const applyTemplate = (tpl: StrengthTemplate) => {
    setRows(
      tpl.items.map((item, idx) => ({
        id: `tpl-${Date.now()}-${idx}`,
        exerciseName: item.exerciseName,
        exerciseCategory: item.exerciseCategory,
        sets: item.sets,
        reps: item.reps,
        weightDisplay: fromKg(item.weightKg),
        restSec: item.restSec,
      }))
    );
    if (!title.trim()) {
      setTitle(tpl.name);
    }
  };

  const handleCopyLastStrength = async () => {
    if (!lastStrengthActivity) return;
    setIsCopyingLast(true);
    try {
      const stored = await getActivityData(lastStrengthActivity.id);
      const sets = stored?.fullSummary?.strengthSummary?.sets || lastStrengthActivity.fullSummary?.strengthSummary?.sets || [];
      if (sets.length > 0) {
        // Group consecutive/matching exercise names back into draft rows
        const grouped: DraftExerciseRow[] = [];
        for (const s of sets) {
          if (s.setType === 'rest') continue;
          const prev = grouped[grouped.length - 1];
          const wDisp = fromKg(s.weightKg || 0);
          if (
            prev &&
            prev.exerciseName === s.exerciseName &&
            prev.reps === (s.reps || 0) &&
            Math.abs(prev.weightDisplay - wDisp) < 0.2
          ) {
            prev.sets += 1;
          } else {
            grouped.push({
              id: `copy-${Date.now()}-${grouped.length}`,
              exerciseName: s.exerciseName || 'Strength Set',
              exerciseCategory: s.exerciseCategory || 'strength',
              sets: 1,
              reps: s.reps || 0,
              weightDisplay: wDisp,
              restSec: s.restSec,
            });
          }
        }
        if (grouped.length > 0) {
          setRows(grouped);
        }
      }
    } catch (e) {
      console.error('Failed to copy last strength session:', e);
    } finally {
      setIsCopyingLast(false);
    }
  };

  const handleSaveNewTemplate = () => {
    const cleanName = templateName.trim() || title.trim() || 'Custom Strength Routine';
    const items: StrengthTemplateSet[] = rows
      .filter((r) => r.exerciseName.trim())
      .map((r) => ({
        exerciseName: r.exerciseName.trim(),
        exerciseCategory: r.exerciseCategory || 'strength',
        sets: Math.max(1, r.sets || 1),
        reps: Math.max(0, r.reps || 0),
        weightKg: Math.round(toKg(Math.max(0, r.weightDisplay || 0)) * 10) / 10,
        restSec: r.restSec,
      }));
    if (items.length === 0) return;

    onSaveTemplate({
      id: `tpl-custom-${Date.now()}`,
      name: cleanName,
      items,
    });
    setTemplateName('');
    setShowTemplateSave(false);
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}`,
        exerciseName: 'Bench Press',
        exerciseCategory: 'bench_press',
        sets: 3,
        reps: 8,
        weightDisplay: weightUnit === 'lbs' ? 135 : 60,
        restSec: 90,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);

    try {
      const safeDurationSec = Math.max(60, Math.round((durationMin || 30) * 60));
      const startIso = `${dateStr}T${timeStr || '09:00'}:00`;
      const startDate = new Date(startIso);
      const validStart = isNaN(startDate.getTime()) ? new Date() : startDate;
      const endDate = new Date(validStart.getTime() + safeDurationSec * 1000);

      const rawDist = parseFloat(distanceInput);
      const distanceMeters =
        Number.isFinite(rawDist) && rawDist > 0
          ? sportCategory === 'swimming' || sportCategory === 'rowing'
            ? rawDist
            : rawDist * 1000
          : 0;

      const avgSpeedKmh =
        distanceMeters > 0 && safeDurationSec > 0
          ? (distanceMeters / safeDurationSec) * 3.6
          : undefined;

      const avgHRVal = Number(avgHRInput);
      const validHR = Number.isFinite(avgHRVal) && avgHRVal > 30 ? avgHRVal : undefined;
      const calVal = Number(caloriesInput);
      const validCalories = Number.isFinite(calVal) && calVal > 0 ? Math.round(calVal) : undefined;

      // Expand strength draft rows into discrete StrengthSet entries
      let strengthSummary = undefined;
      if (sportCategory === 'strength') {
        const expandedSets: StrengthSet[] = [];
        let idx = 1;
        for (const r of rows) {
          if (!r.exerciseName.trim()) continue;
          const setCount = Math.max(1, Math.round(r.sets || 1));
          const weightKg = Math.round(toKg(Math.max(0, r.weightDisplay || 0)) * 10) / 10;
          for (let s = 0; s < setCount; s++) {
            expandedSets.push({
              id: `man-set-${idx}`,
              index: idx,
              exerciseCategory: r.exerciseCategory || 'strength',
              exerciseName: r.exerciseName.trim(),
              setType: 'active',
              reps: Math.max(0, Math.round(r.reps || 0)),
              weightKg,
              restSec: r.restSec,
            });
            idx++;
          }
        }
        if (expandedSets.length > 0) {
          strengthSummary = computeStrengthSummary(expandedSets);
        }
      }

      const points: CyclingDataPoint[] = [
        {
          timestamp: validStart,
          heartRate: validHR,
          speed: avgSpeedKmh,
          distance: 0,
        },
        {
          timestamp: endDate,
          heartRate: validHR,
          speed: avgSpeedKmh,
          distance: distanceMeters,
        },
      ];

      const resolvedName = title.trim() || SPORT_DEFAULT_TITLES[sportCategory];
      const newSummary: ActivitySummary = {
        name: resolvedName,
        startTime: validStart,
        duration: safeDurationSec,
        distance: distanceMeters,
        sportCategory,
        subSport: sportCategory === 'strength' ? 'strength_training' : sportCategory,
        source: 'manual',
        stressSource: estimatedStress.source,
        bikeScore: estimatedStress.value,
        relativeIntensity: calculateImpliedRI(estimatedStress.value, safeDurationSec),
        rpe,
        calories: validCalories,
        notes: notes.trim() || undefined,
        avgHeartRate: validHR,
        maxHeartRate: validHR ? Math.min(maxHR, Math.round(validHR * 1.12)) : undefined,
        avgSpeed: avgSpeedKmh,
        maxSpeed: avgSpeedKmh,
        avgPaceSecPerKm: avgSpeedKmh ? speedToPaceSecPerKm(avgSpeedKmh) : undefined,
        strengthSummary,
      };

      await onCreateActivity(newSummary, points);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const distanceUnitLabel = sportCategory === 'swimming' || sportCategory === 'rowing' ? 'M' : 'KM';
  const isPmcIncluded = pmcIncludedSports[sportCategory] !== false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        className="bg-app-card border border-app-border rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-app-border bg-app-card/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-500">
              {sportCategory === 'strength' ? <Dumbbell className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-app-text">Quick-Log Workout</h2>
              <p className="text-[10px] uppercase tracking-widest font-bold text-app-muted mt-0.5">
                Manual Session &amp; Strength Builder
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-2 hover:bg-app-bg rounded-full transition-colors text-app-muted hover:text-app-text cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1">
          {/* Sport Capsule Picker */}
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted block">
              Discipline
            </label>
            <div className="flex overflow-x-auto no-scrollbar whitespace-nowrap gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
              {ALL_SPORTS_ORDER.map((sport) => {
                const cfg = SPORT_CONFIG[sport];
                const active = sportCategory === sport;
                return (
                  <button
                    key={sport}
                    type="button"
                    onClick={() => setSportCategory(sport)}
                    className={cn(
                      'px-3.5 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all shrink-0 cursor-pointer',
                      active
                        ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                        : 'text-app-muted hover:text-app-text'
                    )}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core Session Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted block mb-1.5">
                Session Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={SPORT_DEFAULT_TITLES[sportCategory]}
                className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:border-orange-500 outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted block mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                required
                className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:border-orange-500 outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted block mb-1.5">
                Start Time
              </label>
              <input
                type="time"
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:border-orange-500 outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted flex items-center gap-1.5 mb-1.5">
                <Clock className="w-3 h-3 text-orange-500" />
                Duration (MIN)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={durationMin}
                onChange={(e) => setDurationMin(Math.max(1, Number(e.target.value) || 0))}
                required
                className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:border-orange-500 outline-none tabular-nums"
              />
            </div>

            {sportCategory !== 'strength' ? (
              <div>
                <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted block mb-1.5">
                  Distance ({distanceUnitLabel}) — Optional
                </label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={distanceInput}
                  onChange={(e) => setDistanceInput(e.target.value)}
                  placeholder={distanceUnitLabel === 'M' ? 'e.g. 2000' : 'e.g. 8.5'}
                  className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:border-orange-500 outline-none tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted flex items-center gap-1.5 mb-1.5">
                  <Flame className="w-3 h-3 text-amber-400" />
                  Calories (KCAL) — Optional
                </label>
                <input
                  type="number"
                  min={0}
                  value={caloriesInput}
                  onChange={(e) => setCaloriesInput(e.target.value)}
                  placeholder="e.g. 340"
                  className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:border-orange-500 outline-none tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted flex items-center gap-1.5 mb-1.5">
                <Heart className="w-3 h-3 text-red-400" />
                Avg Heart Rate (BPM) — Optional
              </label>
              <input
                type="number"
                min={40}
                max={230}
                value={avgHRInput}
                onChange={(e) => setAvgHRInput(e.target.value)}
                placeholder="Uses HRR TRIMP if entered"
                className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:border-orange-500 outline-none tabular-nums"
              />
            </div>

            {sportCategory !== 'strength' && (
              <div>
                <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted block mb-1.5">
                  Calories (KCAL) — Optional
                </label>
                <input
                  type="number"
                  min={0}
                  value={caloriesInput}
                  onChange={(e) => setCaloriesInput(e.target.value)}
                  placeholder="e.g. 420"
                  className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:border-orange-500 outline-none tabular-nums"
                />
              </div>
            )}
          </div>

          {/* RPE Selector + Live Load Preview */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted">
                Perceived Effort (RPE {rpe}/10)
              </label>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-app-muted tabular-nums">
                <span>Est. Load:</span>
                <span className="text-orange-500">
                  {estimatedStress.value.toFixed(1)}{' '}
                  {estimatedStress.source === 'paceLoad'
                    ? 'PACELOAD'
                    : estimatedStress.source === 'hrss'
                      ? 'HRSS'
                      : 'SRPE'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{isPmcIncluded ? 'Included in PMC' : 'Excluded from PMC'}</span>
              </div>
            </div>
            <div className="grid grid-cols-10 gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRpe(val)}
                  className={cn(
                    'py-2 rounded-full text-[11px] font-bold transition-all tabular-nums cursor-pointer',
                    rpe === val
                      ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                      : 'text-app-muted hover:text-app-text'
                  )}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          {/* Strength Exercise & Set Builder */}
          {sportCategory === 'strength' && (
            <div className="space-y-4 pt-2 border-t border-app-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-app-text">
                    Strength Set Log
                  </h3>
                  <p className="text-[10px] uppercase tracking-widest text-app-muted font-bold tabular-nums mt-0.5">
                    {rows.length} Exercises · {strengthPreview.totalSets} Sets · {strengthPreview.totalReps} Reps · {strengthPreview.totalVolumeDisplay.toLocaleString()} {weightUnit.toUpperCase()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {lastStrengthActivity && (
                    <button
                      type="button"
                      onClick={handleCopyLastStrength}
                      disabled={isCopyingLast}
                      className="px-3 py-1.5 rounded-full border border-app-border bg-app-bg/60 hover:border-orange-500/40 text-[10px] font-bold uppercase tracking-wider text-app-text flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Copy className="w-3 h-3 text-orange-500" />
                      <span>Copy Last</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowTemplateSave(!showTemplateSave)}
                    className="px-3 py-1.5 rounded-full border border-app-border bg-app-bg/60 hover:border-orange-500/40 text-[10px] font-bold uppercase tracking-wider text-app-text flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <BookmarkPlus className="w-3 h-3 text-orange-500" />
                    <span>Save Template</span>
                  </button>
                </div>
              </div>

              {/* Template Presets */}
              <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
                {strengthTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="px-3 py-1.5 rounded-full border border-app-border bg-app-bg/40 hover:bg-orange-500/10 hover:border-orange-500/30 text-[10px] font-bold uppercase tracking-wider text-app-muted hover:text-app-text whitespace-nowrap shrink-0 transition-all cursor-pointer"
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>

              {showTemplateSave && (
                <div className="flex items-center gap-2 p-3 rounded-2xl bg-app-bg/70 border border-app-border">
                  <input
                    type="text"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Template name (e.g. Winter Heavy Squat)"
                    className="flex-1 bg-app-card border border-app-border rounded-xl px-3 py-2 text-xs text-app-text focus:border-orange-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNewTemplate}
                    className="px-3.5 py-2 rounded-full bg-orange-500 text-black text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Save
                  </button>
                </div>
              )}

              {/* Set Rows Table */}
              <div className="border border-app-border rounded-2xl overflow-hidden">
                <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-app-bg/60 border-b border-app-border text-[10px] uppercase tracking-widest font-bold text-app-muted">
                  <div className="col-span-5">Exercise</div>
                  <div className="col-span-2 text-right">Sets</div>
                  <div className="col-span-2 text-right">Reps</div>
                  <div className="col-span-2 text-right">{weightUnit.toUpperCase()}</div>
                  <div className="col-span-1"></div>
                </div>
                <div className="divide-y divide-app-border/50">
                  {rows.map((row) => (
                    <div key={row.id} className="grid grid-cols-12 gap-2 px-3 py-2 items-center min-h-[44px]">
                      <div className="col-span-5">
                        <input
                          type="text"
                          list="velo-quick-exercises"
                          value={row.exerciseName}
                          onChange={(e) => {
                            const val = e.target.value;
                            const preset = QUICK_EXERCISES.find((q) => q.name.toLowerCase() === val.toLowerCase());
                            setRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id
                                  ? { ...item, exerciseName: val, exerciseCategory: preset?.category || item.exerciseCategory }
                                  : item
                              )
                            );
                          }}
                          className="w-full bg-transparent border border-transparent focus:border-orange-500/60 focus:bg-app-bg rounded-lg px-2 py-1 text-xs font-medium text-app-text outline-none"
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={row.sets}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id ? { ...item, sets: Math.max(1, Number(e.target.value) || 1) } : item
                              )
                            )
                          }
                          className="w-full bg-app-bg/50 border border-app-border rounded-lg px-2 py-1 text-xs text-right text-app-text outline-none focus:border-orange-500 tabular-nums"
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={row.reps}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id ? { ...item, reps: Math.max(0, Number(e.target.value) || 0) } : item
                              )
                            )
                          }
                          className="w-full bg-app-bg/50 border border-app-border rounded-lg px-2 py-1 text-xs text-right text-app-text outline-none focus:border-orange-500 tabular-nums"
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={row.weightDisplay}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id ? { ...item, weightDisplay: Math.max(0, Number(e.target.value) || 0) } : item
                              )
                            )
                          }
                          className="w-full bg-app-bg/50 border border-app-border rounded-lg px-2 py-1 text-xs text-right text-app-text outline-none focus:border-orange-500 tabular-nums"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}
                          className="p-1.5 text-app-muted hover:text-red-500 transition-colors cursor-pointer"
                          title="Remove Exercise"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <datalist id="velo-quick-exercises">
                  {QUICK_EXERCISES.map((ex) => (
                    <option key={ex.name} value={ex.name} />
                  ))}
                </datalist>
              </div>

              <button
                type="button"
                onClick={handleAddRow}
                className="w-full py-2.5 rounded-full border border-dashed border-app-border hover:border-orange-500/40 text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-orange-500 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Exercise</span>
              </button>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="text-[10px] uppercase tracking-widest font-bold text-app-muted block mb-1.5">
              Session Notes — Optional
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Feeling strong on top sets, slight hamstring tightness..."
              className="w-full bg-app-bg border border-app-border rounded-xl px-3.5 py-2 text-xs text-app-text focus:border-orange-500 outline-none resize-none"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-app-border bg-app-card/60 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-full border border-app-border text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-app-text transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving}
            className="px-6 py-2.5 rounded-full bg-orange-500 hover:bg-orange-400 text-black text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-orange-500/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save Workout'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
