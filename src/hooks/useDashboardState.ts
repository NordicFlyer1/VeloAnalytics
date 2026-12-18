import { useState, useEffect } from 'react';

export type WorkspaceView = 'all' | 'morning' | 'session' | 'season' | 'recovery';

const PANEL_STATES_STORAGE_KEY = 'veloanalytics_panel_states';
const WORKSPACE_VIEW_STORAGE_KEY = 'veloanalytics_active_workspace';
const VALID_WORKSPACES: WorkspaceView[] = ['all', 'morning', 'session', 'season', 'recovery'];

function loadSavedWorkspace(): WorkspaceView {
  try {
    const raw = localStorage.getItem(WORKSPACE_VIEW_STORAGE_KEY);
    if (raw && VALID_WORKSPACES.includes(raw as WorkspaceView)) {
      return raw as WorkspaceView;
    }
  } catch {
    // Ignore storage errors
  }
  return 'all';
}

interface PanelStatesMap {
  morningBriefing?: boolean;
  overview?: boolean;
  strength?: boolean;
  swim?: boolean;
  chart?: boolean;
  map?: boolean;
  details?: boolean;
  laps?: boolean;
  wPrime?: boolean;
  powerCurve?: boolean;
  sessionBiomechanics?: boolean;
  zones?: boolean;
  pmc?: boolean;
  trainingLoad?: boolean;
  volumeTrends?: boolean;
  efficiencyTrends?: boolean;
  timeInZoneTrends?: boolean;
  sleep?: boolean;
  recoveryStatus?: boolean;
  health?: boolean;
  cyclingDynamics?: boolean;
  cyclingDynamicsCharts?: boolean;
  history?: boolean;
}

function loadSavedPanelStates(): PanelStatesMap {
  try {
    const raw = localStorage.getItem(PANEL_STATES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const useDashboardState = () => {
  const [initialStates] = useState<PanelStatesMap>(() => loadSavedPanelStates());
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceView>(() => loadSavedWorkspace());

  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_VIEW_STORAGE_KEY, activeWorkspace);
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }, [activeWorkspace]);

  const [isMorningBriefingExpanded, setIsMorningBriefingExpanded] = useState(() => initialStates.morningBriefing ?? true);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(() => initialStates.overview ?? true);
  const [isStrengthExpanded, setIsStrengthExpanded] = useState(() => initialStates.strength ?? true);
  const [isSwimExpanded, setIsSwimExpanded] = useState(() => initialStates.swim ?? true);
  const [isChartExpanded, setIsChartExpanded] = useState(() => initialStates.chart ?? true);
  const [isMapExpanded, setIsMapExpanded] = useState(() => initialStates.map ?? true);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(() => initialStates.details ?? true);
  const [isLapsExpanded, setIsLapsExpanded] = useState(() => initialStates.laps ?? true);
  const [isWPrimeExpanded, setIsWPrimeExpanded] = useState(() => initialStates.wPrime ?? true);
  const [isPowerCurveExpanded, setIsPowerCurveExpanded] = useState(() => initialStates.powerCurve ?? true);
  const [isSessionBiomechanicsExpanded, setIsSessionBiomechanicsExpanded] = useState(() => initialStates.sessionBiomechanics ?? true);
  const [isZonesExpanded, setIsZonesExpanded] = useState(() => initialStates.zones ?? true);
  const [isPmcExpanded, setIsPmcExpanded] = useState(() => initialStates.pmc ?? true);
  const [isTrainingLoadExpanded, setIsTrainingLoadExpanded] = useState(() => initialStates.trainingLoad ?? true);
  const [isVolumeTrendsExpanded, setIsVolumeTrendsExpanded] = useState(() => initialStates.volumeTrends ?? true);
  const [isEfficiencyTrendsExpanded, setIsEfficiencyTrendsExpanded] = useState(() => initialStates.efficiencyTrends ?? true);
  const [isTimeInZoneTrendsExpanded, setIsTimeInZoneTrendsExpanded] = useState(() => initialStates.timeInZoneTrends ?? true);
  const [isSleepExpanded, setIsSleepExpanded] = useState(() => initialStates.sleep ?? true);
  const [isRecoveryStatusExpanded, setIsRecoveryStatusExpanded] = useState(() => initialStates.recoveryStatus ?? true);
  const [isHealthExpanded, setIsHealthExpanded] = useState(() => initialStates.health ?? true);
  const [isCyclingDynamicsExpanded, setIsCyclingDynamicsExpanded] = useState(() => initialStates.cyclingDynamics ?? true);
  const [isCyclingDynamicsChartsExpanded, setIsCyclingDynamicsChartsExpanded] = useState(() => initialStates.cyclingDynamicsCharts ?? true);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(() => initialStates.history ?? true);

  useEffect(() => {
    try {
      const stateMap: PanelStatesMap = {
        morningBriefing: isMorningBriefingExpanded,
        overview: isOverviewExpanded,
        strength: isStrengthExpanded,
        swim: isSwimExpanded,
        chart: isChartExpanded,
        map: isMapExpanded,
        details: isDetailsExpanded,
        laps: isLapsExpanded,
        wPrime: isWPrimeExpanded,
        powerCurve: isPowerCurveExpanded,
        sessionBiomechanics: isSessionBiomechanicsExpanded,
        zones: isZonesExpanded,
        pmc: isPmcExpanded,
        trainingLoad: isTrainingLoadExpanded,
        volumeTrends: isVolumeTrendsExpanded,
        efficiencyTrends: isEfficiencyTrendsExpanded,
        timeInZoneTrends: isTimeInZoneTrendsExpanded,
        sleep: isSleepExpanded,
        recoveryStatus: isRecoveryStatusExpanded,
        health: isHealthExpanded,
        cyclingDynamics: isCyclingDynamicsExpanded,
        cyclingDynamicsCharts: isCyclingDynamicsChartsExpanded,
        history: isHistoryExpanded
      };
      localStorage.setItem(PANEL_STATES_STORAGE_KEY, JSON.stringify(stateMap));
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }, [
    isMorningBriefingExpanded,
    isOverviewExpanded,
    isStrengthExpanded,
    isSwimExpanded,
    isChartExpanded,
    isMapExpanded,
    isDetailsExpanded,
    isLapsExpanded,
    isWPrimeExpanded,
    isPowerCurveExpanded,
    isSessionBiomechanicsExpanded,
    isZonesExpanded,
    isPmcExpanded,
    isTrainingLoadExpanded,
    isVolumeTrendsExpanded,
    isEfficiencyTrendsExpanded,
    isTimeInZoneTrendsExpanded,
    isSleepExpanded,
    isRecoveryStatusExpanded,
    isHealthExpanded,
    isCyclingDynamicsExpanded,
    isCyclingDynamicsChartsExpanded,
    isHistoryExpanded
  ]);

  const toggleAllPanels = (expand: boolean) => {
    setIsMorningBriefingExpanded(expand);
    setIsOverviewExpanded(expand);
    setIsStrengthExpanded(expand);
    setIsSwimExpanded(expand);
    setIsChartExpanded(expand);
    setIsMapExpanded(expand);
    setIsDetailsExpanded(expand);
    setIsLapsExpanded(expand);
    setIsWPrimeExpanded(expand);
    setIsPowerCurveExpanded(expand);
    setIsSessionBiomechanicsExpanded(expand);
    setIsZonesExpanded(expand);
    setIsPmcExpanded(expand);
    setIsTrainingLoadExpanded(expand);
    setIsVolumeTrendsExpanded(expand);
    setIsEfficiencyTrendsExpanded(expand);
    setIsTimeInZoneTrendsExpanded(expand);
    setIsSleepExpanded(expand);
    setIsRecoveryStatusExpanded(expand);
    setIsHealthExpanded(expand);
    setIsCyclingDynamicsExpanded(expand);
    setIsCyclingDynamicsChartsExpanded(expand);
    setIsHistoryExpanded(expand);
  };

  const areAllPanelsCollapsed = 
    !isMorningBriefingExpanded &&
    !isOverviewExpanded && 
    !isStrengthExpanded &&
    !isSwimExpanded &&
    !isChartExpanded && 
    !isMapExpanded && 
    !isDetailsExpanded && 
    !isLapsExpanded && 
    !isWPrimeExpanded && 
    !isPowerCurveExpanded && 
    !isSessionBiomechanicsExpanded && 
    !isZonesExpanded && 
    !isPmcExpanded && 
    !isTrainingLoadExpanded && 
    !isVolumeTrendsExpanded && 
    !isEfficiencyTrendsExpanded &&
    !isTimeInZoneTrendsExpanded &&
    !isSleepExpanded && 
    !isRecoveryStatusExpanded && 
    !isHealthExpanded && 
    !isCyclingDynamicsExpanded &&
    !isCyclingDynamicsChartsExpanded &&
    !isHistoryExpanded;

  return {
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
    isHistoryExpanded, setIsHistoryExpanded,
    activeWorkspace, setActiveWorkspace,
    toggleAllPanels,
    areAllPanelsCollapsed
  };
};
