import { StrengthSummary } from '../../types';

type StrengthPatternKey = 'lowerCompound' | 'upperPull' | 'upperPush' | 'coreStability' | 'conditioning';

function classifyStrengthPattern(category?: string, name?: string): StrengthPatternKey {
  const txt = `${category || ''} ${name || ''}`.toLowerCase();
  if (
    txt.includes('squat') ||
    txt.includes('deadlift') ||
    txt.includes('lunge') ||
    txt.includes('leg_') ||
    txt.includes('leg ') ||
    txt.includes('calf') ||
    txt.includes('hip_') ||
    txt.includes('glute') ||
    txt.includes('hamstring') ||
    txt.includes('quad') ||
    txt.includes('split') ||
    txt.includes('olympic') ||
    txt.includes('clean') ||
    txt.includes('snatch') ||
    txt.includes('plyo')
  ) {
    return 'lowerCompound';
  }
  if (
    txt.includes('row') ||
    txt.includes('pull') ||
    txt.includes('lat') ||
    txt.includes('curl') ||
    txt.includes('shrug') ||
    txt.includes('face') ||
    txt.includes('pole') ||
    txt.includes('skierg') ||
    txt.includes('ski_erg')
  ) {
    return 'upperPull';
  }
  if (
    txt.includes('bench') ||
    txt.includes('push') ||
    txt.includes('press') ||
    txt.includes('shoulder') ||
    txt.includes('fly') ||
    txt.includes('tricep') ||
    txt.includes('dip')
  ) {
    return 'upperPush';
  }
  if (
    txt.includes('core') ||
    txt.includes('plank') ||
    txt.includes('crunch') ||
    txt.includes('sit_up') ||
    txt.includes('hyperextension') ||
    txt.includes('carry') ||
    txt.includes('chop') ||
    txt.includes('pallof') ||
    txt.includes('bridge') ||
    txt.includes('ab ')
  ) {
    return 'coreStability';
  }
  return 'conditioning';
}

export function buildStrengthCoachAnalysis(strength: StrengthSummary) {
  const activeSets = strength.sets.filter((s) => s.setType !== 'rest');
  const patterns: Record<StrengthPatternKey, { sets: number; reps: number; volumeKg: number }> = {
    lowerCompound: { sets: 0, reps: 0, volumeKg: 0 },
    upperPull: { sets: 0, reps: 0, volumeKg: 0 },
    upperPush: { sets: 0, reps: 0, volumeKg: 0 },
    coreStability: { sets: 0, reps: 0, volumeKg: 0 },
    conditioning: { sets: 0, reps: 0, volumeKg: 0 },
  };

  let topWeightKg = 0;
  let activeTimeSec = 0;
  let restSumSec = 0;
  let restCount = 0;

  for (const s of activeSets) {
    const key = classifyStrengthPattern(s.exerciseCategory, s.exerciseName);
    const reps = s.reps || 0;
    const wt = s.weightKg || 0;
    patterns[key].sets += 1;
    patterns[key].reps += reps;
    patterns[key].volumeKg += reps * wt;
    if (wt > topWeightKg) topWeightKg = wt;
    if (s.durationSec && s.durationSec > 0) activeTimeSec += s.durationSec;
    if (s.restSec && s.restSec > 0) {
      restSumSec += s.restSec;
      restCount += 1;
    }
  }

  const nonZeroPatterns = Object.fromEntries(
    Object.entries(patterns)
      .filter(([, v]) => v.sets > 0)
      .map(([k, v]) => [k, { ...v, volumeKg: Math.round(v.volumeKg * 10) / 10 }])
  );

  const upperSets = patterns.upperPull.sets + patterns.upperPush.sets;
  const lowerSets = patterns.lowerCompound.sets;
  const coreSets = patterns.coreStability.sets;
  let sessionFocus = 'Balanced Full-Body Strength';
  if (lowerSets > 0 && upperSets === 0) {
    sessionFocus = 'Lower-Body Force & Posterior Chain';
  } else if (upperSets > 0 && lowerSets === 0) {
    sessionFocus = coreSets > 0 ? 'Upper-Body Pull/Push & Core Stability' : 'Upper-Body Strength & Force';
  } else if (lowerSets > upperSets * 1.5) {
    sessionFocus = 'Lower-Dominant Compound Strength';
  } else if (upperSets > lowerSets * 1.5) {
    sessionFocus = 'Upper-Dominant Pull/Push & Core';
  } else if (coreSets >= Math.max(lowerSets, upperSets)) {
    sessionFocus = 'Core Stability, Posture & Mobility';
  }

  return {
    sessionFocus,
    topWeightKg: topWeightKg > 0 ? Math.round(topWeightKg * 10) / 10 : undefined,
    activeTimeMin: activeTimeSec > 0 ? Number((activeTimeSec / 60).toFixed(1)) : undefined,
    avgRestSec: restCount > 0 ? Math.round(restSumSec / restCount) : undefined,
    patterns: nonZeroPatterns,
  };
}
