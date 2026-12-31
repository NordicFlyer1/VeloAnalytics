import React from 'react';
import { motion } from 'motion/react';
import { Globe } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { AISettings } from '../../../types';
import { ProviderConfigSection } from './intelligence/ProviderConfigSection';
import { MultisportContextSection } from './intelligence/MultisportContextSection';
import { PromptPresetsSection } from './intelligence/PromptPresetsSection';
import { VoiceAndSiriSection } from './intelligence/VoiceAndSiriSection';

interface IntelligenceTabProps {
  showSettings: boolean;
  isMacOS: boolean;
  showMacProviders: boolean;
  setShowMacProviders: (show: boolean) => void;
  aiSettings: AISettings;
  updateAiSettings: (updates: Partial<AISettings>) => void;
}

export const IntelligenceTab: React.FC<IntelligenceTabProps> = ({
  showSettings,
  isMacOS,
  showMacProviders,
  setShowMacProviders,
  aiSettings,
  updateAiSettings,
}) => {
  return (
    <motion.div
      key="intelligence"
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      className="space-y-8"
    >
      <div className="flex flex-col gap-6">
        <ProviderConfigSection
          isMacOS={isMacOS}
          showMacProviders={showMacProviders}
          setShowMacProviders={setShowMacProviders}
          aiSettings={aiSettings}
          updateAiSettings={updateAiSettings}
        />

        <MultisportContextSection
          aiSettings={aiSettings}
          updateAiSettings={updateAiSettings}
        />

        <PromptPresetsSection
          aiSettings={aiSettings}
          updateAiSettings={updateAiSettings}
        />

        {/* Wellness Context Window */}
        <div className="space-y-4">
          <div className="flex flex-col gap-1 ml-1">
            <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold">Wellness Context Window</label>
            <p className="text-[9px] text-app-muted font-medium uppercase tracking-tight">Number of days of Sleep and HRV data sent to the Coach</p>
          </div>
          <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border w-fit">
            {[7, 14, 21, 28].map((days) => (
              <button
                key={days}
                onClick={() => updateAiSettings({ wellnessContextDays: days })}
                className={cn(
                  "px-6 py-2 text-[10px] font-bold uppercase tracking-widest rounded-full transition-all",
                  (aiSettings.wellnessContextDays || 7) === days 
                    ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                    : "text-app-muted hover:text-app-text"
                )}
              >
                {days} Days
              </button>
            ))}
          </div>
        </div>

        {/* External API Keys 
            Implementation Note: These keys follow a priority waterfall.
            1. Settings Panel (Local Storage)
            2. Build-time ENV variables (VITE_*)
        */}
        <div className="space-y-6 pt-4 border-t border-app-border/30">
          <div className="flex items-center gap-2 mb-2">
            <Globe className="w-4 h-4 text-orange-500" />
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-app-text">External Infrastructure</h3>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Google Maps API Key</label>
            <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors">
              <Globe className="w-4 h-4 text-orange-500" />
              <input 
                type="password" 
                placeholder="VITE_GOOGLE_MAPS_API_KEY fallback..."
                value={aiSettings.googleMapsApiKey || ''} 
                onChange={(e) => updateAiSettings({ googleMapsApiKey: e.target.value })}
                className="bg-transparent w-full text-sm font-bold focus:outline-none"
              />
            </div>
          </div>
          <p className="text-[10px] text-app-muted font-medium ml-1">
            Prioritizes Settings (Local Storage). If empty, falls back to build-time environment variables. (OpenWeatherMap API Key moved to General.)
          </p>
        </div>

        <VoiceAndSiriSection
          showSettings={showSettings}
          isMacOS={isMacOS}
          aiSettings={aiSettings}
          updateAiSettings={updateAiSettings}
        />
      </div>
    </motion.div>
  );
};
