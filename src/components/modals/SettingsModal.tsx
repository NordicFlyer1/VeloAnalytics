import React, { useState, useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { Settings } from 'lucide-react';
import { cn } from '../../lib/utils';
import { ScrollableCapsules } from '../ui/ScrollableCapsules';
import { ScrollableBody } from '../ui/ScrollableBody';
import {
  Equipment,
  ZoneDefinition,
  HistoricalActivity,
  AISettings,
  SleepMetric,
  HRVMetric,
  PmcIncludedSports,
  MultisportThresholds,
} from '../../types';
import {
  DEFAULT_PMC_INCLUDED_SPORTS,
  DEFAULT_MULTISPORT_THRESHOLDS,
} from '../../services/sportUtils';
import { GeneralTab } from './settings/GeneralTab';
import { ZonesTab } from './settings/ZonesTab';
import { EquipmentTab } from './settings/EquipmentTab';
import { IntelligenceTab } from './settings/IntelligenceTab';
import { GarminTab } from './settings/GarminTab';
import { MaintenanceTab } from './settings/MaintenanceTab';
import { PlatformsTab } from './settings/PlatformsTab';
import { getRuntimePlatform } from '../../lib/platform';

interface SettingsModalProps {
  showSettings: boolean;
  setShowSettings: (show: boolean) => void;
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
  
  // Equipment props
  equipment: Equipment[];
  addBike: (bike: Omit<Equipment, 'id'>) => void;
  updateBike: (id: string, updates: Partial<Equipment>) => void;
  removeBike: (id: string) => void;
  activeBikeId: string;
  setActiveBikeId: (id: string) => void;
  
  enableVirtualPower: boolean;
  setEnableVirtualPower: (e: boolean) => void;
  cpWPrime: any;
  powerZoneDefinitions: ZoneDefinition[];
  setPowerZoneDefinitions: (zones: ZoneDefinition[]) => void;
  hrZoneDefinitions: ZoneDefinition[];
  setHrZoneDefinitions: (zones: ZoneDefinition[]) => void;
  smoothingWindow: number;
  setSmoothingWindow: (n: number) => void;
  history: HistoricalActivity[];
  sleepHistory: SleepMetric[];
  setSleepHistory: (data: SleepMetric[] | ((prev: SleepMetric[]) => SleepMetric[])) => void;
  hrvHistory: HRVMetric[];
  setHrvHistory: (data: HRVMetric[] | ((prev: HRVMetric[]) => HRVMetric[])) => void;

  // AI Props
  aiSettings: AISettings;
  updateAiSettings: (updates: Partial<AISettings>) => void;

  // Maintenance Props
  exportSettings: () => void;
  exportFullArchive: () => void;
  exportFitArchiveZip?: () => Promise<{ count: number; missingCount?: number; backfilledCount?: number }>;
  importSettings: (json: string) => boolean;
  initialTab?: Tab;

  // Multisport & PMC Inclusion Props
  pmcIncludedSports?: PmcIncludedSports;
  setPmcIncludedSports?: React.Dispatch<React.SetStateAction<PmcIncludedSports>>;
  multisportThresholds?: MultisportThresholds;
  setMultisportThresholds?: React.Dispatch<React.SetStateAction<MultisportThresholds>>;

  // Platform Integrations Props
  onOpenSiriModal?: () => void;
}

type Tab = 'general' | 'zones' | 'equipment' | 'intelligence' | 'garmin' | 'maintenance' | 'platforms';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  showSettings,
  setShowSettings,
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
  equipment,
  addBike,
  updateBike,
  removeBike,
  activeBikeId,
  setActiveBikeId,
  enableVirtualPower,
  setEnableVirtualPower,
  cpWPrime,
  powerZoneDefinitions,
  setPowerZoneDefinitions,
  hrZoneDefinitions,
  setHrZoneDefinitions,
  smoothingWindow,
  setSmoothingWindow,
  history,
  sleepHistory,
  setSleepHistory,
  hrvHistory,
  setHrvHistory,
  aiSettings,
  updateAiSettings,
  exportSettings,
  exportFullArchive: _exportFullArchive,
  exportFitArchiveZip,
  importSettings,
  initialTab,
  pmcIncludedSports = DEFAULT_PMC_INCLUDED_SPORTS,
  setPmcIncludedSports,
  multisportThresholds = DEFAULT_MULTISPORT_THRESHOLDS,
  setMultisportThresholds,
  onOpenSiriModal
}) => {
  const platform = getRuntimePlatform();
  const isMacOS = platform.isMacOS;
  const visibleTabs: Tab[] = platform.hasPlatformIntegrations
    ? ['general', 'zones', 'equipment', 'intelligence', 'garmin', 'maintenance', 'platforms']
    : ['general', 'zones', 'equipment', 'intelligence', 'garmin', 'maintenance'];
  const safeInitialTab: Tab =
    initialTab && (initialTab !== 'platforms' || platform.hasPlatformIntegrations)
      ? initialTab
      : 'general';
  const [activeTab, setActiveTab] = useState<Tab>(safeInitialTab);
  const [showMacProviders, setShowMacProviders] = useState<boolean>(
    () => isMacOS || aiSettings.provider === 'omlx' || aiSettings.provider === 'apple-fm'
  );

  useEffect(() => {
    if (showSettings && initialTab) {
      setActiveTab(
        initialTab === 'platforms' && !platform.hasPlatformIntegrations
          ? 'general'
          : initialTab
      );
    }
  }, [showSettings, initialTab, platform.hasPlatformIntegrations]);

  if (!showSettings) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowSettings(false)} />
      <div className="relative bg-app-card border border-app-border rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in duration-300">
        
        {/* Header */}
        <div className="p-6 sm:p-8 border-b border-app-border flex items-center justify-between bg-app-card/50 backdrop-blur-md">
          <div className="flex flex-col">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2 sm:gap-3">
              <Settings className="w-5 h-5 sm:w-6 sm:h-6 text-orange-500" />
              Settings
            </h2>
            <p className="text-[10px] text-app-muted uppercase tracking-widest font-bold mt-1">Configure your performance platform</p>
          </div>
          <button 
            onClick={() => setShowSettings(false)}
            className="text-app-muted hover:text-app-text transition-colors text-[10px] font-bold uppercase tracking-widest px-3 py-1.5"
          >
            Close
          </button>
        </div>

        {/* Tab Navigation - Aligned to Help Modal Capsule style */}
        <div className="px-6 sm:px-8 py-5 border-b border-app-border bg-app-card/30">
          <ScrollableCapsules className="self-start w-fit">
            {visibleTabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-4 sm:px-6 py-1.5 sm:py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                  activeTab === tab 
                    ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                    : "text-app-muted hover:text-app-text"
                )}
              >
                {tab === 'garmin' ? 'Garmin Connect' : tab === 'platforms' ? 'Platforms' : tab}
              </button>
            ))}
          </ScrollableCapsules>
        </div>

        <ScrollableBody scrollKey={activeTab} className="p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'general' && (
              <GeneralTab
                key="general"
                cp={cp}
                setCP={setCP}
                autoUpdateCP={autoUpdateCP}
                setAutoUpdateCP={setAutoUpdateCP}
                maxHR={maxHR}
                setMaxHR={setMaxHR}
                manualCP={manualCP}
                setManualCP={setManualCP}
                manualWPrime={manualWPrime}
                setManualWPrime={setManualWPrime}
                userWeight={userWeight}
                setUserWeight={setUserWeight}
                weightUnit={weightUnit}
                setWeightUnit={setWeightUnit}
                enableVirtualPower={enableVirtualPower}
                setEnableVirtualPower={setEnableVirtualPower}
                cpWPrime={cpWPrime}
                smoothingWindow={smoothingWindow}
                setSmoothingWindow={setSmoothingWindow}
                aiSettings={aiSettings}
                updateAiSettings={updateAiSettings}
                pmcIncludedSports={pmcIncludedSports}
                setPmcIncludedSports={setPmcIncludedSports}
                multisportThresholds={multisportThresholds}
                setMultisportThresholds={setMultisportThresholds}
              />
            )}

            {activeTab === 'zones' && (
              <ZonesTab
                key="zones"
                cp={cp}
                maxHR={maxHR}
                powerZoneDefinitions={powerZoneDefinitions}
                setPowerZoneDefinitions={setPowerZoneDefinitions}
                hrZoneDefinitions={hrZoneDefinitions}
                setHrZoneDefinitions={setHrZoneDefinitions}
              />
            )}

            {activeTab === 'equipment' && (
              <EquipmentTab
                key="equipment"
                equipment={equipment}
                addBike={addBike}
                updateBike={updateBike}
                removeBike={removeBike}
                activeBikeId={activeBikeId}
                setActiveBikeId={setActiveBikeId}
                history={history}
              />
            )}

            {activeTab === 'intelligence' && (
              <IntelligenceTab
                key="intelligence"
                showSettings={showSettings}
                isMacOS={isMacOS}
                showMacProviders={showMacProviders}
                setShowMacProviders={setShowMacProviders}
                aiSettings={aiSettings}
                updateAiSettings={updateAiSettings}
              />
            )}

            {activeTab === 'garmin' && (
              <GarminTab
                key="garmin"
                showSettings={showSettings}
              />
            )}

            {activeTab === 'maintenance' && (
              <MaintenanceTab
                key="maintenance"
                sleepHistory={sleepHistory}
                setSleepHistory={setSleepHistory}
                hrvHistory={hrvHistory}
                setHrvHistory={setHrvHistory}
                exportSettings={exportSettings}
                exportFitArchiveZip={exportFitArchiveZip}
                importSettings={importSettings}
              />
            )}

            {activeTab === 'platforms' && platform.hasPlatformIntegrations && (
              <PlatformsTab
                key="platforms"
                platform={platform}
                setShowSettings={setShowSettings}
                onOpenSiriModal={onOpenSiriModal}
                setShowMacProviders={setShowMacProviders}
                updateAiSettings={updateAiSettings}
                setActiveTab={setActiveTab}
              />
            )}
          </AnimatePresence>
        </ScrollableBody>
        
        <div className="p-6 sm:p-8 border-t border-app-border/50 bg-app-card/30 backdrop-blur-md">
          <button 
            onClick={() => setShowSettings(false)}
            className="w-full bg-orange-500 hover:bg-orange-600 text-black px-8 py-3.5 sm:py-4 rounded-full font-bold transition-all shadow-xl shadow-orange-500/20 active:scale-[0.98] uppercase tracking-widest text-[11px] sm:text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
