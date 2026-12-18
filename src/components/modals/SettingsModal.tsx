import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Settings, Zap, Activity, Info, Bike, Plus, Trash2, Check, User, 
  Target, Eye, EyeOff, Brain, Key, Cpu, Globe, MessageSquare, Sparkles,
  Moon, RefreshCw, FlaskConical, ExternalLink, AlertCircle, CheckCircle2,
  Radio, Loader2, Volume2, Mic, Database, Play, Square, Command, Laptop
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { ScrollableCapsules } from '../ui/ScrollableCapsules';
import { ScrollableBody } from '../ui/ScrollableBody';
import { useVoiceCoach } from '../../hooks/useVoiceCoach';
import { 
  RidingPosition, SurfaceType, Equipment, ZoneDefinition, 
  HistoricalActivity, AISettings, SleepMetric, HRVMetric,
  AIProvider, SystemPromptPreset, PmcIncludedSports, MultisportThresholds, SportCategory
} from '../../types';
import {
  ALL_SPORTS_ORDER,
  SPORT_CONFIG,
  DEFAULT_PMC_INCLUDED_SPORTS,
  DEFAULT_MULTISPORT_THRESHOLDS
} from '../../services/sportUtils';
import {
  DEFAULT_MULTISPORT_COACHING_CONTEXT,
  DEFAULT_PROMPT_PRESETS,
  STRENGTH_GOAL_OPTIONS,
  TRAINING_PHASE_OPTIONS,
  getDefaultPresetIdForProvider,
  getDefaultPromptForProvider,
  getStrengthGoalMeta,
  getTrainingPhaseMeta
} from '../../services/promptPresets';
import { parseSleepCSV, parseHRVCSV } from '../../services/wellnessService';
import { 
  getGarminApiKey, 
  setGarminApiKey, 
  getGarminSettings, 
  saveGarminSettings, 
  testGarminConnection 
} from '../../services/garmin/garminAuth';
import { GarminSettings } from '../../services/garmin/types';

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
  exportFullArchive,
  exportFitArchiveZip,
  importSettings,
  initialTab,
  pmcIncludedSports = DEFAULT_PMC_INCLUDED_SPORTS,
  setPmcIncludedSports,
  multisportThresholds = DEFAULT_MULTISPORT_THRESHOLDS,
  setMultisportThresholds,
  onOpenSiriModal
}) => {
  const isMacOS = typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent);
  const [activeTab, setActiveTab] = useState<Tab>(initialTab || 'general');
  const [showMacProviders, setShowMacProviders] = useState<boolean>(
    () => isMacOS || aiSettings.provider === 'omlx' || aiSettings.provider === 'apple-fm'
  );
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

  React.useEffect(() => {
    if (showSettings && initialTab) {
      setActiveTab(initialTab);
    }
  }, [showSettings, initialTab]);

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

  // Garmin Connect Settings State
  const [garminApiKey, setGarminApiKeyState] = useState(() => getGarminApiKey());
  const [showGarminKey, setShowGarminKey] = useState(false);
  const [garminSettings, setGarminSettingsState] = useState<GarminSettings>(() => getGarminSettings());
  const [testStatus, setTestStatus] = useState<{ isTesting: boolean; success?: boolean; message?: string }>({ isTesting: false });

  // Sync state whenever SettingsModal opens or when updated from GarminSyncModal
  useEffect(() => {
    if (showSettings) {
      setGarminSettingsState(getGarminSettings());
      setGarminApiKeyState(getGarminApiKey());
    }
  }, [showSettings]);

  useEffect(() => {
    const handleSettingsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<GarminSettings>;
      if (customEvent.detail) {
        setGarminSettingsState(customEvent.detail);
        if (customEvent.detail.apiKey !== undefined) {
          setGarminApiKeyState(customEvent.detail.apiKey);
        }
      } else {
        setGarminSettingsState(getGarminSettings());
        setGarminApiKeyState(getGarminApiKey());
      }
    };
    window.addEventListener('veloanalytics_garmin_settings_updated', handleSettingsUpdated);
    return () => window.removeEventListener('veloanalytics_garmin_settings_updated', handleSettingsUpdated);
  }, []);

  const handleSaveGarminApiKey = (newKey: string) => {
    setGarminApiKeyState(newKey);
    setGarminApiKey(newKey);
    const updated = saveGarminSettings({ apiKey: newKey });
    setGarminSettingsState(updated);
    setTestStatus({ isTesting: false });
  };

  const handleUpdateGarminSettings = (updates: Partial<GarminSettings>) => {
    const updated = saveGarminSettings(updates);
    setGarminSettingsState(updated);
  };

  const handleTestGarmin = async () => {
    setTestStatus({ isTesting: true });
    const result = await testGarminConnection(garminApiKey);
    setTestStatus({
      isTesting: false,
      success: result.success,
      message: result.message
    });
  };

  const getBikeMileage = (bike: Equipment) => {
    const historicalDist = history
      .filter(h => h.bikeId === bike.id)
      .reduce((sum, h) => sum + (h.distance || 0), 0);
    return (bike.startingMileage + historicalDist) / 1000; // Return in KM
  };

  // Editable Coach Prompt Presets State
  const [isCreatingPreset, setIsCreatingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [isRenamingPreset, setIsRenamingPreset] = useState(false);
  const [renamePresetValue, setRenamePresetValue] = useState('');

  const activeProvider: AIProvider = aiSettings.provider;
  const providerDisplayName =
    activeProvider === 'omlx'
      ? 'oMLX'
      : activeProvider === 'apple-fm'
      ? 'Apple FM'
      : activeProvider === 'lm-studio'
      ? 'LM Studio'
      : activeProvider === 'openai'
      ? 'OpenAI'
      : activeProvider.charAt(0).toUpperCase() + activeProvider.slice(1);

  const promptPresets: SystemPromptPreset[] =
    aiSettings.promptPresets && aiSettings.promptPresets.length > 0
      ? aiSettings.promptPresets
      : DEFAULT_PROMPT_PRESETS;

  const activeProviderPrompt =
    aiSettings.providerPrompts?.[activeProvider] ??
    aiSettings.systemPrompt ??
    getDefaultPromptForProvider(activeProvider);

  const activePresetId = aiSettings.activePresetByProvider?.[activeProvider];
  const selectedPreset =
    promptPresets.find((p) => p.id === activePresetId) ||
    promptPresets.find((p) => p.prompt.trim() === activeProviderPrompt.trim()) ||
    null;

  const isPromptModifiedFromPreset = Boolean(
    selectedPreset && selectedPreset.prompt !== activeProviderPrompt
  );

  const isBuiltinPreset = (id: string) =>
    DEFAULT_PROMPT_PRESETS.some((p) => p.id === id);

  const handlePromptChange = (newPrompt: string) => {
    updateAiSettings({
      systemPrompt: newPrompt,
      providerPrompts: {
        ...(aiSettings.providerPrompts || {}),
        [activeProvider]: newPrompt
      }
    });
  };

  const handleSelectPreset = (preset: SystemPromptPreset) => {
    setIsCreatingPreset(false);
    setIsRenamingPreset(false);
    updateAiSettings({
      systemPrompt: preset.prompt,
      providerPrompts: {
        ...(aiSettings.providerPrompts || {}),
        [activeProvider]: preset.prompt
      },
      activePresetByProvider: {
        ...(aiSettings.activePresetByProvider || {}),
        [activeProvider]: preset.id
      }
    });
  };

  const handleUpdateSelectedPreset = () => {
    if (!selectedPreset) return;
    const updatedPresets = promptPresets.map((p) =>
      p.id === selectedPreset.id ? { ...p, prompt: activeProviderPrompt } : p
    );
    updateAiSettings({
      promptPresets: updatedPresets
    });
  };

  const handleCreatePreset = () => {
    const trimmedName = newPresetName.trim();
    if (!trimmedName) return;
    const newId = `custom-${Date.now()}`;
    const created: SystemPromptPreset = {
      id: newId,
      name: trimmedName,
      description: `Custom preset (${providerDisplayName})`,
      prompt: activeProviderPrompt
    };
    updateAiSettings({
      promptPresets: [...promptPresets, created],
      activePresetByProvider: {
        ...(aiSettings.activePresetByProvider || {}),
        [activeProvider]: newId
      }
    });
    setNewPresetName('');
    setIsCreatingPreset(false);
  };

  const handleRenameSelectedPreset = () => {
    const trimmed = renamePresetValue.trim();
    if (!selectedPreset || !trimmed) return;
    const updatedPresets = promptPresets.map((p) =>
      p.id === selectedPreset.id ? { ...p, name: trimmed } : p
    );
    updateAiSettings({ promptPresets: updatedPresets });
    setIsRenamingPreset(false);
    setRenamePresetValue('');
  };

  const handleDeleteSelectedPreset = () => {
    if (!selectedPreset || promptPresets.length <= 1 || isBuiltinPreset(selectedPreset.id)) return;
    const remaining = promptPresets.filter((p) => p.id !== selectedPreset.id);
    const fallbackPreset =
      remaining.find((p) => p.id === getDefaultPresetIdForProvider(activeProvider)) || remaining[0];
    updateAiSettings({
      promptPresets: remaining,
      activePresetByProvider: {
        ...(aiSettings.activePresetByProvider || {}),
        [activeProvider]: fallbackPreset.id
      }
    });
  };

  const handleResetProviderPrompt = () => {
    const defaultPresetId = getDefaultPresetIdForProvider(activeProvider);
    const factoryPreset = DEFAULT_PROMPT_PRESETS.find((p) => p.id === defaultPresetId);
    const currentMatchingPreset = promptPresets.find((p) => p.id === defaultPresetId);
    const targetPrompt =
      factoryPreset?.prompt || getDefaultPromptForProvider(activeProvider);

    // If user modified a built-in preset, keep their custom preset edits unless they pick Reset;
    // reset the active provider's prompt to the factory default for this provider.
    const nextPresets =
      currentMatchingPreset && factoryPreset && currentMatchingPreset.prompt !== factoryPreset.prompt
        ? promptPresets
        : promptPresets;

    setIsCreatingPreset(false);
    setIsRenamingPreset(false);

    updateAiSettings({
      promptPresets: nextPresets,
      systemPrompt: targetPrompt,
      providerPrompts: {
        ...(aiSettings.providerPrompts || {}),
        [activeProvider]: targetPrompt
      },
      activePresetByProvider: {
        ...(aiSettings.activePresetByProvider || {}),
        [activeProvider]:
          factoryPreset && currentMatchingPreset?.prompt === factoryPreset.prompt
            ? defaultPresetId
            : 'custom'
      }
    });
  };

  const handleRestoreBuiltinPreset = () => {
    if (!selectedPreset) return;
    const factoryPreset = DEFAULT_PROMPT_PRESETS.find((p) => p.id === selectedPreset.id);
    if (!factoryPreset) return;
    const updatedPresets = promptPresets.map((p) =>
      p.id === factoryPreset.id ? { ...factoryPreset } : p
    );
    updateAiSettings({
      promptPresets: updatedPresets,
      systemPrompt: factoryPreset.prompt,
      providerPrompts: {
        ...(aiSettings.providerPrompts || {}),
        [activeProvider]: factoryPreset.prompt
      }
    });
  };

  useEffect(() => {
    setIsCreatingPreset(false);
    setIsRenamingPreset(false);
  }, [activeProvider]);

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
            {(['general', 'zones', 'equipment', 'intelligence', 'garmin', 'maintenance', 'platforms'] as const).map((tab) => (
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
            )}

            {activeTab === 'zones' && (
              <motion.div
                key="zones"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-12"
              >
                {/* Power Zones */}
                <div className="space-y-6">
                  <div className="flex items-center justify-between border-b border-app-border pb-2 px-2">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-app-muted">Power Zones</h3>
                    <span className="text-[9px] text-app-muted font-mono uppercase font-bold tracking-widest">Calculated Range</span>
                  </div>
                  <div className="space-y-3">
                    {powerZoneDefinitions.map((z, i) => (
                      <div key={z.name} className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-2xl bg-app-card/30 border border-app-border/30 hover:border-app-border/60 transition-colors">
                        <div className="flex items-center gap-4 flex-1">
                          <div className="w-4 h-4 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: z.color }} />
                          <div className="flex flex-col min-w-0">
                            <span className="text-[10px] text-app-text font-bold uppercase tracking-wider">{z.name}</span>
                            <span className="text-[9px] text-app-muted font-bold uppercase tracking-tighter opacity-60">Z{i + 1}</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <div className="flex items-center gap-2 bg-app-bg/50 p-1 rounded-full border border-app-border px-3 h-9">
                            <input 
                              type="number" 
                              value={z.percentMin} 
                              onChange={(e) => {
                                const newZones = [...powerZoneDefinitions];
                                newZones[i].percentMin = parseInt(e.target.value) || 0;
                                setPowerZoneDefinitions(newZones);
                              }}
                              className="bg-transparent w-10 text-xs text-center font-bold focus:outline-none"
                            />
                            <span className="text-app-muted font-bold text-[10px]">% —</span>
                            <input 
                              type="number" 
                              value={z.percentMax} 
                              onChange={(e) => {
                                const newZones = [...powerZoneDefinitions];
                                newZones[i].percentMax = parseInt(e.target.value) || 0;
                                setPowerZoneDefinitions(newZones);
                              }}
                              className="bg-transparent w-10 text-xs text-center font-bold focus:outline-none"
                            />
                            <span className="text-[10px] text-app-muted font-bold">%</span>
                          </div>
                          <div className="text-xs text-app-text w-24 text-right font-mono font-bold tracking-tight shrink-0">
                            {Math.round((z.percentMin / 100) * (cp || 250))} – {z.percentMax >= 999 ? '∞' : Math.round((z.percentMax / 100) * (cp || 250))} <span className="text-[9px] uppercase">W</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* HR Zones */}
                <div className="space-y-6">
                  <div className="flex items-center justify-between border-b border-app-border pb-2 px-2">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-app-muted">Heart Rate Zones</h3>
                    <span className="text-[9px] text-app-muted font-mono uppercase font-bold tracking-widest">Calculated Range</span>
                  </div>
                  <div className="space-y-3">
                    {hrZoneDefinitions.map((z, i) => (
                      <div key={z.name} className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-2xl bg-app-card/30 border border-app-border/30 hover:border-app-border/60 transition-colors">
                        <div className="flex items-center gap-4 flex-1">
                          <div className="w-4 h-4 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: z.color }} />
                          <div className="flex flex-col min-w-0">
                            <span className="text-[10px] text-app-text font-bold uppercase tracking-wider">{z.name}</span>
                            <span className="text-[9px] text-app-muted font-bold uppercase tracking-tighter opacity-60">Z{i + 1}</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <div className="flex items-center gap-2 bg-app-bg/50 p-1 rounded-full border border-app-border px-3 h-9">
                            <input 
                              type="number" 
                              value={z.percentMin} 
                              onChange={(e) => {
                                const newZones = [...hrZoneDefinitions];
                                newZones[i].percentMin = parseInt(e.target.value) || 0;
                                setHrZoneDefinitions(newZones);
                              }}
                              className="bg-transparent w-10 text-xs text-center font-bold focus:outline-none"
                            />
                            <span className="text-app-muted font-bold text-[10px]">% —</span>
                            <input 
                              type="number" 
                              value={z.percentMax} 
                              onChange={(e) => {
                                const newZones = [...hrZoneDefinitions];
                                newZones[i].percentMax = parseInt(e.target.value) || 0;
                                setHrZoneDefinitions(newZones);
                              }}
                              className="bg-transparent w-10 text-xs text-center font-bold focus:outline-none"
                            />
                            <span className="text-[10px] text-app-muted font-bold">%</span>
                          </div>
                          <div className="text-xs text-app-text w-24 text-right font-mono font-bold tracking-tight shrink-0">
                            {Math.round((z.percentMin / 100) * (maxHR || 190))} – {z.percentMax >= 999 ? '∞' : Math.round((z.percentMax / 100) * (maxHR || 190))} <span className="text-[9px] uppercase">BPM</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'equipment' && (
              <motion.div
                key="equipment"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-8"
              >
                <div className="flex items-center justify-between px-2">
                  <div className="flex flex-col">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-app-muted">Bike Garage</h3>
                    <p className="text-[9px] text-app-muted font-medium mt-1 uppercase tracking-tight">Active bike profile defines the physics model</p>
                  </div>
                  <button 
                    onClick={() => addBike({
                      name: 'New Bike',
                      bikeWeight: 8,
                      startingMileage: 0,
                      ridingPosition: 'hoods',
                      surfaceType: 'road',
                      isDefault: false,
                      color: `hsl(${Math.random() * 360}, 70%, 55%)`
                    })}
                    className="flex items-center gap-2 px-5 py-2 bg-orange-500 text-black rounded-full text-[10px] font-bold uppercase tracking-widest hover:bg-orange-600 transition-all transition-transform active:scale-95"
                  >
                    <Plus className="w-3 h-3" />
                    New Bike
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {equipment.map((bike) => (
                    <div 
                      key={bike.id}
                      className={cn(
                        "p-6 rounded-3xl border transition-all relative",
                        activeBikeId === bike.id 
                          ? "bg-orange-500/5 border-orange-500/40 shadow-xl shadow-orange-500/5" 
                          : "bg-app-bg/20 border-app-border"
                      )}
                    >
                      <div className="flex flex-col gap-8">
                        {/* Details */}
                        <div className="flex-1 space-y-6">
                          <div className="flex items-center justify-between gap-4">
                            <input 
                              type="text" 
                              value={bike.name}
                              onChange={(e) => updateBike(bike.id, { name: e.target.value })}
                              className="bg-transparent text-xl font-bold tracking-tight text-app-text focus:outline-none w-full border-b border-transparent focus:border-orange-500/30 pb-1"
                              placeholder="Bike Name"
                            />
                            <div className="flex flex-col items-end shrink-0">
                              <span className="text-[10px] text-app-muted uppercase tracking-[0.2em] font-bold">Odometer</span>
                              <span className="text-sm font-bold text-orange-500 font-mono">
                                {getBikeMileage(bike).toLocaleString(undefined, { maximumFractionDigits: 1 })} <span className="text-[9px] font-sans">KM</span>
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
                            <div className="space-y-2">
                              <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Bike Weight</label>
                              <div className="flex items-center bg-app-bg px-4 py-2 rounded-full border border-app-border focus-within:border-orange-500/30">
                                <input 
                                  type="number" 
                                  step="0.1"
                                  value={bike.bikeWeight}
                                  onChange={(e) => updateBike(bike.id, { bikeWeight: parseFloat(e.target.value) || 0 })}
                                  className="bg-transparent text-xs font-bold w-full focus:outline-none"
                                />
                                <span className="text-[10px] text-app-muted font-bold uppercase">KG</span>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Starting Odometer</label>
                              <div className="flex items-center bg-app-bg px-4 py-2 rounded-full border border-app-border focus-within:border-orange-500/30">
                                <input 
                                  type="number" 
                                  step="1"
                                  value={Math.round(bike.startingMileage / 1000)}
                                  onChange={(e) => updateBike(bike.id, { startingMileage: (parseFloat(e.target.value) || 0) * 1000 })}
                                  className="bg-transparent text-xs font-bold w-full focus:outline-none"
                                />
                                <span className="text-[10px] text-app-muted font-bold uppercase">KM</span>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center gap-1.5 ml-1">
                                <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold">Aero Position</label>
                                <div className="group relative">
                                  <Info className="w-3 h-3 text-app-muted cursor-help" />
                                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-slate-900 text-slate-100 text-[11px] border border-white/10 rounded-xl hidden group-hover:block z-50 shadow-2xl backdrop-blur-md font-medium leading-relaxed">
                                    Determines CdA (Aero Drag) for power estimation.
                                  </div>
                                </div>
                              </div>
                              <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border">
                                {(['tops', 'hoods', 'drops'] as const).map(p => (
                                  <button
                                    key={p}
                                    onClick={() => updateBike(bike.id, { ridingPosition: p })}
                                    className={cn(
                                      "flex-1 py-1.5 text-[9px] font-bold uppercase tracking-widest rounded-full transition-all",
                                      bike.ridingPosition === p ? "bg-orange-500 text-black shadow-md shadow-orange-500/20" : "text-app-muted hover:text-app-text"
                                    )}
                                  >
                                    {p}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center gap-1.5 ml-1">
                                <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold">Surface Type</label>
                                <div className="group relative">
                                  <Info className="w-3 h-3 text-app-muted cursor-help" />
                                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-slate-900 text-slate-100 text-[11px] border border-white/10 rounded-xl hidden group-hover:block z-50 shadow-2xl backdrop-blur-md font-medium leading-relaxed">
                                    Determines Crr (Rolling Resistance) for power estimation.
                                  </div>
                                </div>
                              </div>
                              <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border">
                                {(['road', 'gravel', 'mtb'] as const).map(s => (
                                  <button
                                    key={s}
                                    onClick={() => updateBike(bike.id, { surfaceType: s })}
                                    className={cn(
                                      "flex-1 py-1.5 text-[9px] font-bold uppercase tracking-widest rounded-full transition-all",
                                      bike.surfaceType === s ? "bg-orange-500 text-black shadow-md shadow-orange-500/20" : "text-app-muted hover:text-app-text"
                                    )}
                                  >
                                    {s}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="flex items-center justify-between mt-4 md:mt-0">
                              <div className="flex gap-4">
                                {activeBikeId !== bike.id && equipment.length > 1 && (
                                  <button 
                                    onClick={() => removeBike(bike.id)}
                                    className="flex items-center gap-2 text-red-400 hover:text-red-500 text-[10px] uppercase font-bold tracking-widest transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Remove
                                  </button>
                                )}
                              </div>
                              <button 
                                onClick={() => setActiveBikeId(bike.id)}
                                className={cn(
                                  "text-[10px] font-bold uppercase tracking-widest px-5 py-2 rounded-full transition-all self-end mb-1 mr-1",
                                  activeBikeId === bike.id 
                                    ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                                    : "text-app-muted hover:text-app-text border border-app-border bg-app-bg/50"
                                )}
                              >
                                {activeBikeId === bike.id ? 'Active' : 'Set Active'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
            {activeTab === 'intelligence' && (
              <motion.div
                key="intelligence"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-8"
              >
                <div className="flex flex-col gap-6">
                  {/* Provider Selection */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">AI Provider</label>
                      {!isMacOS && (
                        <button
                          type="button"
                          onClick={() => setShowMacProviders(!showMacProviders)}
                          className="text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-orange-500 transition-colors"
                        >
                          {showMacProviders ? 'Hide macOS Providers' : 'Show macOS Providers'}
                        </button>
                      )}
                    </div>
                    <ScrollableCapsules>
                      {(['gemini', 'openai', 'anthropic', 'groq', 'ollama', 'lm-studio', 'omlx', 'apple-fm'] as const)
                        .filter(p => showMacProviders || (p !== 'omlx' && p !== 'apple-fm'))
                        .map(p => (
                        <button
                           key={p}
                           onClick={() => updateAiSettings({ provider: p })}
                           className={cn(
                             "px-6 py-2.5 text-[10px] font-bold uppercase tracking-widest rounded-full transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0",
                             aiSettings.provider === p ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" : "text-app-muted hover:text-app-text"
                           )}
                         >
                           {p === 'gemini' && <Globe className="w-3.5 h-3.5" />}
                           {p === 'openai' && <Sparkles className="w-3.5 h-3.5" />}
                           {p === 'anthropic' && <Brain className="w-3.5 h-3.5" />}
                           {p === 'groq' && <Zap className="w-3.5 h-3.5" />}
                           {p === 'ollama' && <Cpu className="w-3.5 h-3.5" />}
                           {p === 'lm-studio' && <Brain className="w-3.5 h-3.5" />}
                           {p === 'omlx' && <Cpu className="w-3.5 h-3.5" />}
                           {p === 'apple-fm' && <Sparkles className="w-3.5 h-3.5" />}
                           <span>{p === 'omlx' ? 'oMLX' : p === 'apple-fm' ? 'Apple FM' : p.replace('-', ' ')}</span>
                         </button>
                      ))}
                    </ScrollableCapsules>
                  </div>

                  {/* Cloud API Key Settings */}
                  {['gemini', 'openai', 'anthropic', 'groq'].includes(aiSettings.provider) && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="space-y-2">
                        <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">
                          {aiSettings.provider.toUpperCase()} API Key
                        </label>
                        <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors">
                          <Key className="w-4 h-4 text-orange-500" />
                          <input 
                            type="password" 
                            placeholder={`Enter ${aiSettings.provider} key...`}
                            value={
                              aiSettings.provider === 'gemini' ? aiSettings.geminiApiKey :
                              aiSettings.provider === 'openai' ? aiSettings.openaiApiKey :
                              aiSettings.provider === 'anthropic' ? aiSettings.anthropicApiKey :
                              aiSettings.groqApiKey
                            } 
                            onChange={(e) => {
                              const key = e.target.value;
                              if (aiSettings.provider === 'gemini') updateAiSettings({ geminiApiKey: key });
                              else if (aiSettings.provider === 'openai') updateAiSettings({ openaiApiKey: key });
                              else if (aiSettings.provider === 'anthropic') updateAiSettings({ anthropicApiKey: key });
                              else updateAiSettings({ groqApiKey: key });
                            }}
                            className="bg-transparent w-full text-sm font-bold focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Model Name</label>
                        <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors">
                          <Brain className="w-4 h-4 text-orange-500" />
                          <input 
                            type="text" 
                            placeholder={
                              aiSettings.provider === 'gemini' ? "gemini-3.8-flash" :
                              aiSettings.provider === 'openai' ? "gpt-4o" : 
                              aiSettings.provider === 'anthropic' ? "claude-3-5-sonnet-20240620" :
                              "llama-3.3-70b-versatile"
                            }
                            value={
                              aiSettings.provider === 'gemini' ? aiSettings.geminiModel :
                              aiSettings.provider === 'openai' ? aiSettings.openaiModel :
                              aiSettings.provider === 'anthropic' ? aiSettings.anthropicModel :
                              aiSettings.groqModel
                            } 
                            onChange={(e) => {
                              const val = e.target.value;
                              if (aiSettings.provider === 'gemini') updateAiSettings({ geminiModel: val });
                              else if (aiSettings.provider === 'openai') updateAiSettings({ openaiModel: val });
                              else if (aiSettings.provider === 'anthropic') updateAiSettings({ anthropicModel: val });
                              else updateAiSettings({ groqModel: val });
                            }}
                            className="bg-transparent w-full text-sm font-bold focus:outline-none"
                          />
                        </div>
                      </div>
                      <p className="text-[10px] text-app-muted font-medium ml-1">Private tokens used to communicate directly with AI vendors over HTTPS.</p>
                    </div>
                  )}

                  {/* Local Server Settings */}
                  {['ollama', 'lm-studio', 'omlx', 'apple-fm'].includes(aiSettings.provider) && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
                      {aiSettings.provider === 'apple-fm' && (
                        <div className="bg-app-bg/50 border border-app-border rounded-2xl p-4 sm:p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-orange-500">
                              Mac-Only Feature • macOS 27+ Apple Silicon
                            </span>
                            <span className="text-[10px] font-mono text-app-muted">
                              fm serve → 127.0.0.1:1976
                            </span>
                          </div>
                          <p className="text-xs text-app-text/90 leading-relaxed">
                            Connects Velo Coach to Apple&apos;s built-in Foundation Models CLI (<code className="font-mono text-orange-400">fm serve</code>). Choose <span className="font-bold">system</span> for 100% offline on-device coaching (~4K context with automatic Compact Context Mode; pair with <span className="font-semibold">Local Analyst (8GB)</span>) or <span className="font-bold">pcc</span> for Apple Private Cloud Compute (~32K full-context window; pair with <span className="font-semibold">Cloud Senior Coach</span>).
                          </p>
                          <div className="text-[10px] text-app-muted leading-relaxed space-y-1">
                            <p>
                              <strong className="text-app-text">Quick Start:</strong> Open Terminal on your Mac, run <code className="font-mono text-app-text">fm serve</code> (check models with <code className="font-mono text-app-text">fm models</code>), then use the VeloAnalytics macOS Desktop app—which routes loopback calls through Rust without browser cross-site blocks.
                            </p>
                            <p>
                              <strong className="text-app-text">Note:</strong> When <code className="font-mono text-app-text">system</code> is selected, Velo Coach automatically compacts JSON telemetry (3-day wellness slice, 5 recent rides, full 7d/28d totals, and a 4-message sliding window) to fit inside 4,096 tokens. Siri/Shortcuts below delivers fast fixed lookups from <code className="font-mono text-app-text">siri_snapshot.json</code>.
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center justify-between ml-1">
                          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold">Local Server URL</label>
                          <button 
                            onClick={() => {
                              if (aiSettings.provider === 'ollama') {
                                updateAiSettings({ 
                                  ollamaUrl: 'http://127.0.0.1:11434',
                                  ollamaModel: 'gemma3:4b'
                                });
                              } else if (aiSettings.provider === 'omlx') {
                                updateAiSettings({
                                  omlxUrl: 'http://127.0.0.1:8000',
                                  omlxModel: 'mlx-community/gemma-3-4b-it-4bit',
                                  omlxApiKey: ''
                                });
                              } else if (aiSettings.provider === 'apple-fm') {
                                updateAiSettings({
                                  appleFmUrl: 'http://127.0.0.1:1976',
                                  appleFmModel: 'system'
                                });
                              } else {
                                updateAiSettings({ 
                                  lmStudioUrl: 'http://127.0.0.1:1234',
                                  lmStudioModel: 'phi-4-mini-instruct'
                                });
                              }
                            }}
                            className="text-[9px] text-orange-500 hover:text-orange-600 font-bold uppercase tracking-widest transition-colors"
                          >
                            Reset Default
                          </button>
                        </div>
                        <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors">
                          <Globe className="w-4 h-4 text-orange-500" />
                          <input 
                            type="text" 
                            placeholder={
                              aiSettings.provider === 'ollama' ? "http://127.0.0.1:11434" :
                              aiSettings.provider === 'omlx' ? "http://127.0.0.1:8000" :
                              aiSettings.provider === 'apple-fm' ? "http://127.0.0.1:1976" :
                              "http://127.0.0.1:1234"
                            }
                            value={
                              aiSettings.provider === 'ollama' ? aiSettings.ollamaUrl :
                              aiSettings.provider === 'omlx' ? (aiSettings.omlxUrl ?? 'http://127.0.0.1:8000') :
                              aiSettings.provider === 'apple-fm' ? (aiSettings.appleFmUrl ?? 'http://127.0.0.1:1976') :
                              aiSettings.lmStudioUrl
                            } 
                            onChange={(e) => {
                              if (aiSettings.provider === 'ollama') updateAiSettings({ ollamaUrl: e.target.value });
                              else if (aiSettings.provider === 'omlx') updateAiSettings({ omlxUrl: e.target.value });
                              else if (aiSettings.provider === 'apple-fm') updateAiSettings({ appleFmUrl: e.target.value });
                              else updateAiSettings({ lmStudioUrl: e.target.value });
                            }}
                            className="bg-transparent w-full text-sm font-bold focus:outline-none"
                          />
                        </div>
                        <p className="text-[10px] text-app-muted font-medium ml-1">
                          {aiSettings.provider === 'omlx'
                            ? 'Apple Silicon MLX local inference server with continuous KV prefix caching and live token streaming.'
                            : aiSettings.provider === 'apple-fm'
                            ? 'Default port 1976 for macOS fm serve. Native Tauri desktop builds bypass browser cross-site blocks automatically; web browsers require a local CORS-stripping reverse proxy.'
                            : 'Private connection to your local machine hardware with live token streaming.'}
                        </p>
                      </div>

                      {aiSettings.provider === 'apple-fm' && (
                        <div className="space-y-2">
                          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">
                            Apple FM Target
                          </label>
                          <div className="inline-flex bg-app-bg/50 p-1 rounded-full border border-app-border gap-1">
                            {([
                              { id: 'system', label: 'system (On-Device)' },
                              { id: 'pcc', label: 'pcc (Apple Cloud)' }
                            ] as const).map((target) => {
                              const currentModel = (aiSettings.appleFmModel ?? 'system').trim();
                              const isActive = currentModel === target.id;
                              return (
                                <button
                                  key={target.id}
                                  type="button"
                                  onClick={() => updateAiSettings({ appleFmModel: target.id })}
                                  className={cn(
                                    "px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-full transition-all whitespace-nowrap",
                                    isActive
                                      ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                                      : "text-app-muted hover:text-app-text"
                                  )}
                                >
                                  {target.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center justify-between ml-1">
                          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold">Local Model ID</label>
                          <button 
                            onClick={() => {
                              if (aiSettings.provider === 'ollama') {
                                updateAiSettings({ 
                                  ollamaUrl: 'http://127.0.0.1:11434',
                                  ollamaModel: 'gemma3:4b'
                                });
                              } else if (aiSettings.provider === 'omlx') {
                                updateAiSettings({
                                  omlxUrl: 'http://127.0.0.1:8000',
                                  omlxModel: 'mlx-community/gemma-3-4b-it-4bit',
                                  omlxApiKey: ''
                                });
                              } else if (aiSettings.provider === 'apple-fm') {
                                updateAiSettings({
                                  appleFmUrl: 'http://127.0.0.1:1976',
                                  appleFmModel: 'system'
                                });
                              } else {
                                updateAiSettings({ 
                                  lmStudioUrl: 'http://127.0.0.1:1234',
                                  lmStudioModel: 'phi-4-mini-instruct'
                                });
                              }
                            }}
                            className="text-[9px] text-orange-500 hover:text-orange-600 font-bold uppercase tracking-widest transition-colors"
                          >
                            Reset Default
                          </button>
                        </div>
                        <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors">
                          <Cpu className="w-4 h-4 text-orange-500" />
                          <input 
                            type="text" 
                            placeholder={
                              aiSettings.provider === 'ollama' ? "gemma3:4b" :
                              aiSettings.provider === 'omlx' ? "mlx-community/gemma-3-4b-it-4bit" :
                              aiSettings.provider === 'apple-fm' ? "system" :
                              "phi-4-mini-instruct"
                            }
                            value={
                              aiSettings.provider === 'ollama' ? aiSettings.ollamaModel :
                              aiSettings.provider === 'omlx' ? (aiSettings.omlxModel ?? 'mlx-community/gemma-3-4b-it-4bit') :
                              aiSettings.provider === 'apple-fm' ? (aiSettings.appleFmModel ?? 'system') :
                              aiSettings.lmStudioModel
                            } 
                            onChange={(e) => {
                              if (aiSettings.provider === 'ollama') updateAiSettings({ ollamaModel: e.target.value });
                              else if (aiSettings.provider === 'omlx') updateAiSettings({ omlxModel: e.target.value });
                              else if (aiSettings.provider === 'apple-fm') updateAiSettings({ appleFmModel: e.target.value });
                              else updateAiSettings({ lmStudioModel: e.target.value });
                            }}
                            className="bg-transparent w-full text-sm font-bold focus:outline-none"
                          />
                        </div>
                      </div>

                      {aiSettings.provider === 'omlx' && (
                        <div className="space-y-2">
                          <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">oMLX API Key (Optional)</label>
                          <div className="flex items-center gap-3 bg-app-bg/50 border border-app-border rounded-full px-5 py-3 focus-within:border-orange-500/50 transition-colors">
                            <Key className="w-4 h-4 text-orange-500" />
                            <input
                              type="password"
                              placeholder="Leave blank if oMLX server auth is disabled..."
                              value={aiSettings.omlxApiKey || ''}
                              onChange={(e) => updateAiSettings({ omlxApiKey: e.target.value })}
                              className="bg-transparent w-full text-sm font-bold focus:outline-none"
                            />
                          </div>
                          <p className="text-[10px] text-app-muted font-medium ml-1">
                            Works offline in Tauri desktop or local dev; if calling from an HTTPS browser deployment, ensure CORS is enabled in oMLX.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Multisport Coaching Context */}
                  {(() => {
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
                  })()}

                  {/* System Prompt (Per-Provider + User-Editable Presets) */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 ml-1">
                      <div className="flex items-center gap-2">
                        <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold">
                          Coach Persona — {providerDisplayName}
                        </label>
                        <span className="text-[9px] text-app-muted uppercase tracking-wider font-bold opacity-75">
                          (Per-Provider)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleResetProviderPrompt}
                        className="text-[9px] text-orange-500 hover:text-orange-600 font-bold uppercase tracking-widest transition-colors"
                        title={`Reset ${providerDisplayName} prompt to recommended default`}
                      >
                        Reset Default
                      </button>
                    </div>

                    {/* Editable Preset Capsule Bar */}
                    <ScrollableCapsules innerClassName="items-center">
                      {promptPresets.map((preset) => {
                        const isActive = selectedPreset?.id === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectPreset(preset)}
                            title={preset.description || preset.name}
                            className={cn(
                              "px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0",
                              isActive
                                ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                                : "text-app-muted hover:text-app-text"
                            )}
                          >
                            <span>{preset.name}</span>
                            {isActive && isPromptModifiedFromPreset && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-black/75"
                                title="Edited for this provider (not yet saved back to preset)"
                              />
                            )}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setIsRenamingPreset(false);
                          setNewPresetName('');
                          setIsCreatingPreset(true);
                        }}
                        className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-full text-orange-500 hover:text-orange-400 transition-all flex items-center gap-1 whitespace-nowrap shrink-0"
                        title="Save the current prompt text as a new editable preset"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Save As</span>
                      </button>
                    </ScrollableCapsules>

                    {/* Inline Save-As / Rename Bar */}
                    {isCreatingPreset && (
                      <div className="flex flex-wrap items-center gap-2 bg-app-bg/50 border border-orange-500/40 rounded-full px-4 py-2">
                        <input
                          type="text"
                          value={newPresetName}
                          onChange={(e) => setNewPresetName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCreatePreset();
                            if (e.key === 'Escape') setIsCreatingPreset(false);
                          }}
                          placeholder="New preset name (e.g., Qwen3 8GB Race)..."
                          className="bg-transparent flex-1 min-w-[160px] text-xs font-bold focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleCreatePreset}
                          disabled={!newPresetName.trim()}
                          className="px-3.5 py-1.5 rounded-full bg-orange-500 text-black text-[10px] font-bold uppercase tracking-widest disabled:opacity-40"
                        >
                          Save Preset
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsCreatingPreset(false)}
                          className="px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-app-text"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {isRenamingPreset && selectedPreset && (
                      <div className="flex flex-wrap items-center gap-2 bg-app-bg/50 border border-orange-500/40 rounded-full px-4 py-2">
                        <input
                          type="text"
                          value={renamePresetValue}
                          onChange={(e) => setRenamePresetValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameSelectedPreset();
                            if (e.key === 'Escape') setIsRenamingPreset(false);
                          }}
                          placeholder="Preset name..."
                          className="bg-transparent flex-1 min-w-[160px] text-xs font-bold focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleRenameSelectedPreset}
                          disabled={!renamePresetValue.trim()}
                          className="px-3.5 py-1.5 rounded-full bg-orange-500 text-black text-[10px] font-bold uppercase tracking-widest disabled:opacity-40"
                        >
                          Save Name
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsRenamingPreset(false)}
                          className="px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-app-text"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {/* Active Preset Toolbar (Only shown cleanly as a slim action row) */}
                    {selectedPreset && !isCreatingPreset && !isRenamingPreset && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-[10px]">
                        <span className="text-app-muted font-medium">
                          {isPromptModifiedFromPreset
                            ? `Edited from "${selectedPreset.name}" — active for ${providerDisplayName}.`
                            : selectedPreset.description || `Using "${selectedPreset.name}" preset for ${providerDisplayName}.`}
                        </span>
                        <div className="flex items-center gap-3 shrink-0">
                          {isPromptModifiedFromPreset && (
                            <>
                              <button
                                type="button"
                                onClick={handleUpdateSelectedPreset}
                                className="inline-flex items-center gap-1 text-orange-500 hover:text-orange-400 font-bold uppercase tracking-widest transition-colors"
                                title={`Overwrite "${selectedPreset.name}" preset with these edits`}
                              >
                                <Check className="w-3 h-3" />
                                <span>Update Preset</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSelectPreset(selectedPreset)}
                                className="text-app-muted hover:text-app-text font-bold uppercase tracking-widest transition-colors"
                              >
                                Revert
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRenamePresetValue(selectedPreset.name);
                              setIsRenamingPreset(true);
                            }}
                            className="text-app-muted hover:text-app-text font-bold uppercase tracking-widest transition-colors"
                          >
                            Rename
                          </button>
                          {isBuiltinPreset(selectedPreset.id) &&
                            DEFAULT_PROMPT_PRESETS.find((p) => p.id === selectedPreset.id)?.prompt !== selectedPreset.prompt && (
                              <button
                                type="button"
                                onClick={handleRestoreBuiltinPreset}
                                className="inline-flex items-center gap-1 text-app-muted hover:text-orange-500 font-bold uppercase tracking-widest transition-colors"
                                title="Restore built-in preset original text"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Restore</span>
                              </button>
                            )}
                          {!isBuiltinPreset(selectedPreset.id) && promptPresets.length > 1 && (
                            <button
                              type="button"
                              onClick={handleDeleteSelectedPreset}
                              className="inline-flex items-center gap-1 text-red-400 hover:text-red-500 font-bold uppercase tracking-widest transition-colors"
                              title="Delete custom preset"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-3 bg-app-bg/50 border border-app-border rounded-3xl px-5 py-4 focus-within:border-orange-500/50 transition-colors">
                      <MessageSquare className="w-4 h-4 text-orange-500 shrink-0 mt-1" />
                      <textarea 
                        rows={12}
                        value={activeProviderPrompt} 
                        onChange={(e) => handlePromptChange(e.target.value)}
                        className="bg-transparent w-full text-sm font-medium focus:outline-none resize-y min-h-[260px] leading-relaxed custom-scrollbar"
                        placeholder={`Define how Velo Coach responds when using ${providerDisplayName}...`}
                      />
                    </div>
                    <p className="text-[10px] text-app-muted font-medium ml-1">
                      Saved independently per AI provider and included in Config JSON backups. Edit any preset freely or save your own for specific local/cloud models.
                    </p>
                  </div>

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
                        Uses clean native macOS speech in VeloAnalytics Desktop (bypassing WebKit resampling) and pinned high-quality voices in Web browsers at natural 1.0x timing.
                      </p>
                    </div>
                  </div>

                  {/* Apple Intelligence & Siri Section */}
                  <div className="space-y-4 pt-4 border-t border-app-border/30">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-orange-500" />
                        <h3 className="text-[10px] font-bold uppercase tracking-widest text-app-text">Apple Intelligence & Siri (macOS)</h3>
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
                          <span>View Siri Setup & Shortcuts</span>
                        </button>
                        <span className="text-[10px] text-app-muted font-medium">
                          Works in Safari, Chrome & Tauri Desktop
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'garmin' && (
              <motion.div
                key="garmin"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-8"
              >
                {/* Header Information Card */}
                <div className="bg-app-card/50 border border-app-border rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Radio className="w-4 h-4 text-orange-500" />
                        <h3 className="text-sm font-bold tracking-tight">Garmin Connect Personal API</h3>
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 font-medium">Self-Service</span>
                      </div>
                      <p className="text-xs text-app-muted leading-relaxed">
                        Directly ingest cycling activities (.FIT) and wellness telemetry (Sleep &amp; overnight HRV) directly from your Garmin account.
                      </p>
                    </div>
                    <a
                      href="https://developer.garmin.com/gc-developer-program/personal/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest bg-app-bg border border-app-border text-app-muted hover:text-orange-500 hover:border-orange-500/30 transition-all shrink-0"
                    >
                      <span>Garmin Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Setup Instructions */}
                  <div className="bg-app-bg/50 border border-app-border/60 rounded-xl p-4 text-[11px] text-app-muted space-y-2">
                    <div className="font-bold uppercase tracking-wider text-[10px] text-app-text">How to get your Personal API Key:</div>
                    <ol className="list-decimal list-inside space-y-1 text-app-muted leading-relaxed">
                      <li>Log in to your account at <a href="https://connect.garmin.com" target="_blank" rel="noopener noreferrer" className="text-orange-400 underline hover:text-orange-300">connect.garmin.com</a>.</li>
                      <li>Navigate to the <span className="text-app-text font-medium">Personal API Key</span> settings page and select <span className="text-app-text font-medium">Create Key</span>.</li>
                      <li>Copy the generated key (Garmin only shows it once) and paste it below.</li>
                    </ol>
                  </div>
                </div>

                {/* API Key Input */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Personal API Key</label>
                    {garminApiKey && (
                      <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Key Saved Locally
                      </span>
                    )}
                  </div>

                  <div className="relative flex items-center">
                    <input
                      type={showGarminKey ? 'text' : 'password'}
                      value={garminApiKey}
                      onChange={(e) => handleSaveGarminApiKey(e.target.value)}
                      placeholder="Paste your Garmin Connect Personal API key here..."
                      className="w-full bg-app-bg/50 border border-app-border rounded-2xl px-5 py-3 pr-24 text-sm font-mono focus:outline-none focus:border-orange-500/50 transition-colors placeholder:text-app-muted/50"
                    />
                    <div className="absolute right-3 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowGarminKey(!showGarminKey)}
                        className="p-1.5 text-app-muted hover:text-app-text transition-colors"
                        title={showGarminKey ? 'Hide Key' : 'Reveal Key'}
                      >
                        {showGarminKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      {garminApiKey && (
                        <button
                          type="button"
                          onClick={() => handleSaveGarminApiKey('')}
                          className="p-1.5 text-app-muted hover:text-red-400 transition-colors"
                          title="Remove Key"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Test Connection Button & Result */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-app-card/30 border border-app-border rounded-2xl">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-app-text">Connection Diagnostic</div>
                    <div className="text-[11px] text-app-muted">Exchanges your key for a live JWT token to verify Garmin servers respond.</div>
                  </div>
                  <button
                    onClick={handleTestGarmin}
                    disabled={!garminApiKey || testStatus.isTesting}
                    className={cn(
                      "px-5 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 shrink-0",
                      !garminApiKey
                        ? "bg-app-bg border border-app-border text-app-muted opacity-50 cursor-not-allowed"
                        : "bg-orange-500 hover:bg-orange-600 text-black shadow-lg shadow-orange-500/20"
                    )}
                  >
                    {testStatus.isTesting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Testing Connection...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Test Connection</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Test Result Feedback */}
                {testStatus.message && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn(
                      "p-4 rounded-2xl border text-xs flex items-start gap-3",
                      testStatus.success
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                        : "bg-red-500/10 border-red-500/30 text-red-300"
                    )}
                  >
                    {testStatus.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <div className="font-bold">{testStatus.success ? 'Connected Successfully' : 'Authentication Error'}</div>
                      <div className="text-[11px] opacity-90">{testStatus.message}</div>
                    </div>
                  </motion.div>
                )}

                {/* Sync Scope Preferences */}
                <div className="space-y-4">
                  <div className="text-[10px] text-app-muted uppercase tracking-widest font-bold ml-1">Sync Preferences</div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Cycling Activities */}
                    <div className="flex items-center justify-between p-4 bg-app-card/30 border border-app-border rounded-2xl">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-app-text">Cycling Activities (.FIT)</div>
                        <div className="text-[10px] text-app-muted">Pull and parse raw .FIT ride files</div>
                      </div>
                      <button
                        onClick={() => handleUpdateGarminSettings({ syncActivities: !garminSettings.syncActivities })}
                        className={cn(
                          "w-10 h-5 rounded-full transition-all relative shrink-0",
                          garminSettings.syncActivities ? "bg-orange-500" : "bg-app-border"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow-sm",
                          garminSettings.syncActivities ? "left-5.5" : "left-0.5"
                        )} />
                      </button>
                    </div>

                    {/* Activity Limit */}
                    <div className="flex items-center justify-between p-4 bg-app-card/30 border border-app-border rounded-2xl">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-app-text">Activity Batch Limit</div>
                        <div className="text-[10px] text-app-muted">Max recent rides to inspect per sync</div>
                      </div>
                      <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border">
                        {[10, 20, 50].map((count) => (
                          <button
                            key={count}
                            onClick={() => handleUpdateGarminSettings({ activityLimit: count })}
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all",
                              (garminSettings.activityLimit || 20) === count
                                ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                                : "text-app-muted hover:text-app-text"
                            )}
                          >
                            {count}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Sleep Telemetry */}
                    <div className="flex items-center justify-between p-4 bg-app-card/30 border border-app-border rounded-2xl">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-app-text">Sleep Architecture</div>
                        <div className="text-[10px] text-app-muted">Sync sleep score, stages &amp; recovery</div>
                      </div>
                      <button
                        onClick={() => handleUpdateGarminSettings({ syncSleep: !garminSettings.syncSleep })}
                        className={cn(
                          "w-10 h-5 rounded-full transition-all relative shrink-0",
                          garminSettings.syncSleep ? "bg-orange-500" : "bg-app-border"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow-sm",
                          garminSettings.syncSleep ? "left-5.5" : "left-0.5"
                        )} />
                      </button>
                    </div>

                    {/* HRV Telemetry */}
                    <div className="flex items-center justify-between p-4 bg-app-card/30 border border-app-border rounded-2xl">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-app-text">Overnight HRV</div>
                        <div className="text-[10px] text-app-muted">Sync rMSSD and 7-day HRV baseline</div>
                      </div>
                      <button
                        onClick={() => handleUpdateGarminSettings({ syncHrv: !garminSettings.syncHrv })}
                        className={cn(
                          "w-10 h-5 rounded-full transition-all relative shrink-0",
                          garminSettings.syncHrv ? "bg-orange-500" : "bg-app-border"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow-sm",
                          garminSettings.syncHrv ? "left-5.5" : "left-0.5"
                        )} />
                      </button>
                    </div>

                    {/* Health Lookback Range */}
                    <div className="flex items-center justify-between p-4 bg-app-card/30 border border-app-border rounded-2xl">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-app-text">Health Lookback Window</div>
                        <div className="text-[10px] text-app-muted">Days of sleep &amp; HRV to download</div>
                      </div>
                      <div className="flex bg-app-bg/50 p-1 rounded-full border border-app-border">
                        {[7, 14, 30].map((days) => (
                          <button
                            key={days}
                            onClick={() => handleUpdateGarminSettings({ healthDaysBack: days })}
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all",
                              (garminSettings.healthDaysBack || 14) === days
                                ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                                : "text-app-muted hover:text-app-text"
                            )}
                          >
                            {days}D
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Auto Sync on Launch */}
                    <div className="flex items-center justify-between p-4 bg-app-card/30 border border-app-border rounded-2xl">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-app-text">Auto-Sync on Launch</div>
                        <div className="text-[10px] text-app-muted">Silently check for new rides on startup</div>
                      </div>
                      <button
                        onClick={() => handleUpdateGarminSettings({ autoSyncOnLaunch: !garminSettings.autoSyncOnLaunch })}
                        className={cn(
                          "w-10 h-5 rounded-full transition-all relative shrink-0",
                          garminSettings.autoSyncOnLaunch ? "bg-orange-500" : "bg-app-border"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow-sm",
                          garminSettings.autoSyncOnLaunch ? "left-5.5" : "left-0.5"
                        )} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Privacy Guarantee Note */}
                <div className="p-4 bg-app-bg/50 border border-app-border/80 rounded-2xl text-[11px] text-app-muted space-y-1">
                  <div className="font-bold text-app-text flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-orange-500" />
                    <span>Privacy &amp; Data Sovereignty</span>
                  </div>
                  <p className="leading-relaxed">
                    VeloAnalytics stores your Garmin API key and downloaded files strictly inside your local browser or desktop database. Nothing is proxied through external servers or third-party cloud services.
                  </p>
                </div>
              </motion.div>
            )}

            {activeTab === 'maintenance' && (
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
            )}

            {activeTab === 'platforms' && (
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
                    <span className={cn(
                      "text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border",
                      isMacOS
                        ? "bg-orange-500/10 text-orange-500 border-orange-500/20"
                        : "bg-app-bg/60 text-app-muted border-app-border"
                    )}>
                      {isMacOS ? 'Detected: macOS / Apple' : 'Detected: Cross-Platform (Windows / Linux / Web)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-app-muted leading-relaxed">
                    OS-specific bridges live here so the core VeloAnalytics interface stays clean and identical across macOS, Windows, Linux, and Web.
                  </p>
                </div>

                {/* Apple / macOS Ecosystem */}
                <div className={cn(
                  "space-y-6 bg-app-bg/30 border border-app-border rounded-3xl p-6 sm:p-8",
                  !isMacOS && "opacity-80"
                )}>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-orange-500/10 flex items-center justify-center shrink-0">
                        <Command className="w-5 h-5 text-orange-500" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold tracking-tight text-app-text">Apple &amp; macOS Ecosystem</h3>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-orange-500/80">
                          {isMacOS ? 'Siri • Spotlight • Apple FM • oMLX • Native TTS' : 'macOS-only integrations (inactive on Windows/Linux)'}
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
                          Export live recovery JSON snapshots for macOS Shortcuts.app or configure native Xcode AppIntents in <code className="font-mono text-app-text">/native-macos</code>.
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

                    {/* Native macOS TTS */}
                    <div className="bg-app-card/50 border border-app-border/50 rounded-2xl p-5 space-y-1">
                      <span className="text-xs font-bold text-app-text">Native macOS Speech Synthesis</span>
                      <p className="text-[10px] text-app-muted leading-relaxed">
                        When running inside the macOS Tauri desktop app, Velo Coach prioritizes native macOS voices automatically and falls back seamlessly to Web Speech on Windows, Linux, and browsers.
                      </p>
                    </div>
                  </div>
                </div>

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
