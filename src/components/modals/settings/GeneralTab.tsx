import React from 'react';
import { motion } from 'motion/react';
import { Zap, Activity, User, Eye, Globe, FlaskConical } from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  AISettings,
  PmcIncludedSports,
  MultisportThresholds,
  SportCategory,
} from '../../../types';
import { ALL_SPORTS_ORDER, SPORT_CONFIG } from '../../../services/sportUtils';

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
  smoothingWindow,
  setSmoothingWindow,
  aiSettings,
  updateAiSettings,
  pmcIncludedSports,
  setPmcIncludedSports,
  multisportThresholds,
  setMultisportThresholds,
}) => {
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
            <span className="text-[10px] text-app-muted uppercase tracking-widest font-bold">KJ</span>
          </div>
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
