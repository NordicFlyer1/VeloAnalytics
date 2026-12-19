import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Moon,
  Trash2,
  RefreshCw,
  Check,
  Database,
  Loader2,
  Activity,
  Info,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SleepMetric, HRVMetric } from '../../../types';
import { parseSleepCSV, parseHRVCSV } from '../../../services/wellnessService';

interface MaintenanceTabProps {
  sleepHistory: SleepMetric[];
  setSleepHistory: (data: SleepMetric[] | ((prev: SleepMetric[]) => SleepMetric[])) => void;
  hrvHistory: HRVMetric[];
  setHrvHistory: (data: HRVMetric[] | ((prev: HRVMetric[]) => HRVMetric[])) => void;
  exportSettings: () => void;
  exportFitArchiveZip?: () => Promise<{ count: number; missingCount?: number; backfilledCount?: number }>;
  importSettings: (json: string) => boolean;
}

export const MaintenanceTab: React.FC<MaintenanceTabProps> = ({
  sleepHistory,
  setSleepHistory,
  hrvHistory,
  setHrvHistory,
  exportSettings,
  exportFitArchiveZip,
  importSettings,
}) => {
  const [importStatus, setImportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [zipExportNotice, setZipExportNotice] = useState<string | null>(null);

  const handleExportZip = async () => {
    if (isExportingZip || !exportFitArchiveZip) return;
    setIsExportingZip(true);
    setZipExportNotice(null);
    try {
      const res = await exportFitArchiveZip();
      const parts = [`Exported ${res.count} .FIT files`];
      if (res.backfilledCount && res.backfilledCount > 0) {
        parts.push(`${res.backfilledCount} synced from Garmin`);
      }
      if (res.missingCount && res.missingCount > 0) {
        parts.push(`${res.missingCount} older without raw file`);
      }
      setZipExportNotice(parts.join(' • '));
      setTimeout(() => setZipExportNotice(null), 5000);
    } catch (err: any) {
      setZipExportNotice(err.message || 'No .FIT files found');
      setTimeout(() => setZipExportNotice(null), 5000);
    } finally {
      setIsExportingZip(false);
    }
  };

  return (
    <motion.div
      key="maintenance"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      className="space-y-10"
    >
      {/* 
         Maintenance & Portability Section
         Provides mechanisms for full application state backup and restoration.
      */}
      <div className="space-y-6">
        <div className="flex flex-col gap-2">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-app-muted">Wellness Data (Garmin Exports)</h3>
          <p className="text-[11px] text-app-muted leading-relaxed">
            Import your Sleep and HRV CSV exports from Garmin Connect. These files provide recovery context for your coaching analysis.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Sleep Import Card */}
          <div className="p-6 rounded-3xl bg-app-bg/30 border border-app-border flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-orange-500/10 flex items-center justify-center">
                    <Moon className="w-5 h-5 text-orange-500" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-app-text">Sleep Data</span>
                    <span className="text-[9px] text-app-muted uppercase font-bold tracking-tight mt-0.5">{sleepHistory.length} Records Loaded</span>
                  </div>
                </div>
                {sleepHistory.length > 0 && (
                  <button 
                    onClick={() => setSleepHistory([])}
                    className="p-2 text-app-muted hover:text-red-400 transition-colors"
                    title="Clear Sleep History"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-[10px] text-app-muted leading-relaxed">
                Imports sleep score, duration, resting HR, Pulse Ox (SpO₂), respiration, and sleep stages.
              </p>
            </div>

            <div className="relative pt-2">
              <input 
                type="file" 
                accept=".csv"
                onClick={(e) => { (e.target as HTMLInputElement).value = ''; }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      const content = event.target?.result as string;
                      const data = parseSleepCSV(content);
                      if (data.length > 0) {
                        // Merge with existing avoiding duplicates
                        setSleepHistory(prev => {
                          const merged = [...prev];
                          data.forEach(newItem => {
                            const idx = merged.findIndex(m => m.date === newItem.date);
                            if (idx >= 0) {
                              const existing = merged[idx];
                              merged[idx] = {
                                ...existing,
                                ...newItem,
                                score: newItem.score || existing.score,
                                restingHeartRate: newItem.restingHeartRate || existing.restingHeartRate,
                                readinessScore: newItem.readinessScore || existing.readinessScore,
                                pulseOx: newItem.pulseOx || existing.pulseOx,
                                respiration: newItem.respiration || existing.respiration,
                                hrvStatus: newItem.hrvStatus || existing.hrvStatus,
                                quality: newItem.quality || existing.quality,
                                duration: newItem.duration || existing.duration,
                                sleepNeed: newItem.sleepNeed || existing.sleepNeed,
                                bedtime: newItem.bedtime || existing.bedtime,
                                wakeTime: newItem.wakeTime || existing.wakeTime
                              };
                            } else {
                              merged.push(newItem);
                            }
                          });
                          return merged.sort((a, b) => a.date.localeCompare(b.date));
                        });
                      }
                    };
                    reader.readAsText(file);
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer z-10"
              />
              <button className="w-full bg-app-card border border-app-border hover:border-orange-500/30 text-app-text px-6 py-3 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all shadow-sm">
                Upload Sleep CSV
              </button>
            </div>
          </div>

          {/* HRV Import Card */}
          <div className="p-6 rounded-3xl bg-app-bg/30 border border-app-border flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-500/10 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-purple-500" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-app-text">HRV Status</span>
                    <span className="text-[9px] text-app-muted uppercase font-bold tracking-tight mt-0.5">{hrvHistory.length} Records Loaded</span>
                  </div>
                </div>
                {hrvHistory.length > 0 && (
                  <button 
                    onClick={() => setHrvHistory([])}
                    className="p-2 text-app-muted hover:text-red-400 transition-colors"
                    title="Clear HRV History"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-[10px] text-app-muted leading-relaxed">
                Imports overnight HRV, baseline ranges (min-max bounds), and 7-day rolling averages.
              </p>
            </div>

            <div className="relative pt-2">
              <input 
                type="file" 
                accept=".csv"
                onClick={(e) => { (e.target as HTMLInputElement).value = ''; }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      const content = event.target?.result as string;
                      const data = parseHRVCSV(content);
                      if (data.length > 0) {
                        setHrvHistory(prev => {
                          const merged = [...prev];
                          data.forEach(newItem => {
                            const idx = merged.findIndex(m => m.date === newItem.date);
                            if (idx >= 0) {
                              const existing = merged[idx];
                              merged[idx] = {
                                ...existing,
                                ...newItem,
                                overnightHRV: newItem.overnightHRV || existing.overnightHRV,
                                baselineMin: newItem.baselineMin || existing.baselineMin,
                                baselineMax: newItem.baselineMax || existing.baselineMax,
                                sevenDayAvg: newItem.sevenDayAvg || existing.sevenDayAvg
                              };
                            } else {
                              merged.push(newItem);
                            }
                          });
                          return merged.sort((a, b) => a.date.localeCompare(b.date));
                        });
                      }
                    };
                    reader.readAsText(file);
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer z-10"
              />
              <button className="w-full bg-app-card border border-app-border hover:border-purple-500/30 text-app-text px-6 py-3 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all shadow-sm">
                Upload HRV CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex flex-col gap-2">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-app-muted">Data Portability</h3>
          <p className="text-[11px] text-app-muted leading-relaxed">
            Download your configuration and API secrets as a lightweight JSON file, and batch-export all raw .FIT activity files into a compressed ZIP folder. To migrate to a new device or browser: first import your Config JSON, then drag and drop your .FIT ZIP archive directly into the app.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Config Bundle Card */}
          <div className="p-6 rounded-3xl bg-app-bg/30 border border-app-border flex flex-col justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-orange-500/10 flex items-center justify-center shrink-0">
                <Check className="w-5 h-5 text-orange-500" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-bold uppercase tracking-widest text-app-text">Config Bundle</span>
                <span className="text-[9px] text-app-muted uppercase font-bold tracking-tight mt-0.5">Settings & Secrets (.json)</span>
              </div>
            </div>
            <p className="text-[10px] text-app-muted leading-relaxed">
              Lightweight JSON containing all preferences, secret API keys (AI, Garmin, Maps), thresholds, and bike profiles.
            </p>
            <button 
              onClick={exportSettings}
              className="w-full bg-orange-500/10 hover:bg-orange-500/20 text-orange-500 px-6 py-3 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all border border-orange-500/20 cursor-pointer"
            >
              Download Config
            </button>
          </div>

          {/* FIT Files Archive Card */}
          <div className="p-6 rounded-3xl bg-app-bg/30 border border-app-border flex flex-col justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                <Database className="w-5 h-5 text-emerald-500" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-bold uppercase tracking-widest text-app-text">FIT Files Archive</span>
                <span className="text-[9px] text-app-muted uppercase font-bold tracking-tight mt-0.5">Raw Ride Files (.zip)</span>
              </div>
            </div>
            <p className="text-[10px] text-app-muted leading-relaxed">
              Batch exports all raw .FIT files stored in your browser database into a compressed ZIP archive.
            </p>
            <button 
              onClick={handleExportZip}
              disabled={isExportingZip}
              className="w-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 px-6 py-3 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all border border-emerald-500/20 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isExportingZip ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Zipping .FIT Files...</span>
                </>
              ) : zipExportNotice ? (
                <span>{zipExportNotice}</span>
              ) : (
                <span>Export .FIT Archive (ZIP)</span>
              )}
            </button>
          </div>

          {/* Import Card */}
          <div className="p-6 rounded-3xl bg-app-bg/30 border border-app-border flex flex-col justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center shrink-0">
                <Activity className="w-5 h-5 text-indigo-500" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-bold uppercase tracking-widest text-app-text">Restore State</span>
                <span className="text-[9px] text-app-muted uppercase font-bold tracking-tight mt-0.5">Import Config JSON</span>
              </div>
            </div>
            <p className="text-[10px] text-app-muted leading-relaxed">
              Select your saved config JSON to restore all settings and secrets. Drag & drop your .zip file to repopulate all rides!
            </p>
            <div className="relative">
              <input 
                type="file" 
                accept=".json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      const content = event.target?.result as string;
                      const success = importSettings(content);
                      if (success) setImportStatus('success');
                      else setImportStatus('error');
                    };
                    reader.readAsText(file);
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer z-10"
              />
              <button 
                className={cn(
                  "w-full px-6 py-3 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all border",
                  importStatus === 'success' ? "bg-green-500 text-black border-green-500" :
                  importStatus === 'error' ? "bg-red-500 text-white border-red-500" :
                  "bg-app-card border-app-border text-app-muted hover:text-app-text"
                )}
              >
                {importStatus === 'success' ? 'Settings Imported!' :
                 importStatus === 'error' ? 'Invalid File Format' :
                 'Select Config File'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6 rounded-3xl bg-orange-500/5 border border-orange-500/20">
        <div className="flex gap-4">
          <Info className="w-5 h-5 text-orange-500 shrink-0" />
          <div className="space-y-1">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-orange-500">Security Implementation</h4>
            <p className="text-[11px] text-app-muted leading-relaxed">
              VeloAnalytics follows a "Private-First" architecture. All secrets are stored directly in your browser's <code className="bg-app-bg/50 px-1 rounded">localStorage</code> or served via your private build environment. We never proxy your data through third-party servers. Your keys remain yours.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
