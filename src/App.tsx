import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LayoutList, Loader2, RefreshCw, Upload, CheckCircle2, Play, Pause, AlertCircle } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

import { cn } from './lib/utils';
import { METRIC_COLORS } from './constants/metricColors';

import { Header } from './components/layout/Header';
import { MetricAnalysis } from './components/analysis/MetricAnalysis';
import { ActivityDetails } from './components/analysis/ActivityDetails';
import { WPrimeAnalysis } from './components/analysis/WPrimeAnalysis';
import { PowerCurveAnalysis } from './components/analysis/PowerCurveAnalysis';
import { SessionBiomechanicsCard } from './components/analysis/SessionBiomechanicsCard';
import { ZonesAnalysis } from './components/analysis/ZonesAnalysis';
import { LapBreakdown } from './components/analysis/LapBreakdown';
import { PmcAnalysis } from './components/analysis/PmcAnalysis';
import { VolumeTrendsAnalysis } from './components/analysis/VolumeTrendsAnalysis';
import { EfficiencyTrendsAnalysis } from './components/analysis/EfficiencyTrendsAnalysis';
import { TimeInZoneTrendsAnalysis } from './components/analysis/TimeInZoneTrendsAnalysis';
import { TrainingLoadAnalysis } from './components/analysis/TrainingLoadAnalysis';
import { SleepAnalysis } from './components/analysis/recovery/SleepAnalysis';
import { RecoveryAnalysis } from './components/analysis/recovery/RecoveryAnalysis';
import { HealthAnalysis } from './components/analysis/recovery/HealthAnalysis';
import { CyclingDynamicsSection } from './components/analysis/CyclingDynamicsSection';
import { CyclingDynamicsCharts } from './components/analysis/CyclingDynamicsCharts';
import { StrengthAnalysisSection } from './components/analysis/StrengthAnalysisSection';
import { SwimAnalysisSection } from './components/analysis/SwimAnalysisSection';
import { AboutModal } from './components/modals/AboutModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { GarminSyncModal } from './components/modals/GarminSyncModal';
import { QuickLogModal } from './components/modals/QuickLogModal';
import { getGarminSettings, saveGarminSettings } from './services/garmin/garminAuth';
import { syncGarminActivities } from './services/garmin/garminActivities';
import { syncGarminHealth } from './services/garmin/garminHealth';
import { UploadView } from './components/views/UploadView';
import { EmptyHistoryView } from './components/views/EmptyHistoryView';
import { SectionHeader } from './components/ui/SectionHeader';
import { SummaryCards } from './components/analysis/SummaryCards';
import { MorningBriefingCard } from './components/analysis/MorningBriefingCard';
import { HistorySidebar } from './components/layout/HistorySidebar';
import { IntelligenceDrawer } from './components/analysis/IntelligenceDrawer';
import { useMediaQuery, usePanelPin } from './components/ui/PanelFrame';

const ActivityMap = React.lazy(() => import('./components/map/ActivityMap').then(m => ({ default: m.ActivityMap })));

import { CyclingDataPoint, WeatherData, StrengthTemplate } from './types';
import { useMetricsWorker } from './hooks/useMetricsWorker';
import { useSharedSettings } from './hooks/useSharedSettings';
import { useActivityHistory } from './hooks/useActivityHistory';
import { useDashboardState, WorkspaceView } from './hooks/useDashboardState';
import { ScrollableCapsules } from './components/ui/ScrollableCapsules';
import { useDataSmoothing } from './hooks/useDataSmoothing';
import { useExportActions } from './hooks/useExportActions';
import { useFileUploader } from './hooks/useFileUploader';
import { useDataRecalculator } from './hooks/useDataRecalculator';

import { ActivityOverview } from './components/analysis/ActivityOverview';
import { ExportProgress } from './components/ui/ExportProgress';
import { SiriModal } from './integrations/apple/SiriModal';
import { syncAppleSiriSnapshot, AppleSiriSnapshot } from './integrations/apple/appleBridge';
import { calculateVeloReadiness, calculateStandardReadiness } from './services/wellnessService';

import { 
  calculateLapSummary, 
  getZonesFromDefinitions, 
} from './services/metrics';
import { ALL_SPORTS_ORDER } from './services/sportUtils';

// Fix for Leaflet icons in React
let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

export default function App() {
  const workers = useMetricsWorker();
  const settings = useSharedSettings();
  
  const {
    history,
    data, setData,
    summary, setSummary,
    estimatedCp, setEstimatedCp,
    cpWPrime, setCpWPrime,
    originalFile, setOriginalFile,
    currentActivityId, setCurrentActivityId,
    pmcData,
    pmcDateRange, setPmcDateRange,
    pmcFocus, setPmcFocus,
    pmcSportFilter, setPmcSportFilter,
    currentPMC,
    predictedPMC,
    trainingLoadRange, setTrainingLoadRange,
    volumeTrendsRange, setVolumeTrendsRange,
    trainingLoadData,
    volumeTrendsData,
    allTimeBestCurve,
    rolling90DayBestCurve,
    addToHistory,
    addBatchToHistory,
    addManualActivity,
    flushHistoryBuffer,
    loadFromHistory,
    removeFromHistory: baseRemoveFromHistory,
    removeMultipleFromHistory: baseRemoveMultipleFromHistory,
    updateActivityName: baseUpdateActivityName,
    updateActivityBike,
    updateActivitySummary
  } = useActivityHistory({ workers, settings });

  const {
    cp,
    manualCP,
    manualWPrime,
    userWeight,
    weightUnit,
    maxHR,
    theme, setTheme,
    smoothingWindow, setSmoothingWindow,
    cpMode, setCpMode,
    powerZoneDefinitions,
    hrZoneDefinitions,
    pmcIncludedSports, setPmcIncludedSports,
    multisportThresholds, setMultisportThresholds,
    strengthTemplates, setStrengthTemplates
  } = settings;

  const dashboardState = useDashboardState();
  const {
    isMorningBriefingExpanded, setIsMorningBriefingExpanded,
    isOverviewExpanded, setIsOverviewExpanded,
    isStrengthExpanded, setIsStrengthExpanded,
    isSwimExpanded, setIsSwimExpanded,
    isChartExpanded, setIsChartExpanded,
    isMapExpanded, setIsMapExpanded,
    isDetailsExpanded, setIsDetailsExpanded,
    isLapsExpanded, setIsLapsExpanded,
    isWPrimeExpanded, setIsWPrimeExpanded,
    isPowerCurveExpanded, setIsPowerCurveExpanded,
    isSessionBiomechanicsExpanded, setIsSessionBiomechanicsExpanded,
    isZonesExpanded, setIsZonesExpanded,
    isPmcExpanded, setIsPmcExpanded,
    isTrainingLoadExpanded, setIsTrainingLoadExpanded,
    isVolumeTrendsExpanded, setIsVolumeTrendsExpanded,
    isEfficiencyTrendsExpanded, setIsEfficiencyTrendsExpanded,
    isTimeInZoneTrendsExpanded, setIsTimeInZoneTrendsExpanded,
    isSleepExpanded, setIsSleepExpanded,
    isRecoveryStatusExpanded, setIsRecoveryStatusExpanded,
    isHealthExpanded, setIsHealthExpanded,
    isCyclingDynamicsExpanded, setIsCyclingDynamicsExpanded,
    isCyclingDynamicsChartsExpanded, setIsCyclingDynamicsChartsExpanded,
    activeWorkspace, setActiveWorkspace,
    toggleAllPanels,
    areAllPanelsCollapsed
  } = dashboardState;

  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [activeMetrics, setActiveMetrics] = useState<string[]>(['power', 'wPrimeBalance']);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);
  const [historySortOrder, setHistorySortOrder] = useState<'newest' | 'oldest'>('newest');
  const [showSettings, setShowSettings] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'general' | 'zones' | 'equipment' | 'intelligence' | 'garmin' | 'maintenance' | 'platforms'>('general');
  const [showGarminSyncModal, setShowGarminSyncModal] = useState(false);
  const [showQuickLogModal, setShowQuickLogModal] = useState(false);
  const [isGarminSyncing, setIsGarminSyncing] = useState(false);
  const [pendingCoachPrompt, setPendingCoachPrompt] = useState<string | null>(null);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [mapProvider, setMapProvider] = useState<'osm' | 'google'>('osm');
  const [activePoint, setActivePoint] = useState<number | null>(null);
  const [isPointLocked, setIsPointLocked] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);
  const [lapMode, setLapMode] = useState<'file' | '1km' | '5km' | '10km' | '1min' | '5min' | '10min'>('file');
  const [showUploadView, setShowUploadView] = useState(false);
  const [isHistorySidebarOpen, setIsHistorySidebarOpen] = useState(false);
  const [showIntelligence, setShowIntelligence] = useState(false);
  const canDockOne = useMediaQuery('(min-width: 1280px)');
  const canDockBoth = useMediaQuery('(min-width: 1536px)');
  const isDesktopHeader = useMediaQuery('(min-width: 1024px)');
  const { isPinned: historyPinned, togglePin: toggleHistoryPin } = usePanelPin('history');
  const { isPinned: coachPinned, togglePin: toggleCoachPin } = usePanelPin('coach');
  const { isPinned: headerAutoHide, togglePin: toggleHeaderAutoHide } = usePanelPin('header_autohide');
  const isHeaderPinned = !isDesktopHeader || !headerAutoHide;
  const [lastDockedSide, setLastDockedSide] = useState<'history' | 'coach'>('history');
  const isHistoryDocked = canDockOne && historyPinned && (canDockBoth || !coachPinned || lastDockedSide === 'history');
  const isCoachDocked = canDockOne && coachPinned && (canDockBoth || !historyPinned || lastDockedSide === 'coach');
  const isHistoryDockedRef = useRef(isHistoryDocked);
  isHistoryDockedRef.current = isHistoryDocked;
  const didRestoreDockedRef = useRef(false);
  useEffect(() => {
    if (didRestoreDockedRef.current) return;
    didRestoreDockedRef.current = true;
    if (isHistoryDocked) setIsHistorySidebarOpen(true);
    if (isCoachDocked) setShowIntelligence(true);
  }, [isHistoryDocked, isCoachDocked]);
  const [showSiriModal, setShowSiriModal] = useState(false);
  const [siriSnapshot, setSiriSnapshot] = useState<AppleSiriSnapshot | null>(null);
  const [mapType, setMapType] = useState<'roadmap' | 'satellite' | 'terrain' | 'hybrid'>('roadmap');
  const [showTraffic, setShowTraffic] = useState(false);
  const [showBicycling, setShowBicycling] = useState(false);
  const [showTransit, setShowTransit] = useState(false);
  const [isMapMaximized, setIsMapMaximized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [garminAutoSyncToast, setGarminAutoSyncToast] = useState<{
    status: 'syncing' | 'success' | 'error';
    message: string;
  } | null>(null);

  const mmpCurveRef = useRef<HTMLDivElement>(null);
  const overviewRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<any>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const lastActivePointUpdate = useRef<number>(0);
  const dragCounterRef = useRef<number>(0);

  // Custom Hooks for logic
  const smoothedData = useDataSmoothing(data, smoothingWindow);
  
  const { 
    exportStatus, 
    exportOriginal, 
    exportGPX, 
    exportFullCSV 
  } = useExportActions(summary, data, currentActivityId, originalFile, setOriginalFile);

  const {
    handleFileUpload,
    uploadQueue,
    setUploadQueue,
    isProcessingBatch,
    isBatchPaused,
    pauseBatch,
    resumeBatch,
    togglePauseResume,
    setUserLockedView
  } = useFileUploader(
    settings, setSummary, setData, setCpWPrime, setEstimatedCp,
    setCurrentActivityId, setOriginalFile, setIsEditingName, setEditedName,
    setShowUploadView, addToHistory, workers.calculatePowerCurve,
    workers.estimateCPWPrime, workers.calculateWPrimeBalance,
    addBatchToHistory,
    {
      batchCalculatePowerCurve: workers.batchCalculatePowerCurve,
      batchEstimateCPWPrime: workers.batchEstimateCPWPrime,
      batchCalculateWPrimeBalance: workers.batchCalculateWPrimeBalance
    },
    flushHistoryBuffer,
    loadFromHistory
  );

  const totalQueueCount = uploadQueue.length;
  const completedQueueCount = uploadQueue.filter(q => q.status === 'completed').length;
  const errorQueueCount = uploadQueue.filter(q => q.status === 'error').length;
  const isQueueActive = isProcessingBatch || uploadQueue.some(q => q.status === 'processing' || q.status === 'pending');

  // Global window drag-and-drop listener: prevents browser navigate-away crash and enables window-wide drop
  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
        dragCounterRef.current++;
        setIsDragging(true);
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current--;
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setIsDragging(false);
      }
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsDragging(false);

      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const valid = Array.from(e.dataTransfer.files).some(f => {
          const n = f.name.toLowerCase();
          return n.endsWith('.fit') || n.endsWith('.csv') || n.endsWith('.zip');
        });
        if (valid) {
          setShowUploadView(true);
          handleFileUpload(e.dataTransfer.files);
        }
      }
    };

    window.addEventListener('dragover', handleDragOver, false);
    window.addEventListener('dragenter', handleDragEnter, false);
    window.addEventListener('dragleave', handleDragLeave, false);
    window.addEventListener('drop', handleDrop, false);

    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [handleFileUpload, setShowUploadView]);

  // Native Tauri v2 Window Drop Listener (app-wide)
  useEffect(() => {
    let isMounted = true;
    let unlistenFn: (() => void) | undefined;

    const setupTauriDropListener = async () => {
      if (typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__) {
        try {
          const { getCurrentWebview } = await import('@tauri-apps/api/webview');
          const { readFile } = await import('@tauri-apps/plugin-fs');

          const unlisten = await getCurrentWebview().onDragDropEvent(async (event) => {
            if (event.payload.type === 'enter' || event.payload.type === 'over') {
              setIsDragging(true);
            } else if (event.payload.type === 'leave') {
              setIsDragging(false);
            } else if (event.payload.type === 'drop') {
              setIsDragging(false);
              const paths = event.payload.paths;
              if (!paths || paths.length === 0) return;

              const droppedFiles: File[] = [];
              for (const filePath of paths) {
                const fileName = filePath.split(/[/\\]/).pop() || 'activity.fit';
                const lowerName = fileName.toLowerCase();
                if (!lowerName.endsWith('.fit') && !lowerName.endsWith('.csv') && !lowerName.endsWith('.zip')) continue;

                try {
                  const bytes = await readFile(filePath);
                  const mime = lowerName.endsWith('.csv') ? 'text/csv' : lowerName.endsWith('.zip') ? 'application/zip' : 'application/octet-stream';
                  droppedFiles.push(new File([bytes], fileName, { type: mime }));
                } catch (readErr) {
                  console.error('Failed to read dropped file in Tauri:', filePath, readErr);
                }
              }

              if (droppedFiles.length > 0) {
                setShowUploadView(true);
                handleFileUpload(droppedFiles);
              }
            }
          });

          if (!isMounted) {
            unlisten();
          } else {
            unlistenFn = unlisten;
          }
        } catch (err) {
          console.warn('Tauri native drag-drop listener initialization skipped:', err);
        }
      }
    };

    setupTauriDropListener();

    return () => {
      isMounted = false;
      if (unlistenFn) unlistenFn();
    };
  }, [handleFileUpload, setShowUploadView]);

  useDataRecalculator(data, setData, summary, setSummary, settings, cpWPrime, workers.calculateWPrimeBalance);

  // Auto-sync Garmin Connect on application startup if configured in Settings
  const autoSyncInitiatedRef = useRef(false);
  const latestAutoSyncDepsRef = useRef({ history, handleFileUpload, settings });
  latestAutoSyncDepsRef.current = { history, handleFileUpload, settings };

  useEffect(() => {
    const runAutoSyncOnLaunch = async () => {
      if (autoSyncInitiatedRef.current) return;
      autoSyncInitiatedRef.current = true;

      const {
        history: latestHistory,
        handleFileUpload: latestHandleFileUpload,
        settings: latestSettings
      } = latestAutoSyncDepsRef.current;

      try {
        const garminSettings = getGarminSettings();
        if (!garminSettings.autoSyncOnLaunch || !garminSettings.apiKey) {
          return;
        }

        setIsGarminSyncing(true);
        setGarminAutoSyncToast({
          status: 'syncing',
          message: 'Connecting to Garmin Connect for new activities & health...'
        });

        let activitiesImported = 0;
        // 1. Sync Activities
        if (garminSettings.syncActivities !== false) {
          const actResult = await syncGarminActivities({
            limit: garminSettings.activityLimit || 20,
            existingHistory: latestHistory,
            onFilesReady: async (files) => {
              activitiesImported = files.length;
              await latestHandleFileUpload(files);
            }
          });
          if (actResult.activitiesSynced) {
            activitiesImported = actResult.activitiesSynced;
          }
        }

        // 2. Sync Health (Sleep & HRV)
        let healthSynced = 0;
        const shouldSyncSleep = garminSettings.syncSleep !== false;
        const shouldSyncHrv = garminSettings.syncHrv !== false;

        if (shouldSyncSleep || shouldSyncHrv) {
          const healthRes = await syncGarminHealth({
            daysBack: garminSettings.healthDaysBack || 14,
            existingSleep: latestSettings.sleepHistory,
            existingHrv: latestSettings.hrvHistory,
            syncSleep: shouldSyncSleep,
            syncHrv: shouldSyncHrv
          });
          latestSettings.setSleepHistory(healthRes.mergedSleep);
          latestSettings.setHrvHistory(healthRes.mergedHrv);
          healthSynced = Math.max(healthRes.sleepRecordsSynced, healthRes.hrvRecordsSynced);
        }

        saveGarminSettings({
          ...garminSettings,
          lastSyncTimestamp: Date.now()
        });

        const summaryMsg = activitiesImported > 0 || healthSynced > 0
          ? `${activitiesImported > 0 ? `${activitiesImported} ride${activitiesImported > 1 ? 's' : ''}` : ''}${activitiesImported > 0 && healthSynced > 0 ? ' & ' : ''}${healthSynced > 0 ? `${healthSynced} health records` : ''} imported.`
          : 'All activities and recovery metrics are up to date.';

        setGarminAutoSyncToast({
          status: 'success',
          message: summaryMsg
        });

        setTimeout(() => {
          setGarminAutoSyncToast(null);
        }, 5000);
      } catch (err: any) {
        console.warn('[Garmin] Auto-sync on startup encountered an issue:', err);
        setGarminAutoSyncToast({
          status: 'error',
          message: err?.message || 'Garmin auto-sync could not connect.'
        });
        setTimeout(() => {
          setGarminAutoSyncToast(null);
        }, 5000);
      } finally {
        setIsGarminSyncing(false);
      }
    };

    // Polite startup delay: allow local IndexedDB storage and React DOM hydration to settle
    const timer = setTimeout(() => {
      runAutoSyncOnLaunch();
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  // Step 1.1: Auto-load most recent activity on cold launch when history exists
  const initialAutoLoadAttemptedRef = useRef(false);
  useEffect(() => {
    if (initialAutoLoadAttemptedRef.current) return;
    if (history.length === 0 || summary || currentActivityId || showUploadView) return;

    const newestActivity = [...history].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )[0];

    if (newestActivity?.id) {
      initialAutoLoadAttemptedRef.current = true;
      void loadFromHistory(newestActivity.id);
    }
  }, [history, summary, currentActivityId, showUploadView, loadFromHistory]);

  // Handlers
  const handleCompare = () => {
    if (activeWorkspace !== 'all' && activeWorkspace !== 'session') {
      setActiveWorkspace('session');
    }
    setIsPowerCurveExpanded(true);
    setTimeout(() => {
      mmpCurveRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleActivityHistoryClick = () => {
    setIsHistorySidebarOpen(true);
  };

  const handleLoadFromHistory = useCallback(async (id: string) => {
    pauseBatch(0); // Indefinite pause: prioritize active UI rendering over background tasks
    setUserLockedView(true);
    await loadFromHistory(id);
    if (!isHistoryDockedRef.current) {
      setIsHistorySidebarOpen(false);
    }
    setTimeout(() => {
      const overviewElement = overviewRef.current;
      if (overviewElement) overviewElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 150);
  }, [loadFromHistory, pauseBatch, setUserLockedView]);

  const throttledSetActivePoint = useCallback((index: number | null) => {
    const now = Date.now();
    if (now - lastActivePointUpdate.current > 32 || index === null) {
      setActivePoint(index);
      lastActivePointUpdate.current = now;
    }
  }, []);

  const removeFromHistory = async (id: string) => {
    await baseRemoveFromHistory(id);
    setSelectedHistoryIds(prev => prev.filter(selectedId => selectedId !== id));
  };
  
  const removeMultipleFromHistory = async (ids: string[]) => {
    await baseRemoveMultipleFromHistory(ids);
    setSelectedHistoryIds([]);
  };

  const updateActivityName = (id: string, newName: string) => {
    baseUpdateActivityName(id, newName);
  };

  // Track whether the app entered native OS fullscreen as a result of clicking map fullscreen
  const didEnterNativeFullscreenForMap = useRef<boolean>(false);

  // Hybrid Fullscreen handler supporting both standard web and Tauri native OS windows
  const toggleFullScreen = async () => {
    const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

    if (isTauri) {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const appWindow = getCurrentWindow();
        const currentlyFull = await appWindow.isFullscreen();

        if (isFullscreen) {
          // Exiting fullscreen map mode
          setIsFullscreen(false);
          setIsMapMaximized(false);
          // If we elevated to native fullscreen specifically for the map, restore window back
          if (didEnterNativeFullscreenForMap.current) {
            await appWindow.setFullscreen(false);
            didEnterNativeFullscreenForMap.current = false;
          }
        } else {
          // Entering fullscreen map mode
          // 1. If window is not native full screen, elevate it so map fills physical display
          if (!currentlyFull) {
            didEnterNativeFullscreenForMap.current = true;
            await appWindow.setFullscreen(true);
          } else {
            // Window was already full screen by the user, keep it full screen!
            didEnterNativeFullscreenForMap.current = false;
          }
          // 2. Expand the map to fill the entire screen
          setIsFullscreen(true);
          setIsMapMaximized(true);
        }
        return;
      } catch (err) {
        console.warn('Tauri window setFullscreen failed, falling back to browser API:', err);
      }
    }

    // Standard web browser fallback
    if (isFullscreen) {
      setIsFullscreen(false);
      setIsMapMaximized(false);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(err => console.error(err));
      }
    } else {
      setIsFullscreen(true);
      setIsMapMaximized(true);
      if (mapContainerRef.current && !document.fullscreenElement) {
        mapContainerRef.current.requestFullscreen().catch(err => {
          console.warn('Browser requestFullscreen error (using fixed overlay fallback):', err);
        });
      }
    }
  };

  // Sync DOM fullscreen and keyboard escape events
  React.useEffect(() => {
    const handleFullscreenChange = () => {
      const isDocFull = !!document.fullscreenElement;
      if (!isDocFull && isFullscreen) {
        // Exited browser fullscreen via browser controls
        setIsFullscreen(false);
        setIsMapMaximized(false);
      }
    };

    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFullscreen) {
          const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
          if (isTauri) {
            try {
              const { getCurrentWindow } = await import('@tauri-apps/api/window');
              const appWindow = getCurrentWindow();
              if (didEnterNativeFullscreenForMap.current) {
                await appWindow.setFullscreen(false);
                didEnterNativeFullscreenForMap.current = false;
              }
            } catch (err) {
              console.error('Error handling Tauri Escape:', err);
            }
          } else if (document.fullscreenElement) {
            document.exitFullscreen().catch(err => console.error(err));
          }
          setIsFullscreen(false);
          setIsMapMaximized(false);
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  // Weather service integration
  const fetchWeather = useCallback(async (lat: number, lon: number) => {
    const apiKey = settings.aiSettings.openWeatherMapApiKey || import.meta.env.VITE_OPENWEATHERMAP_API_KEY;
    if (!apiKey) return;
    setIsWeatherLoading(true);
    try {
      const response = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`);
      const weatherData = await response.json();
      if (weatherData.main) {
        setWeather({
          temp: weatherData.main.temp,
          description: weatherData.weather[0].description,
          icon: weatherData.weather[0].icon,
          windSpeed: weatherData.wind.speed,
          humidity: weatherData.main.humidity,
          locationName: weatherData.name
        });
      }
    } catch (e) { console.error(e); } finally { setIsWeatherLoading(false); }
  }, [settings.aiSettings.openWeatherMapApiKey]);

  // Weather service integration - fetch once for activity start coordinate on activity load
  React.useEffect(() => {
    if (data.length > 0) {
      const startPoint = data.find(p => p.latitude != null && p.longitude != null);
      if (startPoint?.latitude && startPoint?.longitude) {
        fetchWeather(startPoint.latitude, startPoint.longitude);
      }
    } else {
      setWeather(null);
    }
  }, [currentActivityId, data.length > 0, fetchWeather]);

  // Siri / Apple Intelligence Deep Link and Snapshot Synchronization
  React.useEffect(() => {
    const handleOpenSiri = () => setShowSiriModal(true);
    window.addEventListener('open-siri-modal', handleOpenSiri);

    // Deep link query parameter parser (e.g. ?action=coach or ?action=siri)
    try {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      if (action === 'coach') {
        setShowIntelligence(true);
      } else if (action === 'siri') {
        setShowSiriModal(true);
      } else if (action === 'readiness') {
        setIsRecoveryStatusExpanded(true);
      } else if (action === 'pmc') {
        setIsPmcExpanded(true);
      }
    } catch (e) {
      // Ignore URL parsing errors in sandboxes
    }

    return () => {
      window.removeEventListener('open-siri-modal', handleOpenSiri);
    };
  }, [setIsRecoveryStatusExpanded, setIsPmcExpanded]);

  // Compute and sync Siri snapshot whenever wellness / PMC / activity history changes
  React.useEffect(() => {
    try {
      // Sort descending by date to guarantee the most recent night is selected (matching SummaryCards and SleepAnalysis)
      const latestSleep = settings.sleepHistory && settings.sleepHistory.length > 0 
        ? [...settings.sleepHistory].sort((a, b) => b.date.localeCompare(a.date))[0] 
        : null;
      const alignedHRV = latestSleep ? (settings.hrvHistory?.find(h => h.date === latestSleep.date) || null) : null;
      
      // Align PMC metrics to the date of the latest sleep record, falling back to the latest real PMC point or currentPMC
      const pmcOnDate = latestSleep && pmcData ? pmcData.find(p => p.date === latestSleep.date) : null;
      const realPmcFallback = (!pmcOnDate && pmcData && pmcData.length > 0)
        ? [...pmcData.filter(p => !p.isPredictive)].sort((a, b) => b.date.localeCompare(a.date))[0]
        : null;
      const latestPMC = pmcOnDate || realPmcFallback || currentPMC;

      const currentSB = latestPMC?.sb || 0;
      const currentSTS = latestPMC?.sts || 0;
      const currentLTS = latestPMC?.lts || 0;
      const currentBikeScore = latestPMC?.bikeScore || 0;

      let standardScore = 80;
      let standardStatus = "Prime / Optimal";
      let veloScore: number | undefined = undefined;
      let veloStatus: string | undefined = undefined;

      const isExperimental = !!settings.aiSettings?.useExperimentalReadiness;
      const modelName = isExperimental ? "Velo Readiness (Experimental 4-Pillar)" : "Standard (Garmin-aligned)";

      if (latestSleep) {
        // Always compute standard score
        const rawScore = (latestSleep.readinessScore && latestSleep.readinessScore > 0) ? latestSleep.readinessScore : null;
        standardScore = rawScore || calculateStandardReadiness(latestSleep, alignedHRV, currentSB);
        standardStatus = standardScore >= 80 ? "Prime / Optimal" : standardScore >= 60 ? "Good" : standardScore >= 40 ? "Moderate" : "Low / Rest";

        // Always compute experimental Velo Readiness score as well so both are available to Siri
        const veloResult = calculateVeloReadiness(latestSleep, alignedHRV, currentSB, currentSTS, currentBikeScore);
        veloScore = Math.round(veloResult.score);
        veloStatus = veloScore >= 80 ? "Prime / Optimal" : veloScore >= 60 ? "Good" : veloScore >= 40 ? "Moderate" : "Low / Rest";
      }

      // Main displayed score based on user setting
      const primaryScore = isExperimental && veloScore !== undefined ? veloScore : standardScore;
      const primaryStatus = isExperimental && veloStatus ? veloStatus : standardStatus;

      // Helper to safely format any date or timestamp representation
      const safeFormatDate = (rawDate: any): string => {
        if (!rawDate) return new Date().toISOString().split('T')[0];
        try {
          if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
            return rawDate.toISOString().split('T')[0];
          }
          const d = new Date(rawDate);
          if (!isNaN(d.getTime())) {
            return d.toISOString().split('T')[0];
          }
          if (typeof rawDate === 'string') {
            return rawDate.split('T')[0];
          }
        } catch {
          // Fallback
        }
        return new Date().toISOString().split('T')[0];
      };

      // 1. Identify latest ride either from active open summary or historical records
      let latestRideInfo: AppleSiriSnapshot['latestRide'] = undefined;
      if (summary && summary.startTime) {
        latestRideInfo = {
          date: safeFormatDate(summary.startTime),
          name: summary.name || 'Training Session',
          sportCategory: summary.sportCategory || 'cycling',
          distanceKm: Number(((summary.distance || 0) / 1000).toFixed(1)),
          durationMinutes: Math.round((summary.duration || 0) / 60),
          xPower: summary.xPower,
          relativeIntensity: summary.relativeIntensity ? Number(summary.relativeIntensity.toFixed(2)) : undefined,
          avgPower: summary.avgPower,
          avgHeartRate: summary.avgHeartRate,
          bikeScore: Math.round(summary.bikeScore || 0),
          workKilojoules: summary.work
        };
      } else if (history && history.length > 0) {
        const topHistory = history[0];
        latestRideInfo = {
          date: safeFormatDate(topHistory.date),
          name: topHistory.name || 'Training Session',
          sportCategory: topHistory.sportCategory || 'cycling',
          distanceKm: Number(((topHistory.distance || 0) / 1000).toFixed(1)),
          durationMinutes: Math.round((topHistory.duration || 0) / 60),
          xPower: topHistory.xPower,
          relativeIntensity: topHistory.relativeIntensity ? Number(topHistory.relativeIntensity.toFixed(2)) : undefined,
          avgPower: topHistory.avgPower,
          avgHeartRate: topHistory.avgHeartRate,
          bikeScore: Math.round(topHistory.bikeScore || 0),
          workKilojoules: topHistory.work
        };
      }

      // 2. Compute Real 7-day and 28-day rolling training blocks from user's history
      const now = new Date().getTime();
      const msInDay = 86400000;
      const sevenDaysAgo = now - 7 * msInDay;
      const twentyEightDaysAgo = now - 28 * msInDay;

      let rides7d = 0;
      let dist7d = 0;
      let dur7d = 0;
      let bikeScore7d = 0;

      let rides28d = 0;
      let dist28d = 0;
      let dur28d = 0;
      let bikeScore28d = 0;

      if (history && history.length > 0) {
        history.forEach(act => {
          if (act && act.date) {
            const actTime = new Date(act.date).getTime();
            if (!isNaN(actTime)) {
              if (actTime >= sevenDaysAgo) {
                rides7d++;
                dist7d += (act.distance || 0);
                dur7d += (act.duration || 0);
                bikeScore7d += (act.bikeScore || 0);
              }
              if (actTime >= twentyEightDaysAgo) {
                rides28d++;
                dist28d += (act.distance || 0);
                dur28d += (act.duration || 0);
                bikeScore28d += (act.bikeScore || 0);
              }
            }
          }
        });
      }

      const snapshot: AppleSiriSnapshot = {
        timestamp: new Date().toISOString(),
        readinessScore: Math.round(standardScore),
        readinessStatus: standardStatus,
        readinessModel: "Standard (Garmin-aligned)",

        veloReadinessScore: veloScore,
        veloReadinessStatus: veloStatus,
        isVeloReadinessEnabled: isExperimental,
        activeScoreType: isExperimental ? 'veloReadiness' : 'standard',

        stressBalance: Math.round(currentSB),
        shortTermStress: Math.round(currentSTS),
        longTermStress: Math.round(currentLTS),
        sleepScore: latestSleep?.score,
        sleepDurationHours: latestSleep ? Number((latestSleep.duration / 60).toFixed(1)) : undefined,
        hrvOvernight: alignedHRV?.overnightHRV,
        latestRide: latestRideInfo,
        trainingBlock7Days: {
          totalRides: rides7d,
          totalKm: Number((dist7d / 1000).toFixed(1)),
          totalHours: Number((dur7d / 3600).toFixed(1)),
          totalBikeScore: Math.round(bikeScore7d)
        },
        trainingBlock28Days: {
          totalRides: rides28d,
          totalKm: Number((dist28d / 1000).toFixed(1)),
          totalHours: Number((dur28d / 3600).toFixed(1)),
          totalBikeScore: Math.round(bikeScore28d)
        }
      };

      setSiriSnapshot(snapshot);
      syncAppleSiriSnapshot(snapshot);
    } catch (err) {
      console.debug('[SnapshotSync] Non-blocking calculation error caught safely:', err);
    }
  }, [settings.sleepHistory, settings.hrvHistory, pmcData, currentPMC, summary, history, settings.aiSettings?.useExperimentalReadiness]);

  // Calculations: detect which telemetry channels actually exist in the active file's points
  const activeSport = summary?.sportCategory || 'cycling';
  const isCyclingActivity = activeSport === 'cycling';
  const hasPowerTelemetry = React.useMemo(
    () => data.some(p => typeof p.power === 'number' && Number.isFinite(p.power) && p.power > 0),
    [data]
  );
  const hasWPrimeTelemetry = React.useMemo(
    () =>
      hasPowerTelemetry &&
      (isCyclingActivity || data.some(p => typeof p.wPrimeBalance === 'number' && Number.isFinite(p.wPrimeBalance))),
    [data, hasPowerTelemetry, isCyclingActivity]
  );
  const hasSpeedTelemetry = React.useMemo(
    () => data.some(p => typeof p.speed === 'number' && Number.isFinite(p.speed) && p.speed > 0),
    [data]
  );
  const hasPaceTelemetry = React.useMemo(
    () =>
      !isCyclingActivity &&
      activeSport !== 'strength' &&
      data.some(
        p =>
          (typeof p.pace === 'number' && Number.isFinite(p.pace) && p.pace > 0) ||
          (typeof p.speed === 'number' && Number.isFinite(p.speed) && p.speed > 0)
      ),
    [data, isCyclingActivity, activeSport]
  );
  const hasHeartRateTelemetry = React.useMemo(
    () => data.some(p => typeof p.heartRate === 'number' && Number.isFinite(p.heartRate) && p.heartRate > 0),
    [data]
  );
  const hasCadenceTelemetry = React.useMemo(
    () => data.some(p => typeof p.cadence === 'number' && Number.isFinite(p.cadence) && p.cadence > 0),
    [data]
  );
  const hasAltitudeTelemetry = React.useMemo(
    () => data.some(p => typeof p.altitude === 'number' && Number.isFinite(p.altitude)),
    [data]
  );
  const hasSlopeTelemetry = React.useMemo(
    () =>
      data.some(p => typeof p.slope === 'number' && Number.isFinite(p.slope) && p.slope !== 0) ||
      (hasAltitudeTelemetry && (hasSpeedTelemetry || data.some(p => typeof p.distance === 'number' && p.distance > 0))),
    [data, hasAltitudeTelemetry, hasSpeedTelemetry]
  );

  const metricsConfig = React.useMemo(() => {
    const cfg: Record<string, { label: string; color: string; unit: string }> = {};
    if (hasPowerTelemetry) {
      cfg.power = { label: 'POWER', color: METRIC_COLORS.power.hex, unit: 'W' };
      if (hasWPrimeTelemetry) {
        cfg.wPrimeBalance = { label: "W' BALANCE", color: METRIC_COLORS.wPrimeBalance.hex, unit: 'J' };
      }
    }
    if (hasPaceTelemetry) {
      cfg.pace = { label: 'PACE', color: METRIC_COLORS.pace.hex, unit: 'MIN/KM' };
    }
    if (hasHeartRateTelemetry) {
      cfg.heartRate = { label: 'HEART RATE', color: METRIC_COLORS.heartRate.hex, unit: 'BPM' };
    }
    if (hasCadenceTelemetry) {
      cfg.cadence = {
        label: isCyclingActivity ? 'CADENCE' : activeSport === 'swimming' ? 'STROKE RATE' : 'CADENCE',
        color: METRIC_COLORS.cadence.hex,
        unit: isCyclingActivity ? 'RPM' : 'SPM'
      };
    }
    if (hasSpeedTelemetry && activeSport !== 'strength') {
      cfg.speed = { label: 'SPEED', color: METRIC_COLORS.speed.hex, unit: 'KM/H' };
    }
    if (hasAltitudeTelemetry) {
      cfg.altitude = { label: 'ALTITUDE', color: METRIC_COLORS.altitude.hex, unit: 'M' };
    }
    if (hasSlopeTelemetry) {
      cfg.slope = { label: 'SLOPE', color: METRIC_COLORS.slope.hex, unit: '%' };
    }
    return cfg;
  }, [
    activeSport,
    hasAltitudeTelemetry,
    hasCadenceTelemetry,
    hasHeartRateTelemetry,
    hasPaceTelemetry,
    hasPowerTelemetry,
    hasSlopeTelemetry,
    hasSpeedTelemetry,
    hasWPrimeTelemetry,
    isCyclingActivity,
  ]);

  const validActiveMetrics = React.useMemo(() => {
    const availableKeys = Object.keys(metricsConfig);
    if (availableKeys.length === 0) return [];
    const filtered = activeMetrics.filter(k => k in metricsConfig);
    return filtered.length > 0 ? filtered : [availableKeys[0]];
  }, [activeMetrics, metricsConfig]);

  // Auto-select sensible telemetry lanes when switching sports or loading an activity
  useEffect(() => {
    if (!summary) return;
    const availableKeys = Object.keys(metricsConfig);
    if (availableKeys.length === 0) {
      setActiveMetrics([]);
      return;
    }

    const sport = summary.sportCategory || 'cycling';
    let preferred: string[];
    if (sport === 'strength') {
      preferred = ['heartRate'];
    } else if (sport === 'skiing') {
      preferred = ['pace', 'heartRate', 'altitude'];
    } else if (sport === 'running' || sport === 'hiking' || sport === 'swimming') {
      preferred = ['pace', 'heartRate', 'cadence'];
    } else if (sport === 'rowing') {
      preferred = hasPowerTelemetry ? ['power', 'heartRate', 'cadence'] : ['pace', 'heartRate', 'cadence'];
    } else if (hasPowerTelemetry) {
      preferred = ['power', 'wPrimeBalance'];
    } else {
      preferred = ['heartRate', 'speed'];
    }

    const validDefaults = preferred.filter(k => k in metricsConfig);
    setActiveMetrics(validDefaults.length > 0 ? validDefaults : availableKeys.slice(0, 2));
  }, [currentActivityId, summary?.sportCategory, hasPowerTelemetry, metricsConfig]);

  const availablePmcSports = React.useMemo(() => {
    const present = ALL_SPORTS_ORDER.filter(
      (s) => s === pmcSportFilter || history.some((h) => (h.sportCategory || 'cycling') === s)
    );
    return present.length > 0 ? present : ALL_SPORTS_ORDER;
  }, [history, pmcSportFilter]);

  const dynamicsMetricsConfig = React.useMemo(() => {
    const base: Record<string, { label: string, color: string, unit: string }> = {};
    const hasDynamics = summary?.cyclingDynamics?.hasDynamics;
    const hasBalance = Boolean((data && data.some(p => typeof p.leftRightBalance === 'number')) || (hasDynamics && typeof summary?.cyclingDynamics?.avgLeftBalance === 'number'));
    const hasPco = Boolean((data && data.some(p => typeof p.leftPco === 'number' || typeof p.rightPco === 'number')) || (hasDynamics && summary?.cyclingDynamics?.hasPco));
    const hasPPStart = Boolean((data && data.some(p => typeof p.leftPowerPhaseStart === 'number' || typeof p.rightPowerPhaseStart === 'number')) || (hasDynamics && summary?.cyclingDynamics?.hasPowerPhase));
    const hasPPEnd = Boolean((data && data.some(p => typeof p.leftPowerPhaseEnd === 'number' || typeof p.rightPowerPhaseEnd === 'number')) || (hasDynamics && summary?.cyclingDynamics?.hasPowerPhase));
    const hasPosition = Boolean((data && data.some(p => p.riderPosition !== undefined)) || (hasDynamics && summary?.cyclingDynamics?.seatedSeconds !== undefined));

    // 1. L/R Balance MUST be FIRST
    if (hasBalance) {
      base.leftRightBalance = { label: 'L/R BALANCE', color: METRIC_COLORS.leftRightBalance.hex, unit: '%' };
    }
    if (hasPco) {
      base.leftPco = { label: 'LEFT PCO', color: METRIC_COLORS.pcoLeft.hex, unit: 'MM' };
      base.rightPco = { label: 'RIGHT PCO', color: METRIC_COLORS.pcoRight.hex, unit: 'MM' };
    }
    if (hasPPStart) {
      base.powerPhaseStart = { label: 'POWER PHASE: START', color: METRIC_COLORS.powerPhaseStart.hex, unit: '°' };
    }
    if (hasPPEnd) {
      base.powerPhaseEnd = { label: 'POWER PHASE: END', color: METRIC_COLORS.powerPhaseEnd.hex, unit: '°' };
    }
    if (hasPosition) {
      base.riderPosition = { label: 'RIDER POSITION', color: METRIC_COLORS.riderPosition.hex, unit: '' };
    }
    if (data && data.some(p => typeof p.leftTorqueEffectiveness === 'number' || typeof p.rightTorqueEffectiveness === 'number')) {
      base.torqueEffectiveness = { label: 'TORQUE EFFECTIVENESS', color: METRIC_COLORS.torqueEffectiveness.hex, unit: '%' };
    }
    if (data && data.some(p => typeof p.leftPedalSmoothness === 'number' || typeof p.rightPedalSmoothness === 'number')) {
      base.pedalSmoothness = { label: 'PEDAL SMOOTHNESS', color: METRIC_COLORS.pedalSmoothness.hex, unit: '%' };
    }

    return base;
  }, [data, summary]);

  const currentLaps = React.useMemo(() => {
    if (!summary || !data || data.length === 0) return [];
    if (lapMode === 'file') return summary.laps || [];
    const laps = [];
    let currentLapPoints: CyclingDataPoint[] = [];
    let lapId = 1;
    if (lapMode.endsWith('km')) {
      const dist = parseInt(lapMode) * 1000;
      let lastDist = data[0].distance || 0;
      data.forEach((p, idx) => {
        currentLapPoints.push(p);
        if ((p.distance || 0) - lastDist >= dist || idx === data.length - 1) {
          laps.push(calculateLapSummary(currentLapPoints, lapId++));
          currentLapPoints = [];
          lastDist = p.distance || 0;
        }
      });
    } else if (lapMode.endsWith('min')) {
      const time = parseInt(lapMode) * 60;
      const getMs = (p?: CyclingDataPoint) => p?.timestamp instanceof Date && !isNaN(p.timestamp.getTime()) 
        ? p.timestamp.getTime() 
        : new Date(p?.timestamp || 0).getTime() || 0;
      let lastTime = getMs(data[0]);
      data.forEach((p, idx) => {
        currentLapPoints.push(p);
        const pTime = getMs(p);
        if ((pTime - lastTime) / 1000 >= time || idx === data.length - 1) {
          laps.push(calculateLapSummary(currentLapPoints, lapId++));
          currentLapPoints = [];
          lastTime = pTime;
        }
      });
    }
    return laps;
  }, [summary, data, lapMode]);

  const trainingLoadStats = React.useMemo(() => {
    if (trainingLoadData.length === 0) return { totalBikeScore: 0, avgBikeScore: 0, totalWork: 0, totalDuration: 0 };
    return {
      totalBikeScore: trainingLoadData.reduce((s, d) => s + (d.bikeScore || 0), 0),
      avgBikeScore: trainingLoadData.reduce((s, d) => s + (d.bikeScore || 0), 0) / trainingLoadData.length,
      totalWork: trainingLoadData.reduce((s, d) => s + (d.work || 0), 0),
      totalDuration: trainingLoadData.reduce((s, d) => s + (d.duration || 0), 0)
    };
  }, [trainingLoadData]);

  const sortedHistory = React.useMemo(() => {
    return [...history].sort((a, b) => {
      const da = new Date(a.date).getTime();
      const db = new Date(b.date).getTime();
      return historySortOrder === 'newest' ? db - da : da - db;
    });
  }, [history, historySortOrder]);

  // Step 1.4: Global keyboard shortcuts (Escape unlock/close & ArrowLeft/ArrowRight session switching)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      );

      if (e.key === 'Escape') {
        if (isFullscreen) return; // Handled by fullscreen listener
        if (showSiriModal) { setShowSiriModal(false); return; }
        if (showQuickLogModal) { setShowQuickLogModal(false); return; }
        if (showGarminSyncModal) { setShowGarminSyncModal(false); return; }
        if (showSettings) { setShowSettings(false); return; }
        if (showAboutModal) { setShowAboutModal(false); return; }
        if (showIntelligence && !isCoachDocked) { setShowIntelligence(false); return; }
        if (isHistorySidebarOpen && !isHistoryDocked) { setIsHistorySidebarOpen(false); return; }
        if (isPointLocked) {
          setIsPointLocked(false);
          setActivePoint(null);
        }
        return;
      }

      if (isEditable || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (
        isFullscreen ||
        showSettings ||
        showAboutModal ||
        showGarminSyncModal ||
        showQuickLogModal ||
        showSiriModal ||
        (showIntelligence && !isCoachDocked)
      ) {
        return;
      }

      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && sortedHistory.length > 1 && currentActivityId) {
        const currentIdx = sortedHistory.findIndex(h => h.id === currentActivityId);
        if (currentIdx === -1) return;

        // Left = chronologically older, Right = chronologically newer
        const delta =
          e.key === 'ArrowLeft'
            ? (historySortOrder === 'newest' ? 1 : -1)
            : (historySortOrder === 'newest' ? -1 : 1);
        const nextIdx = currentIdx + delta;
        if (nextIdx >= 0 && nextIdx < sortedHistory.length) {
          e.preventDefault();
          void handleLoadFromHistory(sortedHistory[nextIdx].id);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    isFullscreen,
    showSettings,
    showAboutModal,
    showGarminSyncModal,
    showQuickLogModal,
    showSiriModal,
    showIntelligence,
    isHistorySidebarOpen,
    isCoachDocked,
    isHistoryDocked,
    isPointLocked,
    sortedHistory,
    currentActivityId,
    historySortOrder,
    handleLoadFromHistory
  ]);

  const getComparisonCurves = useCallback(() => {
    return history
      .filter(h => selectedHistoryIds.includes(h.id))
      .map(h => ({ id: h.id, name: h.name, curve: h.powerCurve || h.fullSummary?.powerCurve || [] }))
      .filter(h => h.curve.length > 0);
  }, [history, selectedHistoryIds]);

  const gpsPoints = React.useMemo(() => data.filter(p => p.latitude && p.longitude).map(p => [p.latitude!, p.longitude!] as [number, number]), [data]);

  return (
    <div className={cn("min-h-screen transition-colors duration-300", theme === 'dark' ? "dark bg-[#0a0a0a] text-white" : "bg-[#f8f9fa] text-[#1a1a1a]")}>
      {/* Classic Faded Orange Drop Indicator */}
      <AnimatePresence>
        {isDragging && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-3 sm:inset-5 z-[100] pointer-events-none border-2 border-dashed border-orange-500/80 bg-orange-500/5 rounded-3xl flex items-center justify-center shadow-[0_0_50px_rgba(249,115,22,0.15)]"
          >
            <div className="bg-app-card/90 backdrop-blur-md border border-orange-500/30 px-6 py-4 rounded-2xl flex items-center gap-3 shadow-xl shadow-orange-500/10">
              <div className="w-9 h-9 rounded-full bg-orange-500 flex items-center justify-center text-black shadow-md shadow-orange-500/30">
                <Upload className="w-5 h-5 text-black" />
              </div>
              <div>
                <p className="text-sm font-bold text-app-text tracking-tight">Drop files to import</p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-orange-400">Garmin .FIT &amp; .CSV • Batch processing</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Header 
        estimatedCp={estimatedCp}
        cp={cp}
        setCP={settings.setCP}
        autoUpdateCP={settings.autoUpdateCP}
        showUploadView={showUploadView}
        setShowUploadView={setShowUploadView}
        theme={theme}
        setTheme={setTheme}
        setShowAboutModal={setShowAboutModal}
        areAllPanelsCollapsed={areAllPanelsCollapsed}
        toggleAllPanels={toggleAllPanels}
        setShowSettings={setShowSettings}
        toggleHistorySidebar={() => setIsHistorySidebarOpen(!isHistorySidebarOpen)}
        onActivityHistoryClick={handleActivityHistoryClick}
        isHistorySidebarOpen={isHistorySidebarOpen}
        showIntelligence={showIntelligence}
        setShowIntelligence={setShowIntelligence}
        onSyncGarminClick={() => setShowGarminSyncModal(true)}
        onQuickLogClick={() => setShowQuickLogModal(true)}
        isGarminSyncing={isGarminSyncing}
        hasDockedPanel={(isHistoryDocked && isHistorySidebarOpen) || (isCoachDocked && showIntelligence)}
        isHistoryDockedOpen={isHistoryDocked && isHistorySidebarOpen}
        isCoachDockedOpen={isCoachDocked && showIntelligence}
        isHeaderPinned={isHeaderPinned}
        onToggleHeaderPin={toggleHeaderAutoHide}
      />

      <div className={cn("flex items-start w-full", isHeaderPinned ? "min-h-[calc(100vh-4rem)]" : "min-h-screen")}>
        <HistorySidebar 
          isHistoryExpanded={dashboardState.isHistoryExpanded}
          setIsHistoryExpanded={dashboardState.setIsHistoryExpanded}
          selectedHistoryIds={selectedHistoryIds}
          setSelectedHistoryIds={setSelectedHistoryIds}
          history={history}
          sortedHistory={sortedHistory}
          summary={summary}
          historySortOrder={historySortOrder}
          setHistorySortOrder={setHistorySortOrder}
          handleCompare={handleCompare}
          loadFromHistory={handleLoadFromHistory}
          removeFromHistory={removeFromHistory}
          removeMultipleFromHistory={removeMultipleFromHistory}
          isOpen={isHistorySidebarOpen}
          onClose={() => setIsHistorySidebarOpen(false)}
          onOpenQuickLog={() => setShowQuickLogModal(true)}
          weightUnit={weightUnit}
          isDocked={isHistoryDocked}
          canDock={canDockOne}
          isPinned={historyPinned}
          isHeaderPinned={isHeaderPinned}
          onTogglePin={() => {
            if (!historyPinned) setLastDockedSide('history');
            toggleHistoryPin();
          }}
        />

        <main className="flex-1 min-w-0">
          <div className={cn(
            "mx-auto",
            (isHistoryDocked && isHistorySidebarOpen) || (isCoachDocked && showIntelligence)
              ? "max-w-none px-3 sm:px-4 lg:px-5 py-4 sm:py-5"
              : "max-w-[1440px] px-4 sm:px-6 py-5 sm:py-6"
          )}>
        <UploadView 
          showUploadView={showUploadView}
          setShowUploadView={setShowUploadView}
          isDragging={isDragging}
          setIsDragging={setIsDragging}
          handleFileUpload={handleFileUpload}
          uploadQueue={uploadQueue}
          setUploadQueue={setUploadQueue}
          setSummary={setSummary}
          setData={setData}
          setIsEditingName={setIsEditingName}
          setEditedName={setEditedName}
          setOriginalFile={setOriginalFile}
          setCurrentActivityId={setCurrentActivityId}
          setCpWPrime={setCpWPrime}
          setEstimatedCp={setEstimatedCp}
          setActivePoint={setActivePoint}
          setIsPointLocked={setIsPointLocked}
          history={history}
          summary={summary}
          loadFromHistory={handleLoadFromHistory}
          onUserSelectRide={() => {
            setUserLockedView(true);
            pauseBatch(0);
          }}
          pauseBatch={pauseBatch}
          resumeBatch={resumeBatch}
          togglePauseResume={togglePauseResume}
          isBatchPaused={isBatchPaused}
          isProcessingBatch={isProcessingBatch}
          onOpenGarminSync={() => setShowGarminSyncModal(true)}
          onOpenQuickLog={() => setShowQuickLogModal(true)}
        />

        {(summary || history.length > 0) && (
          <div className="space-y-4 sm:space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <EmptyHistoryView 
              summary={summary}
              history={history}
              selectedHistoryIds={selectedHistoryIds}
              loadFromHistory={handleLoadFromHistory}
              onOpenHistory={handleActivityHistoryClick}
              onOpenQuickLog={() => setShowQuickLogModal(true)}
            />

            {summary && (() => {
              const showAll = activeWorkspace === 'all';
              const showMorningBriefing = showAll || activeWorkspace === 'morning';
              const showOverview = showAll || activeWorkspace === 'morning' || activeWorkspace === 'session';
              const showSessionPanels = showAll || activeWorkspace === 'session';
              const showPmc = showAll || activeWorkspace === 'morning' || activeWorkspace === 'season';
              const showSeasonPanels = showAll || activeWorkspace === 'season';
              const showSleepAndRecovery = showAll || activeWorkspace === 'morning' || activeWorkspace === 'recovery';
              const showHealth = showAll || activeWorkspace === 'recovery';

              const workspaceOptions: Array<{ id: WorkspaceView; label: string }> = [
                { id: 'all', label: 'All Panels' },
                { id: 'morning', label: 'Morning / Today' },
                { id: 'session', label: 'Session' },
                { id: 'season', label: 'Season & Load' },
                { id: 'recovery', label: 'Recovery & Health' },
              ];

              return (
              <div ref={overviewRef} className="space-y-4 sm:space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <ScrollableCapsules ariaLabel="Workspace Views">
                    {workspaceOptions.map((ws) => (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => setActiveWorkspace(ws.id)}
                        className={cn(
                          "px-4 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0 cursor-pointer",
                          activeWorkspace === ws.id
                            ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                            : "text-app-muted hover:text-app-text"
                        )}
                      >
                        {ws.label}
                      </button>
                    ))}
                  </ScrollableCapsules>
                </div>

                {showMorningBriefing && (
                  <MorningBriefingCard
                    isExpanded={isMorningBriefingExpanded}
                    setIsExpanded={setIsMorningBriefingExpanded}
                    history={history}
                    pmcData={pmcData}
                    currentPMC={currentPMC}
                    sleepData={settings.sleepHistory}
                    hrvData={settings.hrvHistory}
                    aiSettings={settings.aiSettings}
                    pmcIncludedSports={pmcIncludedSports}
                    onAskCoachForBriefing={() => {
                      setPendingCoachPrompt(
                        'Give me a structured Morning Briefing: interpret my Readiness Score, overnight Sleep & HRV vs baseline, current Form (SB) & ACWR, 7-day Time-in-Zone polarization, and recommend today’s exact training intensity and focus.'
                      );
                      setShowIntelligence(true);
                    }}
                    onOpenGarminSync={() => setShowGarminSyncModal(true)}
                  />
                )}

                {showOverview && (
                  <ActivityOverview 
                    summary={summary}
                    data={data}
                    currentPMC={currentPMC}
                    pmcData={pmcData}
                    history={history}
                    userWeight={userWeight}
                    weightUnit={weightUnit}
                    equipment={settings.equipment}
                    currentActivityId={currentActivityId}
                    updateActivityBike={updateActivityBike}
                    isExpanded={isOverviewExpanded}
                    onToggle={() => setIsOverviewExpanded(!isOverviewExpanded)}
                    sleepData={settings.sleepHistory}
                    hrvData={settings.hrvHistory}
                    aiSettings={settings.aiSettings}
                  />
                )}

                <div className="grid grid-cols-1 gap-4 sm:gap-5">
                  <div className="space-y-4 sm:space-y-5">
                    {showSessionPanels && summary.sportCategory === 'strength' && (
                      <StrengthAnalysisSection
                        isExpanded={isStrengthExpanded}
                        setIsExpanded={setIsStrengthExpanded}
                        summary={summary}
                        weightUnit={weightUnit}
                        currentActivityId={currentActivityId}
                        onUpdateSummary={updateActivitySummary}
                      />
                    )}

                    {showSessionPanels && summary.sportCategory === 'swimming' && summary.swimSummary && (
                      <SwimAnalysisSection
                        isExpanded={isSwimExpanded}
                        setIsExpanded={setIsSwimExpanded}
                        summary={summary}
                      />
                    )}

                    {showSessionPanels && data.length > 2 && Object.keys(metricsConfig).length > 0 && (
                      <MetricAnalysis 
                        isChartExpanded={isChartExpanded} setIsChartExpanded={setIsChartExpanded}
                        metricsConfig={metricsConfig} activeMetrics={validActiveMetrics} setActiveMetrics={setActiveMetrics}
                        smoothingWindow={smoothingWindow} setSmoothingWindow={setSmoothingWindow}
                        smoothedData={smoothedData} activePoint={activePoint} setActivePoint={throttledSetActivePoint}
                        isPointLocked={isPointLocked} setIsPointLocked={setIsPointLocked}
                        estimatedCp={estimatedCp} cp={cp} manualCP={manualCP}
                        powerZoneDefinitions={powerZoneDefinitions} hrZoneDefinitions={hrZoneDefinitions}
                        maxHR={maxHR} cpMode={cpMode} setCpMode={setCpMode}
                        sportCategory={summary.sportCategory}
                      />
                    )}

                    {showSessionPanels && isCyclingActivity && summary && summary.cyclingDynamics && summary.cyclingDynamics.hasDynamics && (
                      <>
                        <CyclingDynamicsCharts
                          summary={summary}
                          data={data}
                          dynamicsMetricsConfig={dynamicsMetricsConfig}
                          activePoint={activePoint}
                          setActivePoint={throttledSetActivePoint}
                          isPointLocked={isPointLocked}
                          setIsPointLocked={setIsPointLocked}
                          isExpanded={isCyclingDynamicsChartsExpanded}
                          setIsExpanded={setIsCyclingDynamicsChartsExpanded}
                        />

                        <CyclingDynamicsSection
                          summary={summary}
                          data={data}
                          activePoint={activePoint}
                          setActivePoint={throttledSetActivePoint}
                          isExpanded={isCyclingDynamicsExpanded}
                          setIsExpanded={setIsCyclingDynamicsExpanded}
                        />
                      </>
                    )}

                    {showSessionPanels && gpsPoints.length > 0 && (
                      <Suspense fallback={<div className="bg-app-card border border-app-border rounded-3xl p-4 sm:p-8 h-[450px] sm:h-[600px] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>}>
                        <ActivityMap 
                          isMapExpanded={isMapExpanded} setIsMapExpanded={setIsMapExpanded}
                          mapContainerRef={mapContainerRef} isMapMaximized={isMapMaximized} setIsMapMaximized={setIsMapMaximized}
                          isFullscreen={isFullscreen}
                          toggleFullScreen={toggleFullScreen} setActivePoint={throttledSetActivePoint} setIsPointLocked={setIsPointLocked}
                          mapProvider={mapProvider} setMapProvider={setMapProvider} weather={weather} isWeatherLoading={isWeatherLoading}
                          gpsPoints={gpsPoints} activePoint={activePoint} isPointLocked={isPointLocked}
                          mapType={mapType} setMapType={setMapType} theme={theme} data={data}
                          showTraffic={showTraffic} setShowTraffic={setShowTraffic} showBicycling={showBicycling} setShowBicycling={setShowBicycling}
                          showTransit={showTransit} setShowTransit={setShowTransit} googleMapRef={googleMapRef}
                          aiSettings={settings.aiSettings}
                        />
                      </Suspense>
                    )}
                    
                    {showSessionPanels && (
                      <ActivityDetails 
                        isDetailsExpanded={isDetailsExpanded} setIsDetailsExpanded={setIsDetailsExpanded}
                        summary={summary} isEditingName={isEditingName} setIsEditingName={setIsEditingName}
                        editedName={editedName} setEditedName={setEditedName} updateActivityName={updateActivityName}
                        currentActivityId={currentActivityId} estimatedCp={estimatedCp} userWeight={userWeight} weightUnit={weightUnit}
                        exportOriginal={exportOriginal} exportGPX={exportGPX} exportFullCSV={exportFullCSV}
                      />
                    )}

                    {showSessionPanels && (isCyclingActivity || (summary.avgPower || 0) > 0) && (
                      <WPrimeAnalysis 
                        isWPrimeExpanded={isWPrimeExpanded} setIsWPrimeExpanded={setIsWPrimeExpanded}
                        cpWPrime={cpWPrime} manualCP={manualCP} manualWPrime={manualWPrime}
                        smoothedData={smoothedData} activePoint={activePoint} setActivePoint={throttledSetActivePoint}
                        isPointLocked={isPointLocked} setIsPointLocked={setIsPointLocked}
                        cp={cp} cpMode={cpMode} setCpMode={setCpMode}
                      />
                    )}

                    {showSessionPanels && (isCyclingActivity || (summary.avgPower || 0) > 0 || selectedHistoryIds.length >= 2) && (
                      <PowerCurveAnalysis 
                        isPowerCurveExpanded={isPowerCurveExpanded} setIsPowerCurveExpanded={setIsPowerCurveExpanded}
                        selectedHistoryIds={selectedHistoryIds} setSelectedHistoryIds={setSelectedHistoryIds}
                        summary={summary} allTimeBestCurve={allTimeBestCurve} rolling90DayBestCurve={rolling90DayBestCurve}
                        getComparisonCurves={getComparisonCurves} mmpCurveRef={mmpCurveRef} theme={theme}
                        history={history} onSelectActivity={handleLoadFromHistory}
                      />
                    )}

                    {showSessionPanels && data.length > 0 && summary.sportCategory !== 'strength' && summary.sportCategory !== 'swimming' && (isCyclingActivity || (summary.avgPower || 0) > 0 || (summary.totalAscent || 0) >= 15) && (
                      <SessionBiomechanicsCard
                        isExpanded={isSessionBiomechanicsExpanded}
                        setIsExpanded={setIsSessionBiomechanicsExpanded}
                        summary={summary}
                        data={data}
                        cp={cp}
                        userWeight={userWeight}
                        weightUnit={weightUnit}
                      />
                    )}

                    {showSessionPanels && (
                      <ZonesAnalysis isZonesExpanded={isZonesExpanded} setIsZonesExpanded={setIsZonesExpanded} summary={summary} />
                    )}

                    {showSessionPanels && currentLaps.length > 0 && summary.sportCategory !== 'strength' && (
                      <LapBreakdown 
                        isLapsExpanded={isLapsExpanded} setIsLapsExpanded={setIsLapsExpanded}
                        currentLaps={currentLaps} lapMode={lapMode} setLapMode={setLapMode}
                        sportCategory={summary.sportCategory}
                      />
                    )}

                    {showPmc && (
                      <PmcAnalysis 
                        isPmcExpanded={isPmcExpanded} setIsPmcExpanded={setIsPmcExpanded}
                        currentPMC={currentPMC} pmcData={pmcData} pmcFocus={pmcFocus} setPmcFocus={setPmcFocus}
                        pmcDateRange={pmcDateRange} setPmcDateRange={setPmcDateRange}
                        pmcSportFilter={pmcSportFilter} setPmcSportFilter={setPmcSportFilter}
                        availableSports={availablePmcSports}
                      />
                    )}

                    {showSeasonPanels && (
                      <TrainingLoadAnalysis 
                        isTrainingLoadExpanded={isTrainingLoadExpanded} setIsTrainingLoadExpanded={setIsTrainingLoadExpanded}
                        trainingLoadRange={trainingLoadRange} setTrainingLoadRange={setTrainingLoadRange}
                        trainingLoadData={trainingLoadData} trainingLoadStats={trainingLoadStats}
                        pmcSportFilter={pmcSportFilter} setPmcSportFilter={setPmcSportFilter}
                        availableSports={availablePmcSports}
                      />
                    )}

                    {showSeasonPanels && (
                      <VolumeTrendsAnalysis 
                        isExpanded={isVolumeTrendsExpanded} setIsExpanded={setIsVolumeTrendsExpanded}
                        range={volumeTrendsRange} setRange={setVolumeTrendsRange} data={volumeTrendsData}
                        pmcSportFilter={pmcSportFilter} setPmcSportFilter={setPmcSportFilter}
                        availableSports={availablePmcSports}
                      />
                    )}

                    {showSeasonPanels && (
                      <EfficiencyTrendsAnalysis
                        isExpanded={isEfficiencyTrendsExpanded}
                        setIsExpanded={setIsEfficiencyTrendsExpanded}
                        history={history}
                        pmcSportFilter={pmcSportFilter}
                        setPmcSportFilter={setPmcSportFilter}
                        availableSports={availablePmcSports}
                        pmcIncludedSports={pmcIncludedSports}
                        onSelectActivity={handleLoadFromHistory}
                      />
                    )}

                    {showSeasonPanels && (
                      <TimeInZoneTrendsAnalysis
                        isExpanded={isTimeInZoneTrendsExpanded}
                        setIsExpanded={setIsTimeInZoneTrendsExpanded}
                        history={history}
                        powerZoneDefinitions={powerZoneDefinitions}
                        hrZoneDefinitions={hrZoneDefinitions}
                        pmcSportFilter={pmcSportFilter}
                        setPmcSportFilter={setPmcSportFilter}
                        availableSports={availablePmcSports}
                        pmcIncludedSports={pmcIncludedSports}
                      />
                    )}

                    {showSleepAndRecovery && (
                      <SleepAnalysis 
                        data={settings.sleepHistory}
                        isExpanded={isSleepExpanded}
                        setIsExpanded={setIsSleepExpanded}
                        hrvHistory={settings.hrvHistory}
                        pmcData={pmcData}
                        aiSettings={settings.aiSettings}
                      />
                    )}

                    {showSleepAndRecovery && (
                      <RecoveryAnalysis 
                        hrvData={settings.hrvHistory}
                        sleepData={settings.sleepHistory}
                        pmcData={pmcData}
                        isExpanded={isRecoveryStatusExpanded}
                        setIsExpanded={setIsRecoveryStatusExpanded}
                        aiSettings={settings.aiSettings}
                      />
                    )}

                    {showHealth && (
                      <HealthAnalysis 
                        sleepData={settings.sleepHistory}
                        isExpanded={isHealthExpanded}
                        setIsExpanded={setIsHealthExpanded}
                      />
                    )}
                  </div>
                </div>
              </div>
              );
            })()}

          </div>
        )}
          </div>
        </main>

        <IntelligenceDrawer 
          isOpen={showIntelligence}
          onClose={() => setShowIntelligence(false)}
          aiSettings={settings.aiSettings}
          updateAiSettings={settings.updateAiSettings}
          summary={summary}
          data={data}
          currentPMC={currentPMC}
          predictedPMC={predictedPMC}
          pmcData={pmcData}
          history={history}
          sleepHistory={settings.sleepHistory}
          hrvHistory={settings.hrvHistory}
          cp={cp || 250}
          wPrime={manualWPrime || 15000}
          userWeight={userWeight}
          weightUnit={weightUnit}
          pmcIncludedSports={pmcIncludedSports}
          pendingPrompt={pendingCoachPrompt}
          onClearPendingPrompt={() => setPendingCoachPrompt(null)}
          isDocked={isCoachDocked}
          canDock={canDockOne}
          isPinned={coachPinned}
          isHeaderPinned={isHeaderPinned}
          onTogglePin={() => {
            if (!coachPinned) setLastDockedSide('coach');
            toggleCoachPin();
          }}
        />
      </div>

      <SettingsModal 
        showSettings={showSettings}
        setShowSettings={setShowSettings}
        cp={cp}
        setCP={settings.setCP}
        autoUpdateCP={settings.autoUpdateCP}
        setAutoUpdateCP={settings.setAutoUpdateCP}
        maxHR={maxHR}
        setMaxHR={settings.setMaxHR}
        manualCP={manualCP}
        setManualCP={settings.setManualCP}
        manualWPrime={manualWPrime}
        setManualWPrime={settings.setManualWPrime}
        userWeight={userWeight}
        setUserWeight={settings.setUserWeight}
        weightUnit={weightUnit}
        setWeightUnit={settings.setWeightUnit}
        equipment={settings.equipment}
        addBike={settings.addBike}
        updateBike={settings.updateBike}
        removeBike={settings.removeBike}
        activeBikeId={settings.activeBikeId}
        setActiveBikeId={settings.setActiveBikeId}
        enableVirtualPower={settings.enableVirtualPower}
        setEnableVirtualPower={settings.setEnableVirtualPower}
        cpWPrime={cpWPrime}
        powerZoneDefinitions={powerZoneDefinitions}
        setPowerZoneDefinitions={settings.setPowerZoneDefinitions}
        hrZoneDefinitions={hrZoneDefinitions}
        setHrZoneDefinitions={settings.setHrZoneDefinitions}
        smoothingWindow={smoothingWindow}
        setSmoothingWindow={settings.setSmoothingWindow}
        history={history}
        sleepHistory={settings.sleepHistory}
        setSleepHistory={settings.setSleepHistory}
        hrvHistory={settings.hrvHistory}
        setHrvHistory={settings.setHrvHistory}
        aiSettings={settings.aiSettings}
        updateAiSettings={settings.updateAiSettings}
        exportSettings={settings.exportSettings}
        exportFitArchiveZip={settings.exportFitArchiveZip}
        exportFullArchive={() => settings.exportFullArchive(history)}
        importSettings={settings.importSettings}
        initialTab={settingsInitialTab}
        pmcIncludedSports={pmcIncludedSports}
        setPmcIncludedSports={setPmcIncludedSports}
        multisportThresholds={multisportThresholds}
        setMultisportThresholds={setMultisportThresholds}
        onOpenSiriModal={() => setShowSiriModal(true)}
      />

      <GarminSyncModal 
        isOpen={showGarminSyncModal}
        onClose={() => setShowGarminSyncModal(false)}
        onOpenSettings={(tab) => {
          if (tab) setSettingsInitialTab(tab);
          setShowSettings(true);
        }}
        existingHistory={history}
        existingSleep={settings.sleepHistory}
        existingHrv={settings.hrvHistory}
        onActivitiesDownloaded={async (files) => {
          await handleFileUpload(files);
        }}
        onHealthSynced={(mergedSleep, mergedHrv) => {
          settings.setSleepHistory(mergedSleep);
          settings.setHrvHistory(mergedHrv);
        }}
        isSyncing={isGarminSyncing}
        setIsSyncing={setIsGarminSyncing}
      />

      <QuickLogModal
        isOpen={showQuickLogModal}
        onClose={() => setShowQuickLogModal(false)}
        weightUnit={weightUnit}
        maxHR={maxHR}
        restingHR={multisportThresholds.restingHR}
        multisportThresholds={multisportThresholds}
        pmcIncludedSports={pmcIncludedSports}
        strengthTemplates={strengthTemplates}
        onSaveTemplate={(tpl: StrengthTemplate) =>
          setStrengthTemplates(prev => {
            const idx = prev.findIndex(t => t.id === tpl.id);
            return idx >= 0 ? prev.map(t => (t.id === tpl.id ? tpl : t)) : [...prev, tpl];
          })
        }
        history={history}
        onCreateActivity={async (newSummary, newPoints) => {
          const id = await addManualActivity(newSummary, newPoints);
          setShowUploadView(false);
          return id;
        }}
      />

      <AboutModal showAboutModal={showAboutModal} setShowAboutModal={setShowAboutModal} />

      <SiriModal 
        isOpen={showSiriModal}
        onClose={() => setShowSiriModal(false)}
        snapshot={siriSnapshot}
      />

      <ExportProgress 
        active={exportStatus.active} 
        type={exportStatus.type} 
        progress={exportStatus.progress}
        error={exportStatus.error}
      />

      {/* Floating Garmin Auto-Sync Notification Pill */}
      <AnimatePresence>
        {garminAutoSyncToast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 left-6 z-40 flex items-center gap-3 bg-app-card/95 backdrop-blur-md border border-app-border p-2 pr-4 rounded-full shadow-2xl hover:border-orange-500/40 transition-all cursor-pointer"
            onClick={() => setGarminAutoSyncToast(null)}
          >
            <div className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center border shrink-0",
              garminAutoSyncToast.status === 'syncing'
                ? "bg-orange-500/10 text-orange-500 border-orange-500/20"
                : garminAutoSyncToast.status === 'success'
                  ? "bg-green-500/10 text-green-500 border-green-500/20"
                  : "bg-red-500/10 text-red-500 border-red-500/20"
            )}>
              {garminAutoSyncToast.status === 'syncing' ? (
                <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
              ) : garminAutoSyncToast.status === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-green-500" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-500" />
              )}
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                {garminAutoSyncToast.status === 'syncing' ? 'Garmin Auto-Sync' : 'Garmin Connect'}
              </span>
              <span className="text-xs font-bold text-app-text">
                {garminAutoSyncToast.message}
              </span>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setGarminAutoSyncToast(null);
              }}
              className="text-app-muted hover:text-app-text ml-2 text-xs font-bold"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Background Processing Notification Pill */}
      <AnimatePresence>
        {(isQueueActive || (totalQueueCount > 0 && !showUploadView && Boolean(summary || history.length > 0))) && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 right-6 z-40 flex items-center gap-3 bg-app-card/95 backdrop-blur-md border border-app-border p-2 pr-4 rounded-full shadow-2xl hover:border-orange-500/40 transition-all cursor-pointer group"
            onClick={() => setShowUploadView(true)}
          >
            <div className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center border shrink-0",
              isBatchPaused
                ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                : isQueueActive 
                  ? "bg-orange-500/10 text-orange-500 border-orange-500/20" 
                  : "bg-green-500/10 text-green-500 border-green-500/20"
            )}>
              {isBatchPaused ? (
                <Pause className="w-3.5 h-3.5 text-amber-500" />
              ) : isQueueActive ? (
                <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-green-500" />
              )}
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                {isBatchPaused ? 'Paused for Active View' : isQueueActive ? 'Processing in Background' : 'Batch Complete'}
              </span>
              <span className="text-xs font-mono font-bold text-app-text">
                {completedQueueCount + errorQueueCount}/{totalQueueCount} Files {isBatchPaused ? '• Paused' : isQueueActive ? '• Parsing...' : '• Ready'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 ml-2">
              {isQueueActive && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePauseResume();
                  }}
                  className={cn(
                    "px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest rounded-full transition-all flex items-center gap-1 cursor-pointer",
                    isBatchPaused
                      ? "bg-orange-500 text-black shadow-md shadow-orange-500/20 hover:bg-orange-400"
                      : "bg-app-card border border-app-border text-app-text hover:bg-white/10"
                  )}
                  title={isBatchPaused ? "Resume background file processing" : "Pause background file processing"}
                >
                  {isBatchPaused ? <Play className="w-2.5 h-2.5 fill-current" /> : <Pause className="w-2.5 h-2.5 fill-current" />}
                  {isBatchPaused ? 'Resume' : 'Pause'}
                </button>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowUploadView(true);
                }}
                className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-app-text text-[9px] font-bold uppercase tracking-widest rounded-full transition-colors cursor-pointer"
              >
                Queue
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
