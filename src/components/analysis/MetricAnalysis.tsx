import React, { useRef, useState, useMemo, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Image, ChartArea, BarChart3, RotateCcw, ZoomOut, ZoomIn } from 'lucide-react';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { MetricLane } from './MetricLane';
import { CombinedMetricChart } from './CombinedMetricChart';
import { cn } from '../../lib/utils';
import { CyclingDataPoint, SportCategory, ZoneDefinition } from '../../types';
import { exportComponentAsImage } from '../../lib/chartExport';
import { calculateLapSummary } from '../../services/metrics';
import { formatPace } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

interface MetricAnalysisProps {
  isChartExpanded: boolean;
  setIsChartExpanded: (expanded: boolean) => void;
  metricsConfig: Record<string, { label: string, color: string, unit: string }>;
  activeMetrics: string[];
  setActiveMetrics: React.Dispatch<React.SetStateAction<string[]>>;
  smoothingWindow: number;
  setSmoothingWindow: (window: number) => void;
  smoothedData: CyclingDataPoint[];
  activePoint: number | null;
  setActivePoint: (index: number | null) => void;
  isPointLocked: boolean;
  setIsPointLocked: (locked: boolean) => void;
  estimatedCp: number | null;
  cp: number;
  manualCP: number | null;
  powerZoneDefinitions: ZoneDefinition[];
  hrZoneDefinitions: ZoneDefinition[];
  maxHR: number;
  cpMode: 'manual' | 'estimated';
  setCpMode: (mode: 'manual' | 'estimated') => void;
  sportCategory?: SportCategory;
}

const formatDurationClock = (seconds: number): string => {
  const safeSec = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const formatClockTime = (ts?: Date | string): string => {
  if (!ts) return '--:--';
  const d = ts instanceof Date ? ts : new Date(ts);
  if (isNaN(d.getTime())) return '--:--';
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

const extractTooltipIndex = (e: any): number | null => {
  if (!e || e.activeTooltipIndex === undefined || e.activeTooltipIndex === null) return null;
  const parsed = typeof e.activeTooltipIndex === 'number'
    ? e.activeTooltipIndex
    : Number(e.activeTooltipIndex);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
};

export const MetricAnalysis: React.FC<MetricAnalysisProps> = ({
  isChartExpanded,
  setIsChartExpanded,
  metricsConfig,
  activeMetrics,
  setActiveMetrics,
  smoothingWindow,
  setSmoothingWindow,
  smoothedData,
  activePoint,
  setActivePoint,
  isPointLocked,
  setIsPointLocked,
  estimatedCp,
  cp,
  manualCP,
  powerZoneDefinitions,
  hrZoneDefinitions,
  maxHR,
  cpMode,
  setCpMode,
  sportCategory = 'cycling'
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartAreaRef = useRef<HTMLDivElement>(null);

  const [viewMode, setViewMode] = useState<'lanes' | 'combined'>('lanes');
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(
    isChartExpanded,
    setIsChartExpanded
  );
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 900
  );

  useEffect(() => {
    if (!isFullscreen) return;
    const handleResize = () => setViewportHeight(window.innerHeight);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isFullscreen]);

  const fullscreenLaneHeight = Math.max(
    200,
    Math.round((Math.max(680, viewportHeight) - 300) / Math.max(1, Math.min(activeMetrics.length, 3)))
  );

  const [zoomRange, setZoomRange] = useState<[number, number] | null>(null);
  const [zoomHistory, setZoomHistory] = useState<[number, number][]>([]);
  const [dragBounds, setDragBounds] = useState<[number, number] | null>(null);

  const dragStartRef = useRef<number | null>(null);
  const dragCurrentRef = useRef<number | null>(null);
  const suppressNextClickRef = useRef(false);

  // Reset zoom only when switching to a different activity dataset (preserves zoom across smoothing changes)
  const firstTimestampKey = useMemo(() => {
    const first = smoothedData[0]?.timestamp;
    if (!first) return 'empty';
    const d = first instanceof Date ? first : new Date(first);
    return isNaN(d.getTime()) ? 'invalid' : String(d.getTime());
  }, [smoothedData]);

  useEffect(() => {
    setZoomRange(null);
    setZoomHistory([]);
    setDragBounds(null);
    dragStartRef.current = null;
    dragCurrentRef.current = null;
  }, [firstTimestampKey, smoothedData.length]);

  const zoomOffset = zoomRange ? zoomRange[0] : 0;

  const visibleData = useMemo(() => {
    if (!zoomRange) return smoothedData;
    const start = Math.max(0, Math.min(zoomRange[0], smoothedData.length - 1));
    const end = Math.max(start, Math.min(zoomRange[1], smoothedData.length - 1));
    return smoothedData.slice(start, end + 1);
  }, [smoothedData, zoomRange]);

  const localActivePoint = useMemo(() => {
    if (activePoint === null) return null;
    if (!zoomRange) return activePoint;
    if (activePoint < zoomRange[0] || activePoint > zoomRange[1]) return null;
    return activePoint - zoomRange[0];
  }, [activePoint, zoomRange]);

  const activeDragRange = useMemo<[number, number] | null>(() => {
    if (!dragBounds) return null;
    const a = Math.min(dragBounds[0], dragBounds[1]);
    const b = Math.max(dragBounds[0], dragBounds[1]);
    if (b - a < 2) return null;
    return [a, b];
  }, [dragBounds]);

  const commitDragSelection = useCallback(() => {
    const startIdx = dragStartRef.current;
    const endIdx = dragCurrentRef.current;

    dragStartRef.current = null;
    dragCurrentRef.current = null;
    setDragBounds(null);

    if (startIdx === null || endIdx === null) return;
    const a = Math.max(0, Math.min(startIdx, endIdx));
    const b = Math.min(visibleData.length - 1, Math.max(startIdx, endIdx));

    if (b - a >= 3) {
      const nextRange: [number, number] = [zoomOffset + a, zoomOffset + b];
      setZoomHistory(prev => (zoomRange ? [...prev, zoomRange] : prev));
      setZoomRange(nextRange);

      if (activePoint !== null && (activePoint < nextRange[0] || activePoint > nextRange[1])) {
        setIsPointLocked(false);
        setActivePoint(null);
      }

      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 50);
    }
  }, [visibleData.length, zoomOffset, zoomRange, activePoint, setActivePoint, setIsPointLocked]);

  useEffect(() => {
    const handleWindowMouseUp = () => {
      if (dragStartRef.current !== null) {
        commitDragSelection();
      }
    };
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => window.removeEventListener('mouseup', handleWindowMouseUp);
  }, [commitDragSelection]);

  const handleResetZoom = useCallback(() => {
    setZoomRange(null);
    setZoomHistory([]);
    setDragBounds(null);
    dragStartRef.current = null;
    dragCurrentRef.current = null;
  }, []);

  const handleStepZoomOut = useCallback(() => {
    if (zoomHistory.length > 0) {
      const prev = zoomHistory[zoomHistory.length - 1];
      setZoomHistory(h => h.slice(0, -1));
      setZoomRange(prev);
    } else {
      handleResetZoom();
    }
  }, [zoomHistory, handleResetZoom]);

  const handleChartMouseDown = useCallback((e: any) => {
    const idx = extractTooltipIndex(e);
    if (idx !== null) {
      dragStartRef.current = idx;
      dragCurrentRef.current = idx;
      setDragBounds([idx, idx]);
    }
  }, []);

  const handleChartMouseMove = useCallback((e: any) => {
    const idx = extractTooltipIndex(e);
    if (idx === null) return;

    if (dragStartRef.current !== null) {
      dragCurrentRef.current = idx;
      setDragBounds([dragStartRef.current, idx]);
    }

    if (!isPointLocked) {
      setActivePoint(zoomOffset + idx);
    }
  }, [isPointLocked, setActivePoint, zoomOffset]);

  const handleChartMouseUp = useCallback((e: any) => {
    const idx = extractTooltipIndex(e);
    if (idx !== null && dragStartRef.current !== null) {
      dragCurrentRef.current = idx;
    }
    if (dragStartRef.current !== null) {
      commitDragSelection();
    }
  }, [commitDragSelection]);

  const handleChartMouseLeave = useCallback(() => {
    if (!isPointLocked && dragStartRef.current === null) {
      setActivePoint(null);
    }
  }, [isPointLocked, setActivePoint]);

  const handleChartClick = useCallback((e: any) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    const idx = extractTooltipIndex(e);
    if (idx !== null) {
      const globalIdx = zoomOffset + idx;
      if (isPointLocked && activePoint === globalIdx) {
        setIsPointLocked(false);
        setActivePoint(null);
      } else {
        setIsPointLocked(true);
        setActivePoint(globalIdx);
      }
    }
  }, [activePoint, isPointLocked, setActivePoint, setIsPointLocked, zoomOffset]);

  const sliceSummary = useMemo(() => {
    if (!zoomRange || visibleData.length < 2) return null;
    const lap = calculateLapSummary(visibleData, 0);
    const hasPower = visibleData.some(p => typeof p.power === 'number' && p.power > 0);
    const durationSec = lap.duration > 0 ? lap.duration : visibleData.length - 1;
    const workKj = hasPower && lap.avgPower > 0 ? Math.round((lap.avgPower * durationSec) / 1000) : null;
    const usePace = sportCategory === 'running' || sportCategory === 'hiking' || sportCategory === 'swimming';
    const avgSpeedVal = lap.avgSpeed && lap.avgSpeed > 0 ? lap.avgSpeed : null;
    const paceSecPerKm = avgSpeedVal ? 3600 / avgSpeedVal : null;

    return {
      startClock: formatClockTime(visibleData[0]?.timestamp),
      endClock: formatClockTime(visibleData[visibleData.length - 1]?.timestamp),
      durationFormatted: formatDurationClock(durationSec),
      distanceKm: lap.distance > 0 ? (lap.distance / 1000).toFixed(2) : null,
      avgPower: hasPower && lap.avgPower > 0 ? Math.round(lap.avgPower) : null,
      xPower: hasPower && lap.xPower && lap.xPower > 0 ? Math.round(lap.xPower) : null,
      workKj,
      avgHR: lap.avgHeartRate && lap.avgHeartRate > 0 ? Math.round(lap.avgHeartRate) : null,
      maxHR: lap.maxHeartRate && lap.maxHeartRate > 0 ? Math.round(lap.maxHeartRate) : null,
      avgCadence: lap.avgCadence && lap.avgCadence > 0 ? Math.round(lap.avgCadence) : null,
      cadenceUnit: sportCategory === 'swimming' || sportCategory === 'rowing' ? 'SPM' : 'RPM',
      usePace,
      paceFormatted: paceSecPerKm ? formatPace(paceSecPerKm) : null,
      avgSpeedFormatted: avgSpeedVal ? avgSpeedVal.toFixed(1) : null,
      totalAscent: lap.totalAscent > 0 ? Math.round(lap.totalAscent) : null
    };
  }, [zoomRange, visibleData, sportCategory]);

  const exportActions: ExportAction[] = [
    {
      label: 'Full Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_MetricAnalysis_Full_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      }
    },
    {
      label: 'Chart Area (PNG)',
      icon: ChartArea,
      onClick: async () => {
        if (chartAreaRef.current) {
          const fileName = `Velo_MetricAnalysis_Chart_${new Date().getTime()}.png`;
          await exportComponentAsImage(chartAreaRef.current, fileName);
        }
      }
    }
  ];

  const toggleMetric = (key: string) => {
    setActiveMetrics(prev => {
      const next = prev.includes(key) 
        ? (prev.length > 1 ? prev.filter(m => m !== key) : prev)
        : [...prev, key];
      const order = Object.keys(metricsConfig);
      return [...next].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    });
  };

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader 
        icon={BarChart3}
        title="Metric Analysis"
        description={
          sportCategory === 'cycling'
            ? "Deep dive into your performance data with synchronized power, heart rate, and pacing charts"
            : "Deep dive into synchronized telemetry channels including pace, heart rate, cadence, and elevation"
        }
        isExpanded={isChartExpanded}
        onToggle={() => setIsChartExpanded(!isChartExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: "Metric Analysis",
          description: sportCategory === 'cycling'
            ? "Explore point-by-point data for Power, W' Balance, Heart Rate, Cadence, Speed, Altitude, and Slope in stacked Lanes or a single overlaid Combined chart. Click and drag horizontally to zoom into an interval and view live slice metrics; double-click or press Reset Zoom to return to the full session."
            : "Explore point-by-point telemetry channels in stacked Lanes or a single overlaid Combined chart. Click and drag horizontally to zoom into a specific interval and view live slice metrics; double-click or press Reset Zoom to restore the full workout."
        }}
      />
      
      <AnimatePresence>
        {isChartExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={isFullscreen ? 'flex flex-col flex-1 min-h-0 overflow-visible' : undefined}
          >
            <div className="flex flex-col gap-4 mb-5 sm:mb-6 export-ignore">
              {/* Category: Ride / Session Metrics */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 w-full">
                <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted ml-1 sm:ml-0 shrink-0 w-24">
                  {sportCategory === 'cycling' ? 'Ride Metrics' : 'Session Metrics'}
                </span>
                <div className="flex items-center overflow-x-auto pb-1 sm:pb-0 gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border scrollbar-hide no-scrollbar max-w-full">
                  {Object.entries(metricsConfig).map(([key, config]) => {
                    const typedConfig = config as { label: string, color: string, unit: string };
                    const isActive = activeMetrics.includes(key);
                    return (
                      <button
                        key={key}
                        onClick={() => toggleMetric(key)}
                        className={cn(
                          "flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                          isActive 
                            ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                            : "text-app-muted hover:text-app-text"
                        )}
                      >
                        {!isActive && (
                          <div 
                            className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full flex-shrink-0" 
                            style={{ backgroundColor: typedConfig.color }} 
                          />
                        )}
                        {typedConfig.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category: Smoothing & View Mode Controls + Drag-Zoom Hint */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted ml-1 sm:ml-0 shrink-0 w-24">
                      Smoothing
                    </span>
                    <div className="flex items-center overflow-x-auto pb-1 sm:pb-0 gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border no-scrollbar shrink-0">
                      {[1, 3, 10, 30, 60].map((window) => (
                        <button
                          key={window}
                          type="button"
                          onClick={() => setSmoothingWindow(window)}
                          className={cn(
                            "px-2.5 sm:px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                            smoothingWindow === window 
                              ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                              : "text-app-muted hover:text-app-text"
                          )}
                        >
                          {window === 1 ? 'Raw' : `${window}S`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted ml-1 sm:ml-0 shrink-0 w-24 sm:w-auto">
                      Layout
                    </span>
                    <div className="inline-flex items-center bg-app-bg/50 p-1 rounded-full border border-app-border shrink-0 w-fit">
                      {(['lanes', 'combined'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setViewMode(mode)}
                          className={cn(
                            "px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                            viewMode === mode
                              ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                              : "text-app-muted hover:text-app-text"
                          )}
                        >
                          {mode === 'lanes' ? 'Lanes' : 'Combined'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {!zoomRange && (
                  <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-app-muted shrink-0">
                    <ZoomIn className="w-3.5 h-3.5 text-orange-500/80" />
                    <span>Drag across chart to zoom interval</span>
                  </div>
                )}
              </div>
            </div>

            {/* Interval Slice Summary Strip (visible when zoomed into a range) */}
            <AnimatePresence>
              {sliceSummary && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="mb-4 p-3 sm:p-4 rounded-2xl bg-app-bg/60 border border-orange-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4"
                >
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-orange-500">
                        Interval Slice ({sliceSummary.startClock} – {sliceSummary.endClock})
                      </span>
                      <span className="text-sm font-mono font-bold text-app-text tabular-nums" style={{ color: METRIC_COLORS.duration.hex }}>
                        {sliceSummary.durationFormatted}
                        {sliceSummary.distanceKm && (
                          <span className="text-app-text ml-2.5" style={{ color: METRIC_COLORS.distance.hex }}>
                            {sliceSummary.distanceKm} <span className="text-[10px] uppercase">KM</span>
                          </span>
                        )}
                      </span>
                    </div>

                    {sliceSummary.avgPower !== null && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                          Avg / xPower
                        </span>
                        <span className="text-sm font-mono font-bold tabular-nums" style={{ color: METRIC_COLORS.power.hex }}>
                          {sliceSummary.avgPower} <span className="text-[10px] uppercase">W</span>
                          {sliceSummary.xPower !== null && (
                            <span className="text-app-muted font-medium text-xs ml-1.5">
                              (XP {sliceSummary.xPower} W)
                            </span>
                          )}
                          {sliceSummary.workKj !== null && sliceSummary.workKj > 0 && (
                            <span className="text-app-muted font-medium text-xs ml-1.5">
                              · {sliceSummary.workKj} KJ
                            </span>
                          )}
                        </span>
                      </div>
                    )}

                    {sliceSummary.avgHR !== null && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                          Heart Rate
                        </span>
                        <span className="text-sm font-mono font-bold tabular-nums" style={{ color: METRIC_COLORS.heartRate.hex }}>
                          {sliceSummary.avgHR} <span className="text-[10px] uppercase">BPM</span>
                          {sliceSummary.maxHR !== null && (
                            <span className="text-app-muted font-medium text-xs ml-1.5">
                              (MAX {sliceSummary.maxHR})
                            </span>
                          )}
                        </span>
                      </div>
                    )}

                    {sliceSummary.avgCadence !== null && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                          Cadence
                        </span>
                        <span className="text-sm font-mono font-bold tabular-nums" style={{ color: METRIC_COLORS.cadence.hex }}>
                          {sliceSummary.avgCadence} <span className="text-[10px] uppercase">{sliceSummary.cadenceUnit}</span>
                        </span>
                      </div>
                    )}

                    {sliceSummary.usePace && sliceSummary.paceFormatted ? (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                          Avg Pace
                        </span>
                        <span className="text-sm font-mono font-bold tabular-nums" style={{ color: METRIC_COLORS.pace.hex }}>
                          {sliceSummary.paceFormatted} <span className="text-[10px] uppercase">/KM</span>
                        </span>
                      </div>
                    ) : sliceSummary.avgSpeedFormatted && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                          Avg Speed
                        </span>
                        <span className="text-sm font-mono font-bold tabular-nums" style={{ color: METRIC_COLORS.speed.hex }}>
                          {sliceSummary.avgSpeedFormatted} <span className="text-[10px] uppercase">KM/H</span>
                        </span>
                      </div>
                    )}

                    {sliceSummary.totalAscent !== null && (
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                          Ascent
                        </span>
                        <span className="text-sm font-mono font-bold tabular-nums" style={{ color: METRIC_COLORS.elevationGain.hex }}>
                          +{sliceSummary.totalAscent} <span className="text-[10px] uppercase">M</span>
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 export-ignore">
                    {zoomHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={handleStepZoomOut}
                        title="Step out one zoom level"
                        className="flex items-center gap-1.5 px-3 py-2.5 rounded-full bg-app-card border border-app-border text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-app-text hover:border-orange-500/30 transition-all"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                        <span>Zoom Out</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetZoom}
                      title="Return to full session (or double-click chart)"
                      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-orange-500 text-black text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-orange-500/20 hover:bg-orange-400 transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Zoom</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div
              ref={chartAreaRef}
              onDoubleClick={() => {
                if (zoomRange) handleResetZoom();
              }}
              className={cn(
                "flex flex-col border border-app-border/50 rounded-2xl overflow-hidden bg-app-bg/20 select-none cursor-crosshair",
                isFullscreen && "flex-1 min-h-0"
              )}
            >
              {viewMode === 'combined' ? (
                <CombinedMetricChart
                  activeMetrics={activeMetrics}
                  metricsConfig={metricsConfig}
                  data={visibleData}
                  activePoint={localActivePoint}
                  dragSelectionRange={activeDragRange}
                  onMouseDown={handleChartMouseDown}
                  onMouseMove={handleChartMouseMove}
                  onMouseUp={handleChartMouseUp}
                  onMouseLeave={handleChartMouseLeave}
                  onClick={handleChartClick}
                  syncId="activity-sync"
                  estimatedCp={estimatedCp}
                  manualCP={manualCP}
                  showCP={cpMode === 'manual'}
                  showECP={cpMode === 'estimated'}
                  isFullscreen={isFullscreen}
                />
              ) : (
                activeMetrics.map((metric, index) => (
                  <MetricLane 
                    key={metric}
                    metric={metric}
                    config={metricsConfig[metric] || { label: metric.toUpperCase(), color: '#f97316', unit: '' }}
                    data={visibleData}
                    activePoint={localActivePoint}
                    dragSelectionRange={activeDragRange}
                    onMouseDown={handleChartMouseDown}
                    onMouseMove={handleChartMouseMove}
                    onMouseUp={handleChartMouseUp}
                    onMouseLeave={handleChartMouseLeave}
                    onClick={handleChartClick}
                    isLast={index === activeMetrics.length - 1}
                    syncId="activity-sync"
                    height={
                      metric === 'riderPosition'
                        ? isFullscreen
                          ? 110
                          : 90
                        : isFullscreen
                        ? fullscreenLaneHeight
                        : 160
                    }
                    estimatedCp={estimatedCp}
                    cp={cp}
                    manualCP={manualCP}
                    powerZoneDefinitions={powerZoneDefinitions}
                    hrZoneDefinitions={hrZoneDefinitions}
                    maxHR={maxHR}
                    showCP={cpMode === 'manual'}
                    showECP={cpMode === 'estimated'}
                  />
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};

