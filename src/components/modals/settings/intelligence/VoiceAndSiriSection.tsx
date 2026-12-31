import React, { useEffect } from 'react';
import { Volume2, Square, Play, Sparkles } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { useVoiceCoach } from '../../../../hooks/useVoiceCoach';
import { AISettings } from '../../../../types';

interface VoiceAndSiriSectionProps {
  showSettings: boolean;
  isMacOS: boolean;
  aiSettings: AISettings;
  updateAiSettings: (updates: Partial<AISettings>) => void;
}

export const VoiceAndSiriSection: React.FC<VoiceAndSiriSectionProps> = ({
  showSettings,
  isMacOS,
  aiSettings,
  updateAiSettings,
}) => {
  const {
    availableVoices,
    isSpeaking: isTestingVoice,
    speakingMessageId: testingVoiceId,
    speak: speakTestVoice,
    stopSpeaking: stopTestVoice,
  } = useVoiceCoach({
    preferredVoiceURI: aiSettings.preferredVoiceURI || '',
    voiceRate: aiSettings.voiceRate ?? 1.0,
  });

  useEffect(() => {
    if (!showSettings) {
      stopTestVoice();
    }
  }, [showSettings, stopTestVoice]);

  useEffect(() => {
    return () => {
      stopTestVoice();
    };
  }, [stopTestVoice]);

  return (
    <>
      {/* Voice & Verbal Interaction Section */}
      <div className="space-y-4 pt-4 border-t border-app-border/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-orange-500" />
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-app-text">Voice & Verbal Interaction</h3>
          </div>
          <span className="text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 border border-orange-500/20">
            Speech-to-Text • Text-to-Speech
          </span>
        </div>

        <div className="p-5 rounded-3xl bg-app-bg/30 border border-app-border space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-app-text">Auto-Speak Verbal Insights</p>
              <p className="text-[11px] text-app-muted leading-relaxed">
                Automatically read coach clinical responses aloud using synthesized voice when received.
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateAiSettings({ autoSpeakResponses: !aiSettings.autoSpeakResponses })}
              className={cn(
                "w-12 h-6 rounded-full transition-colors relative border border-app-border shrink-0 ml-4",
                aiSettings.autoSpeakResponses ? "bg-orange-500 border-orange-500" : "bg-app-bg/50"
              )}
              title={aiSettings.autoSpeakResponses ? "Disable Auto-Speak" : "Enable Auto-Speak"}
            >
              <div className={cn(
                "w-4 h-4 rounded-full bg-white transition-transform absolute top-0.5",
                aiSettings.autoSpeakResponses ? "right-1" : "left-1"
              )} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-app-border/40 items-end">
            <div className="md:col-span-2 space-y-2">
              <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">
                Coach Voice
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={aiSettings.preferredVoiceURI || ''}
                  onChange={(e) => {
                    stopTestVoice();
                    updateAiSettings({ preferredVoiceURI: e.target.value });
                  }}
                  className="flex-1 bg-app-bg/60 border border-app-border rounded-full px-4 py-2.5 text-xs font-semibold text-app-text focus:outline-none focus:border-orange-500/60 truncate"
                >
                  <option value="">
                    Auto (Best Available{availableVoices[0] ? ` · ${availableVoices[0].name}` : ''})
                  </option>
                  {availableVoices.map((v) => (
                    <option key={v.uri} value={v.uri}>
                      {v.name} ({v.qualityLabel} · {v.lang})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (isTestingVoice && testingVoiceId === 'settings-voice-test') {
                      stopTestVoice();
                    } else {
                      speakTestVoice(
                        'Resting heart rate is 48 beats per minute, Fitness is 72, and X-Power reached 265 Watts.',
                        'settings-voice-test',
                        {
                          voiceURI: aiSettings.preferredVoiceURI || '',
                          rate: aiSettings.voiceRate ?? 1.0,
                        }
                      );
                    }
                  }}
                  className={cn(
                    "px-4 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all flex items-center gap-1.5 shrink-0 cursor-pointer border",
                    isTestingVoice && testingVoiceId === 'settings-voice-test'
                      ? "bg-orange-500 text-black border-orange-500 shadow-lg shadow-orange-500/20"
                      : "bg-app-bg/60 border-app-border text-app-text hover:border-orange-500/40 hover:text-orange-500"
                  )}
                  title={isTestingVoice ? "Stop voice preview" : "Preview selected coach voice"}
                >
                  {isTestingVoice && testingVoiceId === 'settings-voice-test' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>Test</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">
                Speech Speed
              </label>
              <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border">
                {[
                  { value: 0.9, label: '0.9x' },
                  { value: 1.0, label: '1.0x' },
                  { value: 1.1, label: '1.1x' },
                ].map((opt) => {
                  const currentRate = aiSettings.voiceRate ?? 1.0;
                  const isActive = Math.abs(currentRate - opt.value) < 0.03;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => updateAiSettings({ voiceRate: opt.value })}
                      className={cn(
                        "flex-1 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer tabular-nums",
                        isActive
                          ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                          : "text-app-muted hover:text-app-text"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-[10px] text-app-muted font-medium">
            {isMacOS
              ? 'Uses clean native macOS speech in VeloAnalytics Desktop (bypassing WebKit resampling) and pinned high-quality voices in Web browsers at natural 1.0x timing.'
              : 'Uses your system or browser’s built-in speech synthesis voices at natural 1.0x timing.'}
          </p>
        </div>
      </div>

      {/* Apple Intelligence & Siri Section (macOS only) */}
      {isMacOS && (
        <div className="space-y-4 pt-4 border-t border-app-border/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-500" />
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-app-text">Apple Intelligence &amp; Siri (macOS)</h3>
            </div>
            <span className="text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 border border-orange-500/20">
              Siri • Type-to-Siri • Spotlight
            </span>
          </div>

          <div className="p-5 rounded-3xl bg-app-bg/30 border border-app-border space-y-4">
            <p className="text-xs text-app-muted leading-relaxed">
              Access your Velo Readiness, Form (SB), and AI Coaching assistant directly through macOS Siri, Type-to-Siri, Spotlight search (<kbd className="px-1.5 py-0.5 rounded bg-app-card border border-app-border text-[10px]">⌘ Space</kbd>), or the Apple Shortcuts app.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('open-siri-modal'));
                }}
                className="flex items-center gap-2 py-2 px-5 rounded-full bg-orange-500 hover:bg-orange-600 text-black text-[10px] font-bold uppercase tracking-widest transition-all shadow-md shadow-orange-500/20"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>View Siri Setup &amp; Shortcuts</span>
              </button>
              <span className="text-[10px] text-app-muted font-medium">
                Works in Safari, Chrome &amp; Tauri Desktop
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
