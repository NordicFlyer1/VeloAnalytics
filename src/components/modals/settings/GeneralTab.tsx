import React, { useMemo, useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Zap, Activity, User, Eye, Globe, FlaskConical, Sparkles, Check } from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  AISettings,
  HistoricalActivity,
  PmcIncludedSports,
  MultisportThresholds,
  SportCategory,
} from '../../../types';
import { ALL_SPORTS_ORDER, SPORT_CONFIG } from '../../../services/sportUtils';

interface DiscoveredCpWPrime {
  cp: number;
  wPrime: number; // Joules
  sourceLabel: string;
  effortCount: number;
  rSquared: number | null;
}

function estimateFromHistoryCurves(history: HistoricalActivity[]): DiscoveredCpWPrime | null {
  const cutoffMs = Date.now() - 90 * 86400000;
  const withCurves = history.filter((act) => {
    const sport = act.sportCategory || 'cycling';
    return sport === 'cycling' && Array.isArray(act.powerCurve) && act.powerCurve.length > 0;
  });
  if (withCurves.length === 0) return null;

  const recent90 = withCurves.filter((act) => {
    const t = act.startTime
      ? new Date(act.startTime).getTime()
      : new Date(`${act.date}T12:00:00`).getTime();
    return !Number.isNaN(t) && t >= cutoffMs;
  });

  const runRegression = (rides: HistoricalActivity[], windowLabel: string): DiscoveredCpWPrime | null => {
    const durations = [60, 180, 300, 600, 1200];
    const bestEfforts: { t: number; w: number }[] = [];

    for (const t of durations) {
      let maxPower = 0;
      for (const ride of rides) {
        const pt = ride.powerCurve?.find((p) => p.duration === t);
        if (pt && Number.isFinite(pt.power) && pt.power > maxPower) {
          maxPower = pt.power;
        }
      }
      if (maxPower > 0) {
        bestEfforts.push({ t, w: maxPower * t });
      }
    }

    if (bestEfforts.length < 3) return null;

    const n = bestEfforts.length;
    const sumX = bestEfforts.reduce((acc, v) => acc + v.t, 0);
    const sumY = bestEfforts.reduce((acc, v) => acc + v.w, 0);
    const sumXY = bestEfforts.reduce((acc, v) => acc + v.t * v.w, 0);
    const sumX2 = bestEfforts.reduce((acc, v) => acc + v.t * v.t, 0);
    const denom = n * sumX2 - sumX * sumX;
    if (denom === 0) return null;

    const cp = (n * sumXY - sumX * sumY) / denom;
    const wPrime = (sumY - cp * sumX) / n;
    if (!Number.isFinite(cp) || !Number.isFinite(wPrime) || cp <= 50 || wPrime < 1000) {
      return null;
    }

    // Coefficient of determination (R²) to indicate curve fit quality
    const meanY = sumY / n;
    const ssTot = bestEfforts.reduce((acc, v) => acc + Math.pow(v.w - meanY, 2), 0);
    const ssRes = bestEfforts.reduce((acc, v) => acc + Math.pow(v.w - (cp * v.t + wPrime), 2), 0);
    const rSquared = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : null;

    return {
      cp: Math.round(cp),
      wPrime: Math.round(wPrime),
      sourceLabel: `${windowLabel} · ${rides.length} ride${rides.length === 1 ? '' : 's'}`,
      effortCount: n,
      rSquared,
    };
  };

  if (recent90.length >= 2) {
    const recentFit = runRegression(recent90, '90D Best Efforts');
    if (recentFit) return recentFit;
  }
  return runRegression(withCurves, 'All-Time Best Efforts');
}

interface GeneralTabProps {
  cp: number;
  setCP: (cp: number) => void;
  autoUpdateCP: boolean;
  setAutoUpdateCP: (auto: boolean) => void;
  maxHR: number;
  setMaxHR: (hr: number) => void;
  manualCP: number | null;
  setManualCP: (cp: number | null) => void;
  manualWPrime: number | null;
  setManualWPrime: (w: number | null) => void;
  userWeight: number | null;
  setUserWeight: (w: number | null) => void;
  weightUnit: 'kg' | 'lbs';
  setWeightUnit: (u: 'kg' | 'lbs') => void;
  enableVirtualPower: boolean;
  setEnableVirtualPower: (e: boolean) => void;
  cpWPrime: any;
  history?: HistoricalActivity[];
  smoothingWindow: number;
  setSmoothingWindow: (n: number) => void;
  aiSettings: AISettings;
  updateAiSettings: (updates: Partial<AISettings>) => void;
  pmcIncludedSports: PmcIncludedSports;
  setPmcIncludedSports?: React.Dispatch<React.SetStateAction<PmcIncludedSports>>;
  multisportThresholds: MultisportThresholds;
  setMultisportThresholds?: React.Dispatch<React.SetStateAction<MultisportThresholds>>;
}

export const GeneralTab: React.FC<GeneralTabProps> = ({
  cp,
  setCP,
  autoUpdateCP,
  setAutoUpdateCP,
  maxHR,
  setMaxHR,
  manualCP,
  setManualCP,
  manualWPrime,
  setManualWPrime,
  userWeight,
  setUserWeight,
  weightUnit,
  setWeightUnit,
  enableVirtualPower,
  setEnableVirtualPower,
  cpWPrime,
  history = [],
  smoothingWindow,
  setSmoothingWindow,
  aiSettings,
  updateAiSettings,
  pmcIncludedSports,
  setPmcIncludedSports,
  multisportThresholds,
  setMultisportThresholds,
}) => {
  const [appliedLabel, setAppliedLabel] = useState<string | null>(null);
  const appliedTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (appliedTimerRef.current !== null) window.clearTimeout(appliedTimerRef.current);
  }, []);

  const historyDiscovery = useMemo(() => estimateFromHistoryCurves(history), [history]);
  const rideDiscovery = useMemo<DiscoveredCpWPrime | null>(() => {
    if (!cpWPrime || !Number.isFinite(cpWPrime.cp) || cpWPrime.cp <= 50) return null;
    const wp = Number.isFinite(cpWPrime.wPrime) && cpWPrime.wPrime > 0 ? Math.round(cpWPrime.wPrime) : 0;
    return {
      cp: Math.round(cpWPrime.cp),
      wPrime: wp,
      sourceLabel: 'Current Activity',
      effortCount: 0,
      rSquared: null,
    };
  }, [cpWPrime]);

  const applyDiscovered = (estimate: DiscoveredCpWPrime) => {
    setCP(estimate.cp);
    setManualCP(estimate.cp);
    if (estimate.wPrime > 0) {
      setManualWPrime(estimate.wPrime);
    }
    setAppliedLabel(
      estimate.wPrime > 0
        ? `Applied ${estimate.cp} W / ${(estimate.wPrime / 1000).toFixed(1)} KJ`
        : `Applied ${estimate.cp} W`
    );
    if (appliedTimerRef.current !== null) window.clearTimeout(appliedTimerRef.current);
    appliedTimerRef.current = window.setTimeout(() => setAppliedLabel(null), 2800);
  };

  return (
    <motion.div
      key="general"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      className="space-y-8"
    >
      {/* Thresholds */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
        <div className="space-y-2">
          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Critical Power (CP)</label>
          <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors">
            <Zap className="w-4 h-4 text-orange-500" />
            <input 
              type="number" 
              value={cp || ''} 
              placeholder="250"
              onChange={(e) => setCP(parseInt(e.target.value) || 0)}
              className="bg-transparent w-full text-sm font-bold focus:outline-none"
            />
            <span className="text-[10px] text-app-muted uppercase tracking-widest font-bold">W</span>
          </div>
          <div className="flex items-center gap-2 pt-1 ml-1">
            <button 
              onClick={() => setAutoUpdateCP(!autoUpdateCP)}
              className={cn(
                "w-8 h-4 rounded-full transition-all relative",
                autoUpdateCP ? "bg-orange-500" : "bg-app-border"
              )}
            >
              <div className={cn(
                "absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all",
                autoUpdateCP ? "left-4.5" : "left-0.5"
              )} />
            </button>
            <span className="text-[10px] text-app-muted font-bold uppercase tracking-wider">Auto-update CP</span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Max Heart Rate</label>
          <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-red-500/50 transition-colors">
            <Activity className="w-4 h-4 text-red-500" />
            <input 
              type="number" 
              value={maxHR} 
              onChange={(e) => setMaxHR(parseInt(e.target.value) || 0)}
              className="bg-transparent w-full text-sm font-bold focus:outline-none"
            />
            <span className="text-[10px] text-app-muted uppercase tracking-widest font-bold">BPM</span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Manual CP Override</label>
          <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors opacity-80 focus-within:opacity-100">
            <Zap className="w-4 h-4 text-orange-500/50" />
            <input 
              type="number" 
              placeholder={cpWPrime?.cp ? Math.round(cpWPrime.cp || 0).toString() : "Estimated"}
              value={manualCP ?? ''} 
              onChange={(e) => setManualCP(e.target.value ? parseInt(e.target.value) : null)}
              className="bg-transparent w-full text-sm font-bold focus:outline-none"
            />
            <span className="text-[10px] text-app-muted uppercase tracking-widest font-bold">W</span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Manual W' Override</label>
          <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-purple-500/50 transition-colors opacity-80 focus-within:opacity-100">
            <Zap className="w-4 h-4 text-purple-500/50" />
            <input 
              type="number" 
              placeholder={cpWPrime?.wPrime ? Math.round(cpWPrime.wPrime || 0).toString() : "Estimated"}
              value={manualWPrime ?? ''} 
              onChange={(e) => setManualWPrime(e.target.value ? parseInt(e.target.value) : null)}
              className="bg-transparent w-full text-sm font-bold focus:outline-none"
            />
            <span className="text-[10px] text-app-muted uppercase tracking-widest font-bold">J</span>
          </div>
          {(manualWPrime ?? cpWPrime?.wPrime) ? (
            <p className="text-[10px] text-app-muted ml-2 font-medium tabular-nums">
              {((manualWPrime ?? cpWPrime?.wPrime ?? 0) / 1000).toFixed(1)} KJ anaerobic reserve (stored in Joules)
            </p>
          ) : null}
        </div>

        {/* Auto-Discover CP & W' */}
        <div className="sm:col-span-2 bg-app-bg/30 border border-app-border rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-orange-500/10 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-orange-500" />
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-app-text">Auto-Discover CP &amp; W'</h3>
                <p className="text-[10px] text-app-muted mt-0.5">
                  Derived from peak power-duration bests (1–20 MIN) — review and click Apply to update your saved values.
                </p>
              </div>
            </div>
            {appliedLabel && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-[10px] font-bold uppercase tracking-widest">
                <Check className="w-3 h-3" />
                {appliedLabel}
              </span>
            )}
          </div>

          {historyDiscovery || rideDiscovery ? (
            <div className={cn("grid gap-3", historyDiscovery && rideDiscovery ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1")}>
              {[historyDiscovery, rideDiscovery]
                .filter((item): item is DiscoveredCpWPrime => Boolean(item))
                .map((estimate) => {
                  const isCurrent =
                    cp === estimate.cp &&
                    (estimate.wPrime <= 0 || manualWPrime === estimate.wPrime);
                  return (
                    <div
                      key={estimate.sourceLabel}
                      className="flex items-center justify-between gap-3 bg-app-card/60 border border-app-border rounded-2xl px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                            {estimate.sourceLabel}
                          </span>
                          {estimate.rSquared !== null && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-orange-500/80 tabular-nums">
                              R² {estimate.rSquared.toFixed(2)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-3 mt-1 tabular-nums">
                          <span className="text-lg font-bold text-orange-500">
                            {estimate.cp} <span className="text-[10px] uppercase tracking-widest text-app-muted">W</span>
                          </span>
                          {estimate.wPrime > 0 && (
                            <span className="text-lg font-bold text-purple-400">
                              {(estimate.wPrime / 1000).toFixed(1)} <span className="text-[10px] uppercase tracking-widest text-app-muted">KJ</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyDiscovered(estimate)}
                        disabled={isCurrent}
                        className={cn(
                          "px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all shrink-0",
                          isCurrent
                            ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 cursor-default"
                            : "bg-orange-500 hover:bg-orange-400 text-black shadow-lg shadow-orange-500/20 cursor-pointer"
                        )}
                      >
                        {isCurrent ? 'Applied' : 'Apply'}
                      </button>
                    </div>
                  );
                })}
            </div>
          ) : (
            <p className="text-[10px] text-app-muted uppercase tracking-widest font-bold bg-app-card/40 border border-dashed border-app-border rounded-2xl px-4 py-3">
              Upload at least one cycling activity with power data (including hard 1–20 MIN efforts) to discover CP &amp; W'.
            </p>
          )}
        </div>

        <div className="space-y-2 sm:col-span-2">
          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Body Weight</label>
          <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full pl-5 pr-1.5 py-1.5 focus-within:border-blue-500/50 transition-colors">
            <User className="w-4 h-4 text-blue-500" />
            <input 
              type="number"
              step="0.1"
              placeholder="Weight"
              value={userWeight ?? ''} 
              onChange={(e) => setUserWeight(e.target.value ? parseFloat(e.target.value) : null)}
              className="bg-transparent w-full text-sm font-bold focus:outline-none"
            />
            <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border shrink-0">
              {(['kg', 'lbs'] as const).map((u) => (
                <button
                  key={u}
                  onClick={() => setWeightUnit(u)}
                  className={cn(
                    "px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest rounded-full transition-all",
                    weightUnit === u 
                      ? "bg-orange-500 text-black shadow-md shadow-orange-500/20" 
                      : "text-app-muted hover:text-app-text"
                  )}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2 sm:col-span-2">
          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Virtual Power Physics</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-app-bg/30 border border-app-border rounded-3xl p-5">
            <div className="flex flex-col justify-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-app-text">Enable Engine</span>
              <span className="text-[9px] text-app-muted font-medium mt-1 uppercase tracking-tight">Estimates watts via environmental physics when missing</span>
            </div>
            <div className="flex items-center justify-end">
              <button 
                onClick={() => setEnableVirtualPower(!enableVirtualPower)}
                className={cn(
                  "w-10 h-5 rounded-full transition-all relative shrink-0",
                  enableVirtualPower ? "bg-orange-500" : "bg-app-border"
                )}
              >
                <div className={cn(
                  "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all",
                  enableVirtualPower ? "left-5.5" : "left-0.5"
                )} />
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2 sm:col-span-2">
          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Metric Smoothing (Sec)</label>
          <div className="flex items-center gap-3 bg-app-bg/30 border border-app-border rounded-full px-6 py-4">
            <Eye className="w-4 h-4 text-indigo-500" />
            <input 
              type="range"
              min="1"
              max="30"
              value={smoothingWindow}
              onChange={(e) => setSmoothingWindow(parseInt(e.target.value))}
              className="flex-1 accent-orange-500 h-1.5 bg-app-border rounded-full appearance-none cursor-pointer"
            />
            <span className="w-8 text-[10px] font-bold text-app-text text-right">{smoothingWindow}s</span>
          </div>
        </div>

        {/* Multisport Thresholds */}
        {setMultisportThresholds && (
          <div className="space-y-3 sm:col-span-2 pt-2 border-t border-app-border">
            <div>
              <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Multisport Physiological Thresholds</label>
              <p className="text-[10px] text-app-muted ml-1 mt-0.5">Used for Banister HRR stress (HRSS), PaceLoad, and run/swim pace zones.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Resting HR</label>
                <div className="flex items-center gap-2 bg-app-bg/50 border border-app-border rounded-full px-4 py-2.5 focus-within:border-red-500/50 transition-colors">
                  <input
                    type="number"
                    min={30}
                    max={110}
                    value={multisportThresholds.restingHR || ''}
                    onChange={(e) => setMultisportThresholds(prev => ({ ...prev, restingHR: parseInt(e.target.value) || 55 }))}
                    className="bg-transparent w-full text-sm font-bold tabular-nums focus:outline-none"
                  />
                  <span className="text-[10px] text-app-muted uppercase tracking-widest font-bold">BPM</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Threshold Run Pace</label>
                <div className="flex items-center gap-1.5 bg-app-bg/50 border border-app-border rounded-full px-4 py-2.5 focus-within:border-cyan-500/50 transition-colors">
                  <input
                    type="number"
                    min={2}
                    max={15}
                    value={Math.floor((multisportThresholds.thresholdRunPaceSecPerKm || 270) / 60)}
                    onChange={(e) => {
                      const mins = Math.max(2, Math.min(15, parseInt(e.target.value) || 0));
                      const secs = (multisportThresholds.thresholdRunPaceSecPerKm || 270) % 60;
                      setMultisportThresholds(prev => ({ ...prev, thresholdRunPaceSecPerKm: mins * 60 + secs }));
                    }}
                    className="bg-transparent w-10 text-sm font-bold text-center tabular-nums focus:outline-none"
                  />
                  <span className="text-app-muted font-bold">:</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={String((multisportThresholds.thresholdRunPaceSecPerKm || 270) % 60).padStart(2, '0')}
                    onChange={(e) => {
                      const mins = Math.floor((multisportThresholds.thresholdRunPaceSecPerKm || 270) / 60);
                      const secs = Math.max(0, Math.min(59, parseInt(e.target.value) || 0));
                      setMultisportThresholds(prev => ({ ...prev, thresholdRunPaceSecPerKm: mins * 60 + secs }));
                    }}
                    className="bg-transparent w-10 text-sm font-bold text-center tabular-nums focus:outline-none"
                  />
                  <span className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-auto">MIN/KM</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Critical Swim Speed</label>
                <div className="flex items-center gap-1.5 bg-app-bg/50 border border-app-border rounded-full px-4 py-2.5 focus-within:border-sky-400/50 transition-colors">
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={Math.floor((multisportThresholds.criticalSwimSpeedSecPer100m || 110) / 60)}
                    onChange={(e) => {
                      const mins = Math.max(0, Math.min(10, parseInt(e.target.value) || 0));
                      const secs = (multisportThresholds.criticalSwimSpeedSecPer100m || 110) % 60;
                      setMultisportThresholds(prev => ({ ...prev, criticalSwimSpeedSecPer100m: mins * 60 + secs }));
                    }}
                    className="bg-transparent w-10 text-sm font-bold text-center tabular-nums focus:outline-none"
                  />
                  <span className="text-app-muted font-bold">:</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={String((multisportThresholds.criticalSwimSpeedSecPer100m || 110) % 60).padStart(2, '0')}
                    onChange={(e) => {
                      const mins = Math.floor((multisportThresholds.criticalSwimSpeedSecPer100m || 110) / 60);
                      const secs = Math.max(0, Math.min(59, parseInt(e.target.value) || 0));
                      setMultisportThresholds(prev => ({ ...prev, criticalSwimSpeedSecPer100m: mins * 60 + secs }));
                    }}
                    className="bg-transparent w-10 text-sm font-bold text-center tabular-nums focus:outline-none"
                  />
                  <span className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-auto">MIN/100M</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Per-Sport PMC Inclusion */}
        {setPmcIncludedSports && (
          <div className="space-y-3 sm:col-span-2 pt-2 border-t border-app-border">
            <div>
              <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Include in Combined PMC (LTS / STS / SB)</label>
              <p className="text-[10px] text-app-muted ml-1 mt-0.5">
                Choose which sports contribute training stress to combined Fitness, Fatigue &amp; Form. Excluded sports remain visible in History and per-sport filters.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ALL_SPORTS_ORDER.map((sport: SportCategory) => {
                const meta = SPORT_CONFIG[sport];
                const isIncluded = pmcIncludedSports[sport] !== false;
                return (
                  <div
                    key={sport}
                    onClick={() =>
                      setPmcIncludedSports((prev) => ({
                        ...prev,
                        [sport]: !(prev[sport] !== false),
                      }))
                    }
                    className={cn(
                      "flex items-center justify-between px-4 py-3 rounded-2xl border cursor-pointer transition-all",
                      isIncluded
                        ? "bg-app-bg/50 border-app-border hover:border-orange-500/40"
                        : "bg-app-bg/20 border-app-border/50 opacity-65 hover:opacity-90"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="text-xs font-bold text-app-text">{meta.label}</span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Toggle ${meta.label} in PMC`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPmcIncludedSports((prev) => ({
                          ...prev,
                          [sport]: !(prev[sport] !== false),
                        }));
                      }}
                      className={cn(
                        "w-9 h-5 rounded-full transition-all relative shrink-0",
                        isIncluded ? "bg-orange-500" : "bg-app-border"
                      )}
                    >
                      <div
                        className={cn(
                          "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all",
                          isIncluded ? "left-4.5" : "left-0.5"
                        )}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Map Weather Overlay */}
        <div className="space-y-3 sm:col-span-2 pt-2 border-t border-app-border">
          <div>
            <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Map Weather Overlay</label>
            <p className="text-[10px] text-app-muted ml-1 mt-0.5">
              Optional OpenWeatherMap key for route weather conditions on the activity map.
            </p>
          </div>
          <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors">
            <Globe className="w-4 h-4 text-orange-500" />
            <input 
              type="password" 
              placeholder="VITE_OPENWEATHERMAP_API_KEY fallback..."
              value={aiSettings.openWeatherMapApiKey || ''} 
              onChange={(e) => updateAiSettings({ openWeatherMapApiKey: e.target.value })}
              className="bg-transparent w-full text-sm font-bold focus:outline-none"
            />
          </div>
        </div>

        {/* Custom Velo Readiness (VRS) */}
        <div className="space-y-4 sm:col-span-2 pt-2 border-t border-app-border">
          <div className="bg-app-bg/30 border border-app-border rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-orange-500/10 flex items-center justify-center shrink-0">
                  <FlaskConical className="w-4 h-4 text-orange-500" />
                </div>
                <div>
                  <h3 className="text-sm font-bold tracking-tight text-app-text">Velo Readiness (VRS)</h3>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-orange-500/80">Experimental Pillar-Suppression Scoring</p>
                </div>
              </div>
              <button 
                type="button"
                aria-label="Toggle Velo Readiness (VRS)"
                onClick={() => updateAiSettings({ useExperimentalReadiness: !aiSettings.useExperimentalReadiness })}
                className={cn(
                  "w-10 h-5 rounded-full transition-all relative shrink-0",
                  aiSettings.useExperimentalReadiness ? "bg-orange-500" : "bg-app-border"
                )}
              >
                <div className={cn(
                  "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all",
                  aiSettings.useExperimentalReadiness ? "left-5.5" : "left-0.5"
                )} />
              </button>
            </div>

            <p className="text-[10px] text-app-muted leading-relaxed">
              Uses Pillar Suppression logic: (Base * 0.30) + (Base * 0.70 * SuppressionRatio). Weights: Sleep 35%, Recovery 25%, HRV 20%, Load 20%.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
