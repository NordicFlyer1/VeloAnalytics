import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, TrendingUp, Activity, BookOpen, BatteryCharging, HelpCircle, RefreshCw, Gauge, Dumbbell } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import methodologyContent from '../../content/inAppMethodology.md?raw';
import licenseContent from '../../../LICENSE?raw';
import { FAQSection } from './FAQSection';
import { ScrollableCapsules } from '../ui/ScrollableCapsules';
import { ScrollableBody } from '../ui/ScrollableBody';
import { DialogFocusButton, useDialogFullscreen } from '../ui/PanelFrame';
import { cn } from '../../lib/utils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface AboutModalProps {
  showAboutModal: boolean;
  setShowAboutModal: (show: boolean) => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  showAboutModal,
  setShowAboutModal
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'methodology' | 'faq' | 'license'>('overview');
  const { isFullscreen, toggleFullscreen } = useDialogFullscreen('help', showAboutModal);

  return (
    <AnimatePresence>
      {showAboutModal && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className={cn(
            "fixed inset-0 z-[100] flex items-center justify-center",
            isFullscreen ? "p-0" : "px-4 sm:px-6"
          )}
        >
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
            onClick={() => setShowAboutModal(false)}
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className={cn(
              "relative overflow-hidden flex flex-col",
              isFullscreen
                ? "fixed inset-0 m-0! w-screen h-screen max-w-none max-h-none rounded-none border-0 bg-app-bg z-[105]"
                : "bg-app-card border border-app-border rounded-3xl w-full max-w-5xl max-h-[92vh] sm:max-h-[88vh] shadow-2xl"
            )}
          >
            <div className="p-5 sm:p-7 border-b border-app-border bg-app-card/50 backdrop-blur-md">
              <div className={cn("flex flex-col gap-4 sm:gap-5", isFullscreen && "max-w-5xl mx-auto w-full")}>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2 sm:gap-3">
                  <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-orange-500" />
                  <span>Help</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 font-medium">v2.6.0</span>
                </h2>
                <div className="flex items-center gap-2">
                  <DialogFocusButton
                    isFullscreen={isFullscreen}
                    onToggle={toggleFullscreen}
                    label="Help"
                    className="hidden sm:flex"
                  />
                  <button 
                    onClick={() => setShowAboutModal(false)}
                    className="text-app-muted hover:text-app-text transition-colors text-[10px] font-bold uppercase tracking-widest px-2 py-1"
                  >
                    Close
                  </button>
                </div>
              </div>

              {/* Capsule Tab Switcher */}
              <ScrollableCapsules className="self-start">
                <button
                  onClick={() => setActiveTab('overview')}
                  className={cn(
                    "px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                    activeTab === 'overview' 
                      ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                      : "text-app-muted hover:text-app-text"
                  )}
                >
                  Overview
                </button>
                <button
                  onClick={() => setActiveTab('methodology')}
                  className={cn(
                    "px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                    activeTab === 'methodology' 
                      ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                      : "text-app-muted hover:text-app-text"
                  )}
                >
                  Method
                </button>
                <button
                  onClick={() => setActiveTab('faq')}
                  className={cn(
                    "px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                    activeTab === 'faq' 
                      ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                      : "text-app-muted hover:text-app-text"
                  )}
                >
                  FAQ
                </button>
                <button
                  onClick={() => setActiveTab('license')}
                  className={cn(
                    "px-3 sm:px-4 py-1 sm:py-1.5 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                    activeTab === 'license' 
                      ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                      : "text-app-muted hover:text-app-text"
                  )}
                >
                  Legal
                </button>
              </ScrollableCapsules>
              </div>
            </div>

            <ScrollableBody scrollKey={activeTab} className={cn("p-5 sm:p-8", isFullscreen && "sm:p-10")}>
              <div className={cn(isFullscreen && "max-w-5xl mx-auto w-full")}>
              <AnimatePresence mode="wait">
                {activeTab === 'overview' ? (
                  <motion.div
                    key="overview"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-8 sm:space-y-12"
                  >
                    <section className="space-y-3 sm:space-y-4">
                      <h3 className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-orange-500">Mission</h3>
                      <p className="text-xs sm:text-sm text-app-text/80 leading-relaxed">
                        VeloAnalytics is built on the principle of <span className="text-app-text font-semibold">algorithmic transparency</span> across cycling, XC skiing, running, swimming, and strength training. 
                        We believe athletes should own their data and understand the open-science math that defines their fitness.
                      </p>
                    </section>

                    <section className="space-y-4 sm:space-y-6">
                      <h3 className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-orange-500 text-center sm:text-left">Key Performance Indicators</h3>
                      <div className={cn("grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6", isFullscreen && "lg:grid-cols-3")}>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-1.5 flex items-center gap-2">
                            <Zap className="w-3 h-3" style={{ color: METRIC_COLORS.power.hex }} />
                            Critical Power (CP)
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed">
                            The highest power output maintainable without fatigue. Estimated using the Monod &amp; Scherrer model with one-click Auto-Discover (90D / All-Time &amp; R²) in Settings.
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-1.5 flex items-center gap-2">
                            <TrendingUp className="w-3 h-3" style={{ color: METRIC_COLORS.trainingStress.hex }} />
                            xPower & BikeScore
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed">
                            Reflects physiological strain and total training dose using weighted averages and intensity weighting.
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-1.5 flex items-center gap-2">
                            <Activity className="w-3 h-3" style={{ color: METRIC_COLORS.fitnessLts.hex }} />
                            Fitness / Fatigue
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed">
                            LTS (Chronic) and STS (Acute) loads derived from daily BikeScore to monitor your training form.
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-1.5 flex items-center gap-2">
                            <RefreshCw className="w-3 h-3" style={{ color: METRIC_COLORS.veloReadiness.hex }} />
                            Velo Readiness
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed">
                            Morning Briefing &amp; opt-in Velo Readiness (VRS) combining Sleep, HRV, Recovery, Form (SB), ACWR guardrails, and 7-day zone polarization offline.
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-1.5 flex items-center gap-2">
                            <Activity className="w-3 h-3" style={{ color: METRIC_COLORS.leftPedal.hex }} />
                            Cycling Dynamics
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed">
                            Dual-sided pedal power phase, PCO, Torque-Cadence Quadrant analysis, and sustained climb VAM (M/H) detection.
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-1.5 flex items-center gap-2">
                            <BatteryCharging className="w-3 h-3" style={{ color: METRIC_COLORS.wPrimeBalance.hex }} />
                            W' (W Prime) & W' Bal
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed">
                            Anaerobic work capacity (in KJ) expendable above Critical Power. Dynamic balance tracks depletion and recovery during high-intensity intervals.
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-1.5 flex items-center gap-2">
                            <Gauge className="w-3 h-3" style={{ color: METRIC_COLORS.formSb.hex }} />
                            Open-Science Load
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed">
                            Unified 100 pts/hr scaling (BikeScore™, PaceLoad, HRSS, sRPE), longitudinal EF &amp; Pw:HR trends, and multisport weekly/monthly Time-in-Zone distributions.
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-1.5 flex items-center gap-2">
                            <Dumbbell className="w-3 h-3" style={{ color: METRIC_COLORS.strengthTonnage.hex }} />
                            Multisport &amp; Strength
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed">
                            XC Skiing (Pa:HR), Running, Swimming, Garmin-aligned Strength &amp; Sets tonnage, Quick-Log, and Sport CV coaching context.
                          </p>
                        </div>
                      </div>
                    </section>
                    
                    <section className="space-y-4 sm:space-y-6">
                      <h3 className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-orange-500 text-center sm:text-left">Portability & Integrations</h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-2 flex items-center gap-2">
                            ⚡ Garmin Connect Sync
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed mb-3">
                            Direct 1-click sync for multisport .FIT activities, strength sets, sleep stages, and overnight HRV via Personal API.
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-widest text-orange-500">
                            See docs/GARMIN_CONNECT_SETUP.md
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-2 flex items-center gap-2">
                            🚀 Vercel Deployment
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed mb-3">
                            Take VeloAnalytics private. Host your own dashboard for free on the web.
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-widest text-orange-500">
                            See docs/DEPLOY_VERCEL.md
                          </p>
                        </div>
                        <div className="bg-app-bg/50 p-4 sm:p-5 rounded-2xl border border-app-border/50">
                          <h4 className="text-xs font-bold mb-2 flex items-center gap-2">
                            💻 Native Desktop App
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-app-muted leading-relaxed mb-3">
                            Native Tauri v2 builds for macOS (.dmg), Windows (.msi / .exe), and Linux x64 &amp; ARM64 (.AppImage / .deb).
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-widest text-orange-500">
                            See docs/DESKTOP_INSTALL.md
                          </p>
                        </div>
                      </div>
                    </section>

                    <section className="space-y-3 sm:space-y-4">
                      <h3 className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-orange-500">Getting Help</h3>
                      <div className="bg-orange-500/5 border border-orange-500/20 rounded-2xl p-4 sm:p-6 flex gap-3 sm:gap-4">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 bg-orange-500 rounded-full flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/20">
                          <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-black" />
                        </div>
                        <div className="space-y-1 sm:space-y-2">
                          <h4 className="text-xs sm:text-sm font-bold text-app-text">Contextual Help &amp; Searchable Docs</h4>
                          <p className="text-[10px] sm:text-xs text-app-muted leading-relaxed">
                            Use the centered icon toolbar (hover any icon for tooltips, or pin/auto-hide it on desktop), dock <span className="text-app-text font-semibold">History</span> or <span className="text-app-text font-semibold">Velo Coach</span> beside your charts, and click <span className="text-app-text font-semibold">Focus</span> on any panel, map, or dialog to expand full screen. Look for <span className="text-orange-500 font-bold italic">i</span> icons for quick explainers, or search <span className="text-app-text font-semibold">FAQ</span> above.
                          </p>
                        </div>
                      </div>
                    </section>

                    <div className="pt-6 sm:pt-8 border-t border-app-border/50 text-center">
                      <p className="text-[9px] sm:text-[10px] text-app-muted italic">
                        Explore the tabs above for full documentation.
                      </p>
                    </div>
                  </motion.div>
                ) : activeTab === 'methodology' ? (
                  <motion.div
                    key="methodology"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className={cn("markdown-body", isFullscreen && "text-sm sm:text-base leading-relaxed")}>
                      <ReactMarkdown>{methodologyContent}</ReactMarkdown>
                    </div>
                  </motion.div>
                ) : activeTab === 'faq' ? (
                  <motion.div
                    key="faq"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className={cn(isFullscreen && "[&_p]:sm:text-sm [&_p]:leading-relaxed")}
                  >
                    <FAQSection />
                  </motion.div>
                ) : (
                  <motion.div
                    key="license"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className={cn("markdown-body", isFullscreen && "text-sm sm:text-base leading-relaxed")}>
                      <ReactMarkdown>{licenseContent}</ReactMarkdown>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              </div>
            </ScrollableBody>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
