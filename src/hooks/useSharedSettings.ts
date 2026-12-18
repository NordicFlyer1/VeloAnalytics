import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ZoneDefinition,
  RidingPosition,
  SurfaceType,
  Equipment,
  AISettings,
  SleepMetric,
  HRVMetric,
  PmcIncludedSports,
  MultisportThresholds,
  StrengthTemplate,
} from '../types';
import {
  DEFAULT_PMC_INCLUDED_SPORTS,
  DEFAULT_MULTISPORT_THRESHOLDS,
  DEFAULT_STRENGTH_TEMPLATES,
} from '../services/sportUtils';
import { DEFAULT_POWER_ZONES, DEFAULT_HR_ZONES } from '../services/metrics';
import { formatLocalDate, getBufferFingerprint, getActivitySignature } from '../lib/utils';
import { saveAs } from '../lib/fileSystem';
import { zipSync } from 'fflate';
import {
  getAllStoredFitFiles,
  getAllIndexedDbRows,
  extractStoredFileBytes,
  saveActivityData,
  ensureActivityFilename,
} from '../services/storage';
import { downloadActivityFit } from '../services/garmin/garminActivities';
import { 
  getGarminApiKey, 
  setGarminApiKey, 
  getGarminSettings, 
  saveGarminSettings 
} from '../services/garmin/garminAuth';
import {
  CLOUD_SENIOR_COACH_PROMPT,
  DEFAULT_MULTISPORT_COACHING_CONTEXT,
  DEFAULT_PROMPT_PRESETS,
  buildDefaultActivePresets,
  buildDefaultProviderPrompts,
  getDefaultPresetIdForProvider,
  getDefaultPromptForProvider,
  isUnmodifiedLegacyFactoryPrompt
} from '../services/promptPresets';

const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'gemini',
  geminiApiKey: import.meta.env.VITE_GEMINI_API_KEY || '',
  geminiModel: 'gemini-3.8-flash',
  openaiApiKey: import.meta.env.VITE_OPENAI_API_KEY || '',
  openaiModel: 'gpt-4o',
  anthropicApiKey: import.meta.env.VITE_ANTHROPIC_API_KEY || '',
  anthropicModel: import.meta.env.CLAUDE_MODEL || 'claude-3-5-sonnet-20240620',
  groqApiKey: import.meta.env.VITE_GROQ_API_KEY || '',
  groqModel: 'llama-3.3-70b-versatile',
  ollamaUrl: 'http://127.0.0.1:11434',
  ollamaModel: 'gemma3:4b',
  lmStudioUrl: 'http://127.0.0.1:1234',
  lmStudioModel: 'phi-4-mini-instruct',
  omlxUrl: 'http://127.0.0.1:8000',
  omlxModel: 'mlx-community/gemma-3-4b-it-4bit',
  omlxApiKey: '',
  appleFmUrl: 'http://127.0.0.1:1976',
  appleFmModel: 'system',
  systemPrompt: CLOUD_SENIOR_COACH_PROMPT,
  providerPrompts: buildDefaultProviderPrompts(),
  promptPresets: DEFAULT_PROMPT_PRESETS,
  activePresetByProvider: buildDefaultActivePresets(),
  wellnessContextDays: 7,
  useExperimentalReadiness: false,
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
  openWeatherMapApiKey: import.meta.env.VITE_OPENWEATHERMAP_API_KEY || '',
  autoSpeakResponses: false,
  voiceRate: 1.0,
  preferredVoiceURI: '',
  multisportCoaching: DEFAULT_MULTISPORT_COACHING_CONTEXT
};

function normalizeAiSettings(parsed: any): AISettings {
  if (!parsed || typeof parsed !== 'object') {
    return DEFAULT_AI_SETTINGS;
  }

  // Migration: split localUrl/localModel into ollama/lmStudio fields if they exist from old version
  if (parsed.localUrl && !parsed.ollamaUrl) {
    parsed.ollamaUrl = parsed.localUrl;
    parsed.lmStudioUrl = parsed.localUrl;
  }
  if (parsed.localModel && !parsed.ollamaModel) {
    parsed.ollamaModel = parsed.localModel;
    parsed.lmStudioModel = parsed.localModel;
  }

  // Merge with defaults to ensure environment waterfall works if field is empty string
  const merged: AISettings = { ...DEFAULT_AI_SETTINGS, ...parsed };

  // Migrate to modern gemini-3.8-flash if model was unset or set to older previews
  if (parsed.geminiModel === 'gemini-1.5-pro' || parsed.geminiModel === 'gemini-3-flash-preview' || !parsed.geminiModel) {
    merged.geminiModel = 'gemini-3.8-flash';
  }

  // Migrate legacy 1.05 speech rate default to natural 1.0 to prevent WKWebView time-stretch reverb
  if (parsed.voiceRate === undefined || parsed.voiceRate === 1.05) {
    merged.voiceRate = 1.0;
  }

  // Secondary fallback check: if saved value is an empty string but env has a value, use env
  if (!parsed.geminiApiKey && DEFAULT_AI_SETTINGS.geminiApiKey) merged.geminiApiKey = DEFAULT_AI_SETTINGS.geminiApiKey;
  if (!parsed.openaiApiKey && DEFAULT_AI_SETTINGS.openaiApiKey) merged.openaiApiKey = DEFAULT_AI_SETTINGS.openaiApiKey;
  if (!parsed.anthropicApiKey && DEFAULT_AI_SETTINGS.anthropicApiKey) merged.anthropicApiKey = DEFAULT_AI_SETTINGS.anthropicApiKey;
  if (!parsed.groqApiKey && DEFAULT_AI_SETTINGS.groqApiKey) merged.groqApiKey = DEFAULT_AI_SETTINGS.groqApiKey;
  if (!parsed.googleMapsApiKey && DEFAULT_AI_SETTINGS.googleMapsApiKey) merged.googleMapsApiKey = DEFAULT_AI_SETTINGS.googleMapsApiKey;
  if (!parsed.openWeatherMapApiKey && DEFAULT_AI_SETTINGS.openWeatherMapApiKey) merged.openWeatherMapApiKey = DEFAULT_AI_SETTINGS.openWeatherMapApiKey;

  const defaultProviderPrompts = buildDefaultProviderPrompts();
  const defaultActivePresets = buildDefaultActivePresets();

  const nextProviderPrompts: Record<string, string> = {
    ...defaultProviderPrompts,
    ...(parsed.providerPrompts && typeof parsed.providerPrompts === 'object' ? parsed.providerPrompts : {})
  };

  // Upgrade unmodified earlier factory provider prompts to Step 4 multisport/strength prompts
  for (const [prov, text] of Object.entries(nextProviderPrompts)) {
    if (isUnmodifiedLegacyFactoryPrompt(text)) {
      nextProviderPrompts[prov] = (defaultProviderPrompts as Record<string, string>)[prov] || getDefaultPromptForProvider(prov as any);
    }
  }

  const nextActivePresets = {
    ...defaultActivePresets,
    ...(parsed.activePresetByProvider && typeof parsed.activePresetByProvider === 'object' ? parsed.activePresetByProvider : {})
  };

  // Preserve custom legacy systemPrompt on initial migration to per-provider prompts
  if (!parsed.providerPrompts && typeof parsed.systemPrompt === 'string') {
    const trimmedSaved = parsed.systemPrompt.trim();
    if (trimmedSaved.length > 0 && !isUnmodifiedLegacyFactoryPrompt(trimmedSaved)) {
      nextProviderPrompts[merged.provider] = parsed.systemPrompt;
      nextActivePresets[merged.provider] = 'custom';
    }
  }

  merged.providerPrompts = nextProviderPrompts as AISettings['providerPrompts'];
  merged.activePresetByProvider = nextActivePresets;
  merged.promptPresets =
    Array.isArray(parsed.promptPresets) && parsed.promptPresets.length > 0
      ? parsed.promptPresets.map((preset: any) => {
          const factoryMatch = DEFAULT_PROMPT_PRESETS.find((f) => f.id === preset?.id);
          if (factoryMatch && isUnmodifiedLegacyFactoryPrompt(preset?.prompt)) {
            return { ...factoryMatch };
          }
          return preset;
        })
      : DEFAULT_PROMPT_PRESETS;
  merged.systemPrompt =
    nextProviderPrompts[merged.provider] || getDefaultPromptForProvider(merged.provider);

  if (!merged.activePresetByProvider[merged.provider]) {
    merged.activePresetByProvider[merged.provider] = getDefaultPresetIdForProvider(merged.provider);
  }

  const rawCoaching = parsed.multisportCoaching;
  merged.multisportCoaching = {
    primarySports:
      Array.isArray(rawCoaching?.primarySports) && rawCoaching.primarySports.length > 0
        ? rawCoaching.primarySports
        : DEFAULT_MULTISPORT_COACHING_CONTEXT.primarySports,
    strengthGoal: rawCoaching?.strengthGoal || DEFAULT_MULTISPORT_COACHING_CONTEXT.strengthGoal,
    trainingPhase: rawCoaching?.trainingPhase || DEFAULT_MULTISPORT_COACHING_CONTEXT.trainingPhase,
    athleteNotes: typeof rawCoaching?.athleteNotes === 'string' ? rawCoaching.athleteNotes : '',
  };

  return merged;
}

export function useSharedSettings() {
  const [cp, setCP] = useState(() => {
    const saved = localStorage.getItem('veloanalytics_cp');
    const parsed = saved ? parseInt(saved) : 250;
    // Migration: If the value is the old default 125, update it to 250
    if (parsed === 125) return 250;
    return isNaN(parsed) ? 250 : parsed;
  });

  const [autoUpdateCP, setAutoUpdateCP] = useState(() => {
    const saved = localStorage.getItem('veloanalytics_autoupdate_cp');
    return saved ? saved === 'true' : true;
  });

  const [manualCP, setManualCP] = useState<number | null>(() => {
    const saved = localStorage.getItem('veloanalytics_manual_cp');
    return saved ? parseInt(saved) : null;
  });

  const [manualWPrime, setManualWPrime] = useState<number | null>(() => {
    const saved = localStorage.getItem('veloanalytics_manual_wprime');
    return saved ? parseInt(saved) : null;
  });

  const [userWeight, setUserWeight] = useState<number | null>(() => {
    const saved = localStorage.getItem('veloanalytics_user_weight');
    return saved ? parseFloat(saved) : null;
  });

  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>(() => {
    const saved = localStorage.getItem('veloanalytics_weight_unit');
    return (saved === 'kg' || saved === 'lbs') ? saved : 'kg';
  });

  const [enableVirtualPower, setEnableVirtualPower] = useState<boolean>(() => {
    const saved = localStorage.getItem('veloanalytics_virtual_power');
    return saved ? saved === 'true' : false;
  });

  // Multiple Equipment Profiles
  const [equipment, setEquipment] = useState<Equipment[]>(() => {
    const saved = localStorage.getItem('veloanalytics_equipment');
    if (saved) return JSON.parse(saved);

    // Migration from old single settings if available
    const oldWeight = localStorage.getItem('veloanalytics_bike_weight');
    const oldPos = localStorage.getItem('veloanalytics_riding_position');
    const oldSurf = localStorage.getItem('veloanalytics_surface_type');

    return [{
      id: 'default-bike',
      name: 'Default Bike',
      bikeWeight: oldWeight ? parseFloat(oldWeight) : 9,
      startingMileage: 0,
      ridingPosition: (oldPos === 'tops' || oldPos === 'hoods' || oldPos === 'drops') ? oldPos : 'hoods' as RidingPosition,
      surfaceType: (oldSurf === 'road' || oldSurf === 'gravel' || oldSurf === 'mtb') ? oldSurf : 'road' as SurfaceType,
      isDefault: true,
      color: '#f97316'
    }];
  });

  const [activeBikeId, setActiveBikeId] = useState<string>(() => {
    const saved = localStorage.getItem('veloanalytics_active_bike_id');
    return saved || 'default-bike';
  });

  const activeBike = equipment.find(e => e.id === activeBikeId) || equipment.find(e => e.isDefault) || equipment[0];

  const [maxHR, setMaxHR] = useState(() => {
    const saved = localStorage.getItem('veloanalytics_max_hr');
    const parsed = saved ? parseInt(saved) : 190;
    return isNaN(parsed) || parsed <= 0 ? 190 : parsed;
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('veloanalytics_theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [smoothingWindow, setSmoothingWindow] = useState<number>(() => {
    const saved = localStorage.getItem('veloanalytics_smoothing');
    return saved ? parseInt(saved) : 1;
  });

  const [cpMode, setCpMode] = useState<'manual' | 'estimated'>(() => {
    const saved = localStorage.getItem('veloanalytics_cp_mode');
    return (saved === 'manual' || saved === 'estimated') ? saved : 'estimated';
  });

  const [powerZoneDefinitions, setPowerZoneDefinitions] = useState<ZoneDefinition[]>(() => {
    const saved = localStorage.getItem('veloanalytics_power_zones');
    return saved ? JSON.parse(saved) : DEFAULT_POWER_ZONES;
  });

  const [hrZoneDefinitions, setHrZoneDefinitions] = useState<ZoneDefinition[]>(() => {
    const saved = localStorage.getItem('veloanalytics_hr_zones');
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {
      console.error('Failed to parse HR zones:', e);
    }
    return DEFAULT_HR_ZONES;
  });

  const [sleepHistory, setSleepHistory] = useState<SleepMetric[]>(() => {
    const saved = localStorage.getItem('veloanalytics_sleep_history');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [hrvHistory, setHrvHistory] = useState<HRVMetric[]>(() => {
    const saved = localStorage.getItem('veloanalytics_hrv_history');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [aiSettings, setAiSettings] = useState<AISettings>(() => {
    const saved = localStorage.getItem('veloanalytics_ai_settings');
    if (!saved) return DEFAULT_AI_SETTINGS;

    try {
      const parsed = JSON.parse(saved);
      return normalizeAiSettings(parsed);
    } catch (e) {
      return DEFAULT_AI_SETTINGS;
    }
  });

  const [pmcIncludedSports, setPmcIncludedSports] = useState<PmcIncludedSports>(() => {
    const saved = localStorage.getItem('veloanalytics_pmc_included_sports');
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object'
        ? { ...DEFAULT_PMC_INCLUDED_SPORTS, ...parsed }
        : DEFAULT_PMC_INCLUDED_SPORTS;
    } catch {
      return DEFAULT_PMC_INCLUDED_SPORTS;
    }
  });

  const [multisportThresholds, setMultisportThresholds] = useState<MultisportThresholds>(() => {
    const saved = localStorage.getItem('veloanalytics_multisport_thresholds');
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object'
        ? { ...DEFAULT_MULTISPORT_THRESHOLDS, ...parsed }
        : DEFAULT_MULTISPORT_THRESHOLDS;
    } catch {
      return DEFAULT_MULTISPORT_THRESHOLDS;
    }
  });

  const [strengthTemplates, setStrengthTemplates] = useState<StrengthTemplate[]>(() => {
    const saved = localStorage.getItem('veloanalytics_strength_templates');
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_STRENGTH_TEMPLATES;
    } catch {
      return DEFAULT_STRENGTH_TEMPLATES;
    }
  });

  /**
   * Builds the core configuration payload containing all settings, thresholds,
   * equipment profiles, AI keys, and Garmin Connect secrets.
   */
  const buildConfigPayload = () => ({
    application: 'VeloAnalytics',
    version: '2.2.0',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    cp,
    autoUpdateCP,
    manualCP,
    manualWPrime,
    userWeight,
    weightUnit,
    enableVirtualPower,
    equipment,
    activeBikeId,
    maxHR,
    theme,
    smoothingWindow,
    cpMode,
    powerZoneDefinitions,
    hrZoneDefinitions,
    aiSettings,
    sleepHistory,
    hrvHistory,
    pmcIncludedSports,
    multisportThresholds,
    strengthTemplates,
    garminApiKey: getGarminApiKey(),
    garminSettings: getGarminSettings()
  });

  const buildConfigPayloadRef = useRef(buildConfigPayload);
  buildConfigPayloadRef.current = buildConfigPayload;

  /**
   * Export Settings (Config Bundle)
   * Serializes user settings, API keys, and Garmin secrets into a lightweight JSON file.
   */
  const exportSettings = useCallback(async () => {
    const config = {
      ...buildConfigPayloadRef.current(),
      backupType: 'config_bundle'
    };

    const content = JSON.stringify(config, null, 2);
    const filename = `veloanalytics_config_backup_${formatLocalDate(new Date())}.json`;

    await saveAs(content, filename, {
      description: 'VeloAnalytics Config',
      accept: { 'application/json': ['.json'] }
    });
  }, []);

  /**
   * Export All .FIT Files as a ZIP Archive
   * Extracts every original .FIT/.CSV file stored in IndexedDB (and backfills any
   * missing Garmin-synced activities when credentials are present), compresses them
   * in memory with fflate, and triggers a download of veloanalytics_fit_archive_YYYY-MM-DD.zip.
   */
  const exportFitArchiveZip = useCallback(async (): Promise<{
    count: number;
    missingCount?: number;
    backfilledCount?: number;
  }> => {
    const storedFiles = await getAllStoredFitFiles();
    const allRows = await getAllIndexedDbRows();

    const zipFiles: Record<string, Uint8Array> = {};
    const usedNames = new Set<string>();
    const seenContentHashes = new Set<string>();
    const coveredSignatures = new Set<string>();
    const seenGarminIds = new Set<number>();

    const rowMap = new Map<string, any>();
    for (const row of allRows) {
      rowMap.set(row.id, row.data);
    }

    const addFileToZip = (rawName: string, bytes: Uint8Array) => {
      const hash = getBufferFingerprint(bytes);
      if (seenContentHashes.has(hash)) {
        return false;
      }
      seenContentHashes.add(hash);

      let name = ensureActivityFilename(rawName, '.fit');
      if (usedNames.has(name)) {
        const extIndex = name.lastIndexOf('.');
        const base = extIndex !== -1 ? name.substring(0, extIndex) : name;
        const ext = extIndex !== -1 ? name.substring(extIndex) : '';
        let counter = 2;
        while (usedNames.has(`${base}_${counter}${ext}`)) {
          counter++;
        }
        name = `${base}_${counter}${ext}`;
      }
      usedNames.add(name);
      zipFiles[name] = bytes;
      return true;
    };

    for (const item of storedFiles) {
      const bytes = item.bytes;
      if (!bytes || bytes.byteLength === 0) continue;

      addFileToZip(item.fileName, bytes);

      const rowData = rowMap.get(item.id);
      const rowSig = getActivitySignature({
        fullSummary: rowData?.fullSummary,
        duration: rowData?.fullSummary?.duration,
        distance: rowData?.fullSummary?.distance,
        originalFileName: item.fileName,
        garminActivityId: rowData?.garminActivityId,
      });
      coveredSignatures.add(rowSig);

      if (typeof rowData?.garminActivityId === 'number') {
        seenGarminIds.add(rowData.garminActivityId);
      }
      const nameGarminMatch = item.fileName.match(/_(\d{8,15})\.fit$/i);
      if (nameGarminMatch) {
        seenGarminIds.add(Number(nameGarminMatch[1]));
      }
    }

    let localHistory: any[] = [];
    try {
      const raw = localStorage.getItem('veloanalytics_history');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) localHistory = parsed;
      }
    } catch {
      localHistory = [];
    }

    const garminKey = getGarminApiKey();
    let backfilledCount = 0;
    let missingCount = 0;

    for (const h of localHistory) {
      if (!h || h.source === 'manual') continue;

      const rowData = rowMap.get(h.id);
      const existingBytes = rowData ? await extractStoredFileBytes(rowData) : null;
      if (existingBytes && existingBytes.byteLength > 0) continue;

      const sig = getActivitySignature(h);
      if (coveredSignatures.has(sig)) continue;

      const nameMatch = (h.originalFileName || rowData?.originalFileName || '').match(/_(\d{8,15})\.fit$/i);
      const gId: number | undefined =
        (typeof h.garminActivityId === 'number' && Number.isFinite(h.garminActivityId) ? h.garminActivityId : undefined) ??
        (typeof rowData?.garminActivityId === 'number' && Number.isFinite(rowData.garminActivityId) ? rowData.garminActivityId : undefined) ??
        (nameMatch ? Number(nameMatch[1]) : undefined);

      if (gId && seenGarminIds.has(gId)) continue;

      if (gId && garminKey) {
        try {
          const { buffer } = await downloadActivityFit(gId);
          const bytes = new Uint8Array(buffer);
          if (bytes.byteLength > 0) {
            const rawFileName =
              h.originalFileName ||
              rowData?.originalFileName ||
              (h.name ? `${h.name}_${gId}.fit` : `Garmin_Activity_${gId}.fit`);
            const safeName = ensureActivityFilename(rawFileName, '.fit');

            await saveActivityData(h.id, {
              ...(rowData || {}),
              fullSummary: rowData?.fullSummary || h.fullSummary,
              originalFileBytes: buffer,
              originalFile: new Blob([buffer], { type: 'application/octet-stream' }),
              originalFileName: safeName,
              originalFileType: 'application/octet-stream',
              garminActivityId: gId,
            });

            addFileToZip(safeName, bytes);
            coveredSignatures.add(sig);
            seenGarminIds.add(gId);
            backfilledCount++;
            continue;
          }
        } catch (err) {
          console.warn(`[Archive] Could not backfill Garmin activity ${gId}:`, err);
        }
      }

      missingCount++;
    }

    const uniqueCount = Object.keys(zipFiles).length;
    if (uniqueCount === 0) {
      throw new Error(
        missingCount > 0
          ? `No .FIT files stored locally (${missingCount} historical activities have no raw file cached).`
          : 'No .FIT files found in storage to export.'
      );
    }

    const zippedUint8 = zipSync(zipFiles, { level: 6 });
    const blob = new Blob([zippedUint8], { type: 'application/zip' });
    const filename = `veloanalytics_fit_archive_${formatLocalDate(new Date())}.zip`;

    await saveAs(blob, filename, {
      description: 'VeloAnalytics FIT Files Archive',
      accept: { 'application/zip': ['.zip'] }
    });

    return { count: uniqueCount, missingCount, backfilledCount };
  }, []);

  /**
   * Export Full Archive (Legacy JSON Archive)
   * Serializes configuration plus stripped summary records.
   */
  const exportFullArchive = useCallback(async (historyData?: any[]) => {
    let resolvedHistory = historyData;
    if (!resolvedHistory) {
      try {
        const raw = localStorage.getItem('veloanalytics_history');
        if (raw) resolvedHistory = JSON.parse(raw);
      } catch {
        resolvedHistory = [];
      }
    }

    const archive = {
      ...buildConfigPayloadRef.current(),
      backupType: 'full_vault_archive',
      history: resolvedHistory || []
    };

    const content = JSON.stringify(archive, null, 2);
    const filename = `veloanalytics_vault_archive_${formatLocalDate(new Date())}.json`;

    await saveAs(content, filename, {
      description: 'VeloAnalytics Full Archive',
      accept: { 'application/json': ['.json'] }
    });
  }, []);

  /**
   * Import Settings (Universal Restore)
   * Parses either a Config Bundle or a Full Vault Archive, restores application state,
   * Garmin secrets, and activity history to localStorage, then triggers a clean reload.
   */
  const importSettings = useCallback((json: string) => {
    try {
      const config = JSON.parse(json);
      
      if (config.cp !== undefined) setCP(config.cp);
      if (config.autoUpdateCP !== undefined) setAutoUpdateCP(config.autoUpdateCP);
      if (config.manualCP !== undefined) setManualCP(config.manualCP);
      if (config.manualWPrime !== undefined) setManualWPrime(config.manualWPrime);
      if (config.userWeight !== undefined) setUserWeight(config.userWeight);
      if (config.weightUnit !== undefined) setWeightUnit(config.weightUnit);
      if (config.enableVirtualPower !== undefined) setEnableVirtualPower(config.enableVirtualPower);
      if (config.equipment !== undefined) setEquipment(config.equipment);
      if (config.activeBikeId !== undefined) setActiveBikeId(config.activeBikeId);
      if (config.maxHR !== undefined) setMaxHR(config.maxHR);
      if (config.theme !== undefined) setTheme(config.theme);
      if (config.smoothingWindow !== undefined) setSmoothingWindow(config.smoothingWindow);
      if (config.cpMode !== undefined) setCpMode(config.cpMode);
      if (config.powerZoneDefinitions !== undefined) setPowerZoneDefinitions(config.powerZoneDefinitions);
      if (config.hrZoneDefinitions !== undefined) setHrZoneDefinitions(config.hrZoneDefinitions);
      if (config.aiSettings !== undefined) setAiSettings(normalizeAiSettings(config.aiSettings));
      if (config.sleepHistory !== undefined) setSleepHistory(config.sleepHistory);
      if (config.hrvHistory !== undefined) setHrvHistory(config.hrvHistory);
      if (config.pmcIncludedSports !== undefined) setPmcIncludedSports({ ...DEFAULT_PMC_INCLUDED_SPORTS, ...config.pmcIncludedSports });
      if (config.multisportThresholds !== undefined) setMultisportThresholds({ ...DEFAULT_MULTISPORT_THRESHOLDS, ...config.multisportThresholds });
      if (config.strengthTemplates !== undefined) setStrengthTemplates(config.strengthTemplates);
      
      // Restore Garmin Connect API Key and sync preferences
      if (config.garminApiKey !== undefined) {
        setGarminApiKey(config.garminApiKey);
      }
      if (config.garminSettings !== undefined) {
        saveGarminSettings(config.garminSettings);
      }
      
      // Full data restoration (if provided in Full Vault Archive)
      if (config.history) localStorage.setItem('veloanalytics_history', JSON.stringify(config.history));
      if (config.metrics) localStorage.setItem('veloanalytics_metrics_snapshots', JSON.stringify(config.metrics));
      
      // Reload page to ensure all hooks/states across the app pick up the new localStorage contents
      window.location.reload();
      return true;
    } catch (e) {
      console.error('Import failed:', e);
      return false;
    }
  }, []);

  // Sync to localStorage
  useEffect(() => { localStorage.setItem('veloanalytics_cp', cp.toString()); }, [cp]);
  useEffect(() => { localStorage.setItem('veloanalytics_autoupdate_cp', autoUpdateCP.toString()); }, [autoUpdateCP]);
  useEffect(() => {
    if (manualCP !== null) localStorage.setItem('veloanalytics_manual_cp', manualCP.toString());
    else localStorage.removeItem('veloanalytics_manual_cp');
  }, [manualCP]);
  useEffect(() => {
    if (manualWPrime !== null) localStorage.setItem('veloanalytics_manual_wprime', manualWPrime.toString());
    else localStorage.removeItem('veloanalytics_manual_wprime');
  }, [manualWPrime]);
  useEffect(() => {
    if (userWeight !== null) localStorage.setItem('veloanalytics_user_weight', userWeight.toString());
    else localStorage.removeItem('veloanalytics_user_weight');
  }, [userWeight]);
  useEffect(() => { localStorage.setItem('veloanalytics_weight_unit', weightUnit); }, [weightUnit]);
  useEffect(() => { localStorage.setItem('veloanalytics_virtual_power', enableVirtualPower.toString()); }, [enableVirtualPower]);
  useEffect(() => { localStorage.setItem('veloanalytics_equipment', JSON.stringify(equipment)); }, [equipment]);
  useEffect(() => { localStorage.setItem('veloanalytics_active_bike_id', activeBikeId); }, [activeBikeId]);
  useEffect(() => { localStorage.setItem('veloanalytics_max_hr', maxHR.toString()); }, [maxHR]);
  useEffect(() => { localStorage.setItem('veloanalytics_smoothing', smoothingWindow.toString()); }, [smoothingWindow]);
  useEffect(() => { localStorage.setItem('veloanalytics_cp_mode', cpMode); }, [cpMode]);
  useEffect(() => { localStorage.setItem('veloanalytics_power_zones', JSON.stringify(powerZoneDefinitions)); }, [powerZoneDefinitions]);
  useEffect(() => { localStorage.setItem('veloanalytics_hr_zones', JSON.stringify(hrZoneDefinitions)); }, [hrZoneDefinitions]);
  useEffect(() => { localStorage.setItem('veloanalytics_ai_settings', JSON.stringify(aiSettings)); }, [aiSettings]);
  useEffect(() => { localStorage.setItem('veloanalytics_sleep_history', JSON.stringify(sleepHistory)); }, [sleepHistory]);
  useEffect(() => { localStorage.setItem('veloanalytics_hrv_history', JSON.stringify(hrvHistory)); }, [hrvHistory]);
  useEffect(() => { localStorage.setItem('veloanalytics_pmc_included_sports', JSON.stringify(pmcIncludedSports)); }, [pmcIncludedSports]);
  useEffect(() => { localStorage.setItem('veloanalytics_multisport_thresholds', JSON.stringify(multisportThresholds)); }, [multisportThresholds]);
  useEffect(() => { localStorage.setItem('veloanalytics_strength_templates', JSON.stringify(strengthTemplates)); }, [strengthTemplates]);
  
  useEffect(() => {
    localStorage.setItem('veloanalytics_theme', theme);
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme(prev => prev === 'light' ? 'dark' : 'light'), []);

  const updateAiSettings = useCallback((updates: Partial<AISettings>) => {
    setAiSettings(prev => {
      const next: AISettings = { ...prev, ...updates };
      const targetProvider = next.provider;
      const mergedProviderPrompts = {
        ...buildDefaultProviderPrompts(),
        ...(prev.providerPrompts || {}),
        ...(updates.providerPrompts || {})
      };

      if (updates.provider && updates.systemPrompt === undefined && updates.providerPrompts === undefined) {
        next.systemPrompt = mergedProviderPrompts[targetProvider] || getDefaultPromptForProvider(targetProvider);
      } else if (updates.systemPrompt !== undefined && updates.providerPrompts === undefined) {
        mergedProviderPrompts[targetProvider] = updates.systemPrompt;
      } else if (updates.providerPrompts && updates.systemPrompt === undefined) {
        next.systemPrompt = mergedProviderPrompts[targetProvider] || next.systemPrompt;
      }

      next.providerPrompts = mergedProviderPrompts;
      return next;
    });
  }, []);

  const addBike = useCallback((bike: Omit<Equipment, 'id'>) => {
    const id = `bike-${Date.now()}`;
    setEquipment(prev => [...prev, { ...bike, id }]);
  }, []);

  const updateBike = useCallback((id: string, updates: Partial<Equipment>) => {
    setEquipment(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  }, []);

  const removeBike = useCallback((id: string) => {
    setEquipment(prev => {
      if (prev.length <= 1) return prev; // Must have at least one
      const filtered = prev.filter(e => e.id !== id);
      setActiveBikeId(currentId => currentId === id ? filtered[0].id : currentId);
      return filtered;
    });
  }, []);

  // Legacy compatibility for components using single fields
  // In a real app we'd refactor them to use activeBike
  const bikeWeight = activeBike?.bikeWeight || 9;
  const ridingPosition = activeBike?.ridingPosition || 'hoods';
  const surfaceType = activeBike?.surfaceType || 'road';

  return useMemo(() => ({
    cp, setCP,
    autoUpdateCP, setAutoUpdateCP,
    manualCP, setManualCP,
    manualWPrime, setManualWPrime,
    userWeight, setUserWeight,
    weightUnit, setWeightUnit,
    equipment, setEquipment, addBike, updateBike, removeBike,
    activeBikeId, setActiveBikeId,
    activeBike,
    bikeWeight, // compatibility
    ridingPosition, // compatibility
    surfaceType, // compatibility
    enableVirtualPower, setEnableVirtualPower,
    maxHR, setMaxHR,
    theme, setTheme, toggleTheme,
    smoothingWindow, setSmoothingWindow,
    cpMode, setCpMode,
    powerZoneDefinitions, setPowerZoneDefinitions,
    hrZoneDefinitions, setHrZoneDefinitions,
    sleepHistory, setSleepHistory,
    hrvHistory, setHrvHistory,
    pmcIncludedSports, setPmcIncludedSports,
    multisportThresholds, setMultisportThresholds,
    strengthTemplates, setStrengthTemplates,
    aiSettings, updateAiSettings,
    exportSettings, exportFitArchiveZip, exportFullArchive, importSettings
  }), [
    cp,
    autoUpdateCP,
    manualCP,
    manualWPrime,
    userWeight,
    weightUnit,
    equipment,
    addBike,
    updateBike,
    removeBike,
    activeBikeId,
    activeBike,
    bikeWeight,
    ridingPosition,
    surfaceType,
    enableVirtualPower,
    maxHR,
    theme,
    toggleTheme,
    smoothingWindow,
    cpMode,
    powerZoneDefinitions,
    hrZoneDefinitions,
    sleepHistory,
    hrvHistory,
    pmcIncludedSports,
    multisportThresholds,
    strengthTemplates,
    aiSettings,
    updateAiSettings,
    exportSettings,
    exportFitArchiveZip,
    exportFullArchive,
    importSettings
  ]);
}
