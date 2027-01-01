import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Area,
  Line,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import { DEFAULT_FALLBACK_CP } from '../../services/metrics';
import { formatPace } from '../../services/sportUtils';
import { METRIC_COLORS } from '../../constants/metricColors';

const ReferenceAreaAny = ReferenceArea as any;
const ReferenceLineAny = ReferenceLine as any;

interface MetricConfigItem {
  label: string;
  color: string;
  unit: string;
}

interface CombinedMetricChartProps {
  activeMetrics: string[];
  metricsConfig: Record<string, MetricConfigItem>;
  data: any[];
  activePoint: number | null;
  onMouseMove: (e: any) => void;
  onMouseLeave: () => void;
  onMouseDown?: (e: any) => void;
  onMouseUp?: (e: any) => void;
  onClick: (e: any) => void;
  dragSelectionRange?: [number, number] | null;
  syncId: string;
  estimatedCp?: number | null;
  manualCP?: number | null;
  showCP?: boolean;
  showECP?: boolean;
  isFullscreen?: boolean;
}

const formatMetricValue = (
  metric: string,
  val: any,
  unit: string
): string | null => {
  if (val === null || val === undefined) return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  if (unit === 'KJ') return (num / 1000).toFixed(1);
  if (metric === 'pace') return formatPace(num * 60);
  if (metric === 'speed' || metric === 'slope') return num.toFixed(1);
  return Math.round(num).toString();
};

const formatAxisTick = (metric: string, val: any, unit: string): string => {
  const num = Number(val);
  if (!Number.isFinite(num)) return '';
  if (unit === 'KJ') return (num / 1000).toFixed(1);
  if (metric === 'pace') return formatPace(num * 60);
  if (metric === 'wPrimeBalance' && Math.abs(num) >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  if (metric === 'slope') return `${num > 0 ? '+' : ''}${Math.round(num)}%`;
  return Math.round(num).toString();
};

const formatClockTime = (val?: Date | string): string => {
  if (!val) return '';
  const d = val instanceof Date ? val : new Date(val);
  if (isNaN(d.getTime())) return '';
  return `${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`;
};

export const CombinedMetricChart: React.FC<CombinedMetricChartProps> = ({
  activeMetrics,
  metricsConfig,
  data,
  activePoint,
  onMouseMove,
  onMouseLeave,
  onMouseDown,
  onMouseUp,
  onClick,
  dragSelectionRange = null,
  syncId,
  estimatedCp,
  manualCP,
  showCP = true,
  showECP = true,
  isFullscreen = false,
}) => {
  const primaryMetric = activeMetrics[0] ?? null;
  const secondaryMetric = activeMetrics.length > 1 ? activeMetrics[1] : null;
  const isCompact = typeof window !== 'undefined' && window.innerWidth < 768;

  const avgValues = useMemo(() => {
    const avgs: Record<string, string | null> = {};
    for (const metric of activeMetrics) {
      const cfg = metricsConfig[metric] || { label: metric.toUpperCase(), color: METRIC_COLORS.power.hex, unit: '' };
      let sum = 0;
      let count = 0;
      for (const pt of data) {
        const v = pt?.[metric];
        if (typeof v === 'number' && Number.isFinite(v)) {
          sum += v;
          count++;
        }
      }
      avgs[metric] = count > 0 ? formatMetricValue(metric, sum / count, cfg.unit) : null;
    }
    return avgs;
  }, [activeMetrics, data, metricsConfig]);

  const activeDataPoint = activePoint !== null && data[activePoint] ? data[activePoint] : null;

  const cpRefValue = showECP
    ? estimatedCp || DEFAULT_FALLBACK_CP
    : showCP
    ? manualCP && manualCP > 0
      ? manualCP
      : estimatedCp || DEFAULT_FALLBACK_CP
    : null;

  return (
    <div className={isFullscreen ? 'flex flex-col flex-1 min-h-0' : 'flex flex-col'}>
      {/* Live Readout / Legend Header Strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3 pb-2 border-b border-app-border/30 bg-app-bg/10 pointer-events-none">
        {activeMetrics.map((metric, idx) => {
          const cfg = metricsConfig[metric] || {
            label: metric.toUpperCase(),
            color: METRIC_COLORS.power.hex,
            unit: '',
          };
          const liveVal = activeDataPoint
            ? formatMetricValue(metric, activeDataPoint[metric], cfg.unit)
            : null;
          const displayVal = liveVal ?? avgValues[metric];
          const isAvgFallback = !liveVal && Boolean(avgValues[metric]);
          const axisHint = idx === 0 ? 'L' : idx === 1 ? 'R' : null;

          return (
            <div key={metric} className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: cfg.color }}
              />
              <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted whitespace-nowrap">
                {cfg.label}
                {axisHint && (
                  <span className="opacity-50 ml-1">({axisHint})</span>
                )}
              </span>
              {displayVal !== null && displayVal !== undefined && (
                <span className="text-xs font-mono font-bold text-app-text tabular-nums whitespace-nowrap">
                  {isAvgFallback && (
                    <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-app-muted mr-1">
                      AVG
                    </span>
                  )}
                  {displayVal}
                  {cfg.unit && (
                    <span className="text-[10px] font-sans font-bold uppercase text-app-muted ml-0.5">
                      {cfg.unit}
                    </span>
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Unified Multi-Axis Chart Canvas */}
      <div
        className={
          isFullscreen
            ? 'flex-1 w-full min-w-0 h-[calc(100vh-280px)] min-h-[420px]'
            : 'w-full min-w-0 h-[320px] sm:h-[380px] md:h-[420px]'
        }
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={300}>
          <ComposedChart
            data={data}
            syncId={syncId}
            margin={{
              top: 18,
              right: secondaryMetric ? (isCompact ? 4 : 10) : isCompact ? 10 : 24,
              left: isCompact ? -6 : 6,
              bottom: isCompact ? 10 : 18,
            }}
            onMouseMove={onMouseMove}
            onMouseLeave={onMouseLeave}
            onMouseDown={onMouseDown}
            onMouseUp={onMouseUp}
            onClick={onClick}
          >
            <defs>
              {activeMetrics.map((metric) => {
                const cfg = metricsConfig[metric];
                const color = cfg?.color || METRIC_COLORS.power.hex;
                const isBgAlt = metric === 'altitude' && metric !== primaryMetric;
                return (
                  <linearGradient key={metric} id={`combined-grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={color} stopOpacity={isBgAlt ? 0.1 : 0.18} />
                    <stop offset="95%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                );
              })}
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--app-border)"
              vertical={false}
              opacity={0.35}
            />

            <XAxis
              dataKey="timestamp"
              stroke="var(--app-muted)"
              fontSize={10}
              tickLine={false}
              axisLine={false}
              dy={8}
              tick={{ fill: 'var(--app-muted)' }}
              tickFormatter={formatClockTime}
            />

            {/* Independent Y-Axis per active metric so every trace fills the canvas proportionally */}
            {activeMetrics.map((metric, idx) => {
              const cfg = metricsConfig[metric] || {
                label: metric.toUpperCase(),
                color: METRIC_COLORS.power.hex,
                unit: '',
              };
              const isPrimary = idx === 0;
              const isSecondary = idx === 1;
              const isHidden = !isPrimary && !isSecondary;

              return (
                <YAxis
                  key={metric}
                  yAxisId={metric}
                  orientation={isSecondary ? 'right' : 'left'}
                  hide={isHidden}
                  reversed={metric === 'pace'}
                  axisLine={false}
                  tickLine={false}
                  fontSize={10}
                  stroke={isHidden ? 'var(--app-muted)' : cfg.color}
                  tick={{ fill: cfg.color, fontSize: 10 }}
                  width={isCompact ? 40 : 54}
                  domain={
                    metric === 'slope'
                      ? [
                          (dataMin: number) =>
                            Math.floor(Math.min(Number.isFinite(dataMin) ? dataMin : -5, -5) / 5) * 5,
                          (dataMax: number) =>
                            Math.ceil(Math.max(Number.isFinite(dataMax) ? dataMax : 5, 5) / 5) * 5,
                        ]
                      : ['auto', 'auto']
                  }
                  tickFormatter={(val) => formatAxisTick(metric, val, cfg.unit)}
                />
              );
            })}

            {/* Slope zero reference line when slope is primary */}
            {primaryMetric === 'slope' && (
              <ReferenceLineAny
                yAxisId="slope"
                y={0}
                stroke="var(--app-border)"
                strokeOpacity={0.5}
                strokeWidth={1}
              />
            )}

            {/* CP Reference Line when Power is active */}
            {activeMetrics.includes('power') && cpRefValue && (
              <ReferenceLineAny
                yAxisId="power"
                y={cpRefValue}
                stroke="var(--app-muted)"
                strokeDasharray="4 4"
                strokeOpacity={0.55}
                strokeWidth={1.5}
              />
            )}

            {/* Active Drag-Zoom Selection Highlight */}
            {dragSelectionRange &&
              primaryMetric &&
              data[dragSelectionRange[0]]?.timestamp &&
              data[dragSelectionRange[1]]?.timestamp && (
                <ReferenceAreaAny
                  yAxisId={primaryMetric}
                  x1={data[dragSelectionRange[0]].timestamp}
                  x2={data[dragSelectionRange[1]].timestamp}
                  fill={METRIC_COLORS.power.hex}
                  fillOpacity={0.14}
                  stroke={METRIC_COLORS.power.hex}
                  strokeOpacity={0.5}
                  strokeDasharray="3 3"
                />
              )}

            {/* Active Scrubber Needle */}
            {activePoint !== null &&
              primaryMetric &&
              data[activePoint]?.timestamp && (
                <ReferenceLineAny
                  yAxisId={primaryMetric}
                  x={data[activePoint].timestamp}
                  stroke="var(--app-muted)"
                  strokeOpacity={0.85}
                  strokeWidth={1}
                />
              )}

            <Tooltip
              isAnimationActive={false}
              cursor={false}
              content={({ active, payload, label }) => {
                if (isCompact || !active || !payload || payload.length === 0) return null;
                return (
                  <div
                    className="rounded-xl px-3 py-2.5 shadow-xl min-w-[165px]"
                    style={{
                      backgroundColor: 'var(--app-tooltip-bg)',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                      border: '1px solid var(--app-border)',
                      fontSize: '12px',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                    }}
                  >
                    <div className="text-[10px] font-bold uppercase tracking-widest text-app-muted mb-1.5 pb-1 border-b border-app-border/60">
                      {formatClockTime(label as Date | string) || 'Point'}
                    </div>
                    <div className="space-y-1">
                      {activeMetrics.map((metric) => {
                        const cfg = metricsConfig[metric];
                        if (!cfg) return null;
                        const entry = payload.find((p) => p.dataKey === metric);
                        const formatted = formatMetricValue(metric, entry?.value, cfg.unit);
                        return (
                          <div key={metric} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-app-muted">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: cfg.color }}
                              />
                              {cfg.label}
                            </span>
                            <span className="font-mono font-bold text-xs text-app-text tabular-nums">
                              {formatted ?? '--'}
                              {formatted !== null && cfg.unit && (
                                <span className="text-[10px] font-sans font-bold uppercase text-app-muted ml-1">
                                  {cfg.unit}
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }}
            />

            {/* Render altitude background fill first if not primary so lines remain crisp above it */}
            {activeMetrics
              .filter((m) => m === 'altitude' && m !== primaryMetric)
              .map((metric) => {
                const cfg = metricsConfig[metric];
                const color = cfg?.color || METRIC_COLORS.altitude.hex;
                return (
                  <Area
                    key={metric}
                    yAxisId={metric}
                    type="monotone"
                    dataKey={metric}
                    name={cfg?.label || metric.toUpperCase()}
                    stroke={color}
                    strokeWidth={1.25}
                    strokeOpacity={0.65}
                    fill={`url(#combined-grad-${metric})`}
                    fillOpacity={1}
                    dot={false}
                    activeDot={{ r: 4, fill: color, strokeWidth: 0 }}
                    connectNulls
                    isAnimationActive={false}
                  />
                );
              })}

            {/* Render primary metric as filled Area */}
            {primaryMetric && (() => {
              const cfg = metricsConfig[primaryMetric];
              const color = cfg?.color || METRIC_COLORS.power.hex;
              return (
                <Area
                  key={primaryMetric}
                  yAxisId={primaryMetric}
                  type="monotone"
                  dataKey={primaryMetric}
                  name={cfg?.label || primaryMetric.toUpperCase()}
                  stroke={color}
                  strokeWidth={2}
                  fill={`url(#combined-grad-${primaryMetric})`}
                  fillOpacity={1}
                  dot={false}
                  activeDot={{ r: 4.5, fill: color, strokeWidth: 0 }}
                  connectNulls
                  isAnimationActive={false}
                />
              );
            })()}

            {/* Render all remaining overlaid metrics as crisp Lines */}
            {activeMetrics
              .filter((m) => m !== primaryMetric && m !== 'altitude')
              .map((metric) => {
                const cfg = metricsConfig[metric];
                const color = cfg?.color || METRIC_COLORS.power.hex;
                return (
                  <Line
                    key={metric}
                    yAxisId={metric}
                    type="monotone"
                    dataKey={metric}
                    name={cfg?.label || metric.toUpperCase()}
                    stroke={color}
                    strokeWidth={1.75}
                    dot={false}
                    activeDot={{ r: 4, fill: color, strokeWidth: 0 }}
                    connectNulls
                    isAnimationActive={false}
                  />
                );
              })}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
