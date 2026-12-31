import React from 'react';
import { motion } from 'motion/react';
import { Command, Laptop } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { AISettings } from '../../../types';
import { RuntimePlatform } from '../../../lib/platform';

type PlatformsTargetTab =
  | 'general'
  | 'zones'
  | 'equipment'
  | 'intelligence'
  | 'garmin'
  | 'maintenance'
  | 'platforms';

interface PlatformsTabProps {
  platform: RuntimePlatform;
  setShowSettings: (show: boolean) => void;
  onOpenSiriModal?: () => void;
  setShowMacProviders: (show: boolean) => void;
  updateAiSettings: (updates: Partial<AISettings>) => void;
  setActiveTab: (tab: PlatformsTargetTab) => void;
}

export const PlatformsTab: React.FC<PlatformsTabProps> = ({
  platform,
  setShowSettings,
  onOpenSiriModal,
  setShowMacProviders,
  updateAiSettings,
  setActiveTab,
}) => {
  const { isMacOS, isTauri, os } = platform;

  const detectedLabel = isMacOS
    ? isTauri
      ? 'Detected: macOS Desktop'
      : 'Detected: macOS Web'
    : os === 'linux'
    ? isTauri
      ? 'Detected: Linux Desktop'
      : 'Detected: Linux Web'
    : os === 'windows'
    ? isTauri
      ? 'Detected: Windows Desktop'
      : 'Detected: Windows Web'
    : 'Detected: Web';

  return (
    <motion.div
      key="platforms"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      className="space-y-8"
    >
      <div className="flex flex-col gap-2 px-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-app-muted">Platform &amp; Ecosystem Integrations</h3>
          <span
            className={cn(
              'text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border',
              isMacOS
                ? 'bg-orange-500/10 text-orange-500 border-orange-500/20'
                : 'bg-app-bg/60 text-app-muted border-app-border'
            )}
          >
            {detectedLabel}
          </span>
        </div>
        <p className="text-[11px] text-app-muted leading-relaxed">
          OS-specific bridges live here so the core VeloAnalytics interface stays clean and identical across macOS, Windows, Linux, and Web.
        </p>
      </div>

      {/* Apple / macOS Ecosystem — strictly rendered only on macOS */}
      {isMacOS && (
        <div className="space-y-6 bg-app-bg/30 border border-app-border rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-orange-500/10 flex items-center justify-center shrink-0">
                <Command className="w-5 h-5 text-orange-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold tracking-tight text-app-text">Apple &amp; macOS Ecosystem</h3>
                <p className="text-[10px] font-bold uppercase tracking-widest text-orange-500/80">
                  {isTauri
                    ? 'Siri • Spotlight • Apple FM • oMLX • Native TTS'
                    : 'Siri • Shortcuts • Apple FM • oMLX'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {/* Siri, Spotlight & Shortcuts */}
            <div className="bg-app-card/50 border border-app-border/50 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-bold text-app-text">Apple Siri, Spotlight &amp; Shortcuts</span>
                <p className="text-[10px] text-app-muted leading-relaxed max-w-md">
                  Export live recovery JSON snapshots for macOS Shortcuts.app
                  {isTauri
                    ? <> or configure native Xcode AppIntents in <code className="font-mono text-app-text">/native-macos</code>.</>
                    : <>. Full native Spotlight &amp; AppIntents relay (<code className="font-mono text-app-text">/native-macos</code>) is supported with the macOS Desktop app.</>}
                </p>
              </div>
              {onOpenSiriModal && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSettings(false);
                    onOpenSiriModal();
                  }}
                  className="px-5 py-2.5 rounded-full bg-orange-500 text-black text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-orange-500/20 hover:bg-orange-400 transition-all shrink-0 cursor-pointer"
                >
                  Open Siri &amp; Shortcuts Setup
                </button>
              )}
            </div>

            {/* Apple FM & oMLX */}
            <div className="bg-app-card/50 border border-app-border/50 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-bold text-app-text">Apple Foundation Models (Apple FM) &amp; oMLX</span>
                <p className="text-[10px] text-app-muted leading-relaxed max-w-md">
                  Connect Velo Coach to <code className="font-mono text-app-text">fm serve</code> (port <code className="font-mono text-app-text">1976</code>, <code className="font-mono text-app-text">system</code> / <code className="font-mono text-app-text">pcc</code>) or Apple Silicon MLX (<code className="font-mono text-app-text">8000</code>).
                  {!isTauri && ' Browser sessions require CORS enabled (or a local proxy) for loopback HTTPS access.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowMacProviders(true);
                    updateAiSettings({ provider: 'apple-fm' });
                    setActiveTab('intelligence');
                  }}
                  className="px-4 py-2.5 rounded-full bg-app-bg/50 border border-app-border text-[10px] font-bold uppercase tracking-widest text-app-text hover:border-orange-500/40 hover:text-orange-500 transition-all cursor-pointer"
                >
                  Use Apple FM
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMacProviders(true);
                    updateAiSettings({ provider: 'omlx' });
                    setActiveTab('intelligence');
                  }}
                  className="px-4 py-2.5 rounded-full bg-app-bg/50 border border-app-border text-[10px] font-bold uppercase tracking-widest text-app-text hover:border-orange-500/40 hover:text-orange-500 transition-all cursor-pointer"
                >
                  Use oMLX
                </button>
              </div>
            </div>

            {/* Native macOS TTS — macOS Desktop (Tauri) only */}
            {isTauri && (
              <div className="bg-app-card/50 border border-app-border/50 rounded-2xl p-5 space-y-1">
                <span className="text-xs font-bold text-app-text">Native macOS Speech Synthesis</span>
                <p className="text-[10px] text-app-muted leading-relaxed">
                  VeloAnalytics Desktop prioritizes native macOS voices automatically for clean timing and clarity, bypassing WebKit resampling.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cross-Platform Runtime Info */}
      <div className="bg-app-bg/30 border border-app-border rounded-3xl p-6 sm:p-8 flex items-start gap-4">
        <div className="w-10 h-10 rounded-2xl bg-app-card border border-app-border flex items-center justify-center shrink-0">
          <Laptop className="w-5 h-5 text-app-muted" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold tracking-tight text-app-text">Cross-Platform Desktop &amp; Web</h4>
          <p className="text-[11px] text-app-muted leading-relaxed">
            All core telemetry (.FIT parsing, W&apos;bal, PMC, Garmin Connect sync, Zone analysis, Ollama, LM Studio, and cloud AI providers) runs identically on macOS, Windows, Linux, and Web browsers without platform lock-in.
          </p>
        </div>
      </div>
    </motion.div>
  );
};
