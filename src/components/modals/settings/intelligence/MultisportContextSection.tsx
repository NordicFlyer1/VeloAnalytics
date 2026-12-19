import React from 'react';
import { cn } from '../../../../lib/utils';
import { ScrollableCapsules } from '../../../ui/ScrollableCapsules';
import { AISettings, SportCategory } from '../../../../types';
import { ALL_SPORTS_ORDER, SPORT_CONFIG } from '../../../../services/sportUtils';
import {
  DEFAULT_MULTISPORT_COACHING_CONTEXT,
  STRENGTH_GOAL_OPTIONS,
  TRAINING_PHASE_OPTIONS,
  getStrengthGoalMeta,
  getTrainingPhaseMeta,
} from '../../../../services/promptPresets';

interface MultisportContextSectionProps {
  aiSettings: AISettings;
  updateAiSettings: (updates: Partial<AISettings>) => void;
}

export const MultisportContextSection: React.FC<MultisportContextSectionProps> = ({
  aiSettings,
  updateAiSettings,
}) => {
  const coaching = aiSettings.multisportCoaching || DEFAULT_MULTISPORT_COACHING_CONTEXT;
  const activeSports = coaching.primarySports?.length
    ? coaching.primarySports
    : DEFAULT_MULTISPORT_COACHING_CONTEXT.primarySports;
  const activeStrengthMeta = getStrengthGoalMeta(coaching.strengthGoal);
  const activePhaseMeta = getTrainingPhaseMeta(coaching.trainingPhase);

  const updateCoaching = (patch: Partial<typeof coaching>) => {
    updateAiSettings({
      multisportCoaching: {
        ...coaching,
        primarySports: activeSports,
        ...patch,
      },
    });
  };

  const togglePrimarySport = (sport: SportCategory) => {
    const exists = activeSports.includes(sport);
    if (exists && activeSports.length <= 1) return;
    const nextSports = exists
      ? activeSports.filter((s) => s !== sport)
      : ALL_SPORTS_ORDER.filter((s) => s === sport || activeSports.includes(s));
    updateCoaching({ primarySports: nextSports });
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-app-bg/40 border border-app-border space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-app-text">
            Multisport Coaching Context
          </h3>
          <p className="text-[10px] text-app-muted mt-0.5 leading-relaxed">
            Injected automatically into every local &amp; cloud Coach query so AI understands your sports, why you lift, and your current season phase.
          </p>
        </div>
      </div>

      {/* Active Disciplines */}
      <div className="space-y-2">
        <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold block">
          Primary Training Disciplines
        </label>
        <ScrollableCapsules>
          {ALL_SPORTS_ORDER.map((sport) => {
            const meta = SPORT_CONFIG[sport];
            const isSelected = activeSports.includes(sport);
            return (
              <button
                key={sport}
                type="button"
                onClick={() => togglePrimarySport(sport)}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all shrink-0 cursor-pointer",
                  isSelected
                    ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                    : "text-app-muted hover:text-app-text"
                )}
              >
                {!isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                )}
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </ScrollableCapsules>
      </div>

      {/* Strength Purpose */}
      <div className="space-y-2">
        <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold block">
          Purpose of Strength Training
        </label>
        <ScrollableCapsules>
          {STRENGTH_GOAL_OPTIONS.map((opt) => {
            const active = coaching.strengthGoal === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateCoaching({ strengthGoal: opt.id })}
                title={opt.label}
                className={cn(
                  "px-3.5 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all shrink-0 cursor-pointer",
                  active
                    ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                    : "text-app-muted hover:text-app-text"
                )}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </ScrollableCapsules>
        <p className="text-[10px] text-app-muted leading-relaxed pl-1">
          <span className="font-bold text-app-text">{activeStrengthMeta.label}:</span> {activeStrengthMeta.compactHint}
        </p>
      </div>

      {/* Training Phase */}
      <div className="space-y-2">
        <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold block">
          Current Training Phase
        </label>
        <ScrollableCapsules>
          {TRAINING_PHASE_OPTIONS.map((opt) => {
            const active = coaching.trainingPhase === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateCoaching({ trainingPhase: opt.id })}
                title={opt.label}
                className={cn(
                  "px-3.5 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all shrink-0 cursor-pointer",
                  active
                    ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                    : "text-app-muted hover:text-app-text"
                )}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </ScrollableCapsules>
        <p className="text-[10px] text-app-muted leading-relaxed pl-1">
          <span className="font-bold text-app-text">{activePhaseMeta.label}:</span> {activePhaseMeta.description}
        </p>
      </div>

      {/* Athlete Goals / Notes */}
      <div className="space-y-2">
        <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold block">
          Athlete Goals &amp; Sport Context Notes (Optional)
        </label>
        <textarea
          rows={2}
          value={coaching.athleteNotes || ''}
          onChange={(e) => updateCoaching({ athleteNotes: e.target.value })}
          placeholder="e.g. Winter skate/classic XC skiing + summer gravel cycling; gym 2x/week for double-poling power, hip stability, and bone resilience without trashing key endurance intervals."
          className="w-full bg-app-bg/60 border border-app-border rounded-2xl px-4 py-3 text-xs text-app-text focus:outline-none focus:border-orange-500/50 resize-y min-h-[64px] leading-relaxed"
        />
      </div>
    </div>
  );
};
