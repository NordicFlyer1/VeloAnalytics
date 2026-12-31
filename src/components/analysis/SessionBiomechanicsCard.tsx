import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mountain, Image } from 'lucide-react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { ActivitySummary, CyclingDataPoint } from '../../types';
import { SectionHeader, ExportAction } from '../ui/SectionHeader';
import { PanelFrame, usePanelFullscreen } from '../ui/PanelFrame';
import { exportComponentAsImage } from '../../lib/chartExport';
import { formatNumericalDuration, cn } from '../../lib/utils';
import { METRIC_COLORS } from '../../constants/metricColors';
import {
  CadenceRefMode,
  QuadrantPoint,
  computeQuadrantAnalysis,
  detectClimbsAdaptive,
} from '../../services/biomechanicsService';

interface SessionBiomechanicsCardProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  summary: ActivitySummary;
  data: CyclingDataPoint[];
  cp: number;
  userWeight: number;
  weightUnit: 'kg' | 'lbs';
}

type BiomechTab = 'quadrant' | 'climb';

export const SessionBiomechanicsCard: React.FC<SessionBiomechanicsCardProps> = ({
  isExpanded,
  setIsExpanded,
  summary,
  data,
  cp,
  userWeight,
  weightUnit,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isExpanded, setIsExpanded);

  const hasPowerCadence = useMemo(
    () =>
      data.some(
        (p) =>
          typeof p.power === 'number' &&
          p.power > 0 &&
          typeof p.cadence === 'number' &&
          p.cadence > 0
      ),
    [data]
  );

  const [activeTab, setActiveTab] = useState<BiomechTab>(() =>
    hasPowerCadence ? 'quadrant' : 'climb'
  );
  const [cadenceRefMode, setCadenceRefMode] = useState<CadenceRefMode>('85rpm');

  const weightKg = useMemo(() => {
    if (!userWeight || userWeight <= 0) return 0;
    return weightUnit === 'lbs' ? userWeight * 0.453592 : userWeight;
  }, [userWeight, weightUnit]);

  const quadrantStats = useMemo(
    () => computeQuadrantAnalysis(data, summary, cp, cadenceRefMode),
    [data, summary, cp, cadenceRefMode]
  );

  const climbs = useMemo(
    () => detectClimbsAdaptive(data, weightKg),
    [data, weightKg]
  );

  const bestClimbVam = useMemo(
    () => (climbs.length > 0 ? Math.max(...climbs.map((c) => c.vam)) : 0),
    [climbs]
  );

  const exportActions: ExportAction[] = [
    {
      label: 'Panel (PNG)',
      icon: Image,
      onClick: async () => {
        if (containerRef.current) {
          const fileName = `Velo_BiomechanicsVAM_${summary.name || 'Session'}_${new Date().getTime()}.png`;
          await exportComponentAsImage(containerRef.current, fileName);
        }
      },
    },
  ];

  return (
    <PanelFrame ref={containerRef} isFullscreen={isFullscreen}>
      <SectionHeader
        icon={Mountain}
        title="Biomechanics & Climb VAM"
        description="Torque-Cadence Quadrant force profile and sustained climb vertical ascent speed (M/H)"
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exportActions={exportActions}
        infoContent={{
          title: 'Quadrant Analysis & Climb VAM',
          description:
            'Quadrant Analysis plots Mean Effective Crank Torque (N·M) against Cadence (RPM) centered around your threshold CP force line: Q1 Sprint/Surge (High Force/Fast), Q2 Climbing/Grinding (High Force/Slow), Q3 Recovery (Low Force/Slow), and Q4 Tempo Spin (Low Force/Fast). Climb VAM (Velocità Ascensionale Media) measures sustained vertical ascent rate in meters per hour (M/H).',
        }}
      />

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={cn('space-y-6', isFullscreen && 'overflow-visible flex-1')}
          >
            {/* Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center bg-app-bg/50 p-1 rounded-full border border-app-border">
                <button
                  type="button"
                  onClick={() => setActiveTab('quadrant')}
                  className={cn(
                    'px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all',
                    activeTab === 'quadrant'
                      ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                      : 'text-app-muted hover:text-app-text'
                  )}
                >
                  Quadrant Analysis
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('climb')}
                  className={cn(
                    'px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all',
                    activeTab === 'climb'
                      ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                      : 'text-app-muted hover:text-app-text'
                  )}
                >
                  Climb VAM {climbs.length > 0 ? `(${climbs.length})` : ''}
                </button>
              </div>

              {activeTab === 'quadrant' && quadrantStats && (
                <div className="inline-flex items-center bg-app-bg/50 p-1 rounded-full border border-app-border">
                  <button
                    type="button"
                    onClick={() => setCadenceRefMode('85rpm')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all',
                      cadenceRefMode === '85rpm'
                        ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                        : 'text-app-muted hover:text-app-text'
                    )}
                  >
                    85 RPM Ref
                  </button>
                  <button
                    type="button"
                    onClick={() => setCadenceRefMode('session')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all',
                      cadenceRefMode === 'session'
                        ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                        : 'text-app-muted hover:text-app-text'
                    )}
                  >
                    Session Avg ({quadrantStats.sessionAvgCad} RPM)
                  </button>
                </div>
              )}
            </div>

            {activeTab === 'quadrant' ? (
              !quadrantStats ? (
                <div className={cn('flex flex-col items-center justify-center text-center bg-app-bg/20 border border-app-border/50 rounded-2xl p-8 space-y-2', isFullscreen ? 'h-[calc(100vh-370px)] min-h-[300px]' : 'h-[300px]')}>
                  <p className="text-xs font-bold uppercase tracking-widest text-app-muted">
                    Power &amp; Cadence Telemetry Required
                  </p>
                  <p className="text-[11px] text-app-muted max-w-md">
                    Quadrant Analysis requires paired power (W) and cadence (RPM) samples from a power meter or smart trainer.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="bg-app-bg/20 border border-app-border/50 rounded-2xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        Crosshair: {quadrantStats.refCadence} RPM • {quadrantStats.refTorque} N·M (CP Force)
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        Peak Torque: {quadrantStats.maxTorque} N·M
                      </span>
                    </div>
                    <div className={cn('w-full min-w-0 min-h-[340px]', isFullscreen ? 'h-[calc(100vh-370px)]' : 'h-[340px]')}>
                      <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={340}>
                        <ScatterChart margin={{ top: 16, right: 20, bottom: 12, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--app-border)" />
                          <XAxis
                            type="number"
                            dataKey="cadence"
                            name="Cadence"
                            unit=" RPM"
                            domain={['auto', 'auto']}
                            stroke="var(--app-muted)"
                            fontSize={10}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            type="number"
                            dataKey="torque"
                            name="Torque"
                            unit=" N·M"
                            domain={[0, 'auto']}
                            stroke="var(--app-muted)"
                            fontSize={10}
                            axisLine={false}
                            tickLine={false}
                          />
                          <ZAxis type="number" dataKey="power" range={[18, 42]} name="Power" />
                          <ReferenceLine
                            x={quadrantStats.refCadence}
                            stroke="var(--app-muted)"
                            strokeDasharray="4 4"
                            strokeOpacity={0.75}
                          />
                          <ReferenceLine
                            y={quadrantStats.refTorque}
                            stroke="var(--app-muted)"
                            strokeDasharray="4 4"
                            strokeOpacity={0.75}
                          />
                          <Tooltip
                            cursor={{ strokeDasharray: '3 3' }}
                            contentStyle={{
                              backgroundColor: 'var(--app-tooltip-bg)',
                              backdropFilter: 'blur(8px)',
                              WebkitBackdropFilter: 'blur(8px)',
                              border: '1px solid var(--app-border)',
                              borderRadius: '12px',
                              fontSize: '12px',
                              color: 'var(--app-text)',
                              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                            }}
                            content={({ active, payload }) => {
                              if (!active || !payload || payload.length === 0) return null;
                              const pt = payload[0]?.payload as QuadrantPoint | undefined;
                              if (!pt) return null;
                              return (
                                <div
                                  className="px-3 py-2 rounded-xl border text-xs space-y-1 shadow-xl"
                                  style={{
                                    backgroundColor: 'var(--app-tooltip-bg)',
                                    backdropFilter: 'blur(8px)',
                                    WebkitBackdropFilter: 'blur(8px)',
                                    borderColor: 'var(--app-border)',
                                    color: 'var(--app-text)',
                                  }}
                                >
                                  <div className="font-bold text-[11px] uppercase tracking-wider">
                                    {payload[0]?.name}
                                  </div>
                                  <div className="flex justify-between gap-4">
                                    <span className="text-app-muted">Power</span>
                                    <span className="font-bold">{pt.power} W</span>
                                  </div>
                                  <div className="flex justify-between gap-4">
                                    <span className="text-app-muted">Torque</span>
                                    <span className="font-bold">{pt.torque} N·M</span>
                                  </div>
                                  <div className="flex justify-between gap-4">
                                    <span className="text-app-muted">Cadence</span>
                                    <span className="font-bold">{pt.cadence} RPM</span>
                                  </div>
                                </div>
                              );
                            }}
                          />
                          <Legend
                            verticalAlign="top"
                            align="right"
                            iconType="circle"
                            wrapperStyle={{
                              fontSize: '10px',
                              textTransform: 'uppercase',
                              letterSpacing: '0.1em',
                              paddingBottom: '12px',
                              color: 'var(--app-text)',
                            }}
                          />
                          <Scatter
                            name="Q1 SPRINT / SURGE"
                            data={quadrantStats.q1}
                            fill={METRIC_COLORS.quadrantQ1.hex}
                            fillOpacity={0.75}
                          />
                          <Scatter
                            name="Q2 CLIMB / FORCE"
                            data={quadrantStats.q2}
                            fill={METRIC_COLORS.quadrantQ2.hex}
                            fillOpacity={0.75}
                          />
                          <Scatter
                            name="Q3 RECOVERY"
                            data={quadrantStats.q3}
                            fill={METRIC_COLORS.quadrantQ3.hex}
                            fillOpacity={0.55}
                          />
                          <Scatter
                            name="Q4 TEMPO SPIN"
                            data={quadrantStats.q4}
                            fill={METRIC_COLORS.quadrantQ4.hex}
                            fillOpacity={0.7}
                          />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        Q1 • Sprint / Surge
                      </span>
                      <div className="text-xl font-black" style={{ color: METRIC_COLORS.quadrantQ1.hex }}>
                        {quadrantStats.q1Pct}%
                      </div>
                      <span className="text-[10px] font-bold uppercase text-app-muted">
                        High Force • High RPM
                      </span>
                    </div>
                    <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        Q2 • Climb / Grind
                      </span>
                      <div
                        className="text-xl font-black"
                        style={{ color: METRIC_COLORS.quadrantQ2.hex }}
                      >
                        {quadrantStats.q2Pct}%
                      </div>
                      <span className="text-[10px] font-bold uppercase text-app-muted">
                        High Force • Low RPM
                      </span>
                    </div>
                    <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        Q3 • Recovery
                      </span>
                      <div
                        className="text-xl font-black"
                        style={{ color: METRIC_COLORS.quadrantQ3.hex }}
                      >
                        {quadrantStats.q3Pct}%
                      </div>
                      <span className="text-[10px] font-bold uppercase text-app-muted">
                        Low Force • Low RPM
                      </span>
                    </div>
                    <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        Q4 • Tempo Spin
                      </span>
                      <div
                        className="text-xl font-black"
                        style={{ color: METRIC_COLORS.quadrantQ4.hex }}
                      >
                        {quadrantStats.q4Pct}%
                      </div>
                      <span className="text-[10px] font-bold uppercase text-app-muted">
                        Low Force • High RPM
                      </span>
                    </div>
                  </div>
                </div>
              )
            ) : climbs.length === 0 ? (
              <div className={cn('flex flex-col items-center justify-center text-center bg-app-bg/20 border border-app-border/50 rounded-2xl p-8 space-y-2', isFullscreen ? 'h-[calc(100vh-340px)] min-h-[300px]' : 'h-[300px]')}>
                <p className="text-xs font-bold uppercase tracking-widest text-app-muted">
                  No Sustained Climbs Detected
                </p>
                <p className="text-[11px] text-app-muted max-w-md">
                  Climb VAM detection requires elevation telemetry with sustained ascents of at least 15 M over 60 seconds or more.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      Detected Climbs
                    </span>
                    <div className="text-xl font-black text-app-text">{climbs.length}</div>
                  </div>
                  <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      Peak Climb VAM
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span
                        className="text-xl font-black"
                        style={{ color: METRIC_COLORS.climbVam.hex }}
                      >
                        {bestClimbVam}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-app-muted">M/H</span>
                    </div>
                  </div>
                  <div className="bg-app-bg/30 border border-app-border/50 p-4 rounded-2xl space-y-1 col-span-2 sm:col-span-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-app-muted">
                      Total Climb Ascent
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span
                        className="text-xl font-black"
                        style={{ color: METRIC_COLORS.elevationGain.hex }}
                      >
                        {climbs.reduce((acc, c) => acc + c.ascentM, 0)}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-app-muted">M</span>
                    </div>
                  </div>
                </div>

                <div className="bg-app-bg/20 border border-app-border/50 rounded-2xl p-4">
                  <div className={cn('w-full min-w-0 min-h-[260px]', isFullscreen ? 'h-[calc(100vh-440px)]' : 'h-[260px]')}>
                    <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={260}>
                      <BarChart data={climbs} margin={{ top: 16, right: 16, bottom: 0, left: 0 }}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--app-border)"
                        />
                        <XAxis
                          dataKey="name"
                          stroke="var(--app-muted)"
                          fontSize={10}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          stroke="var(--app-muted)"
                          fontSize={10}
                          axisLine={false}
                          tickLine={false}
                          unit=" M/H"
                        />
                        <Tooltip
                          cursor={false}
                          contentStyle={{
                            backgroundColor: 'var(--app-tooltip-bg)',
                            backdropFilter: 'blur(8px)',
                            WebkitBackdropFilter: 'blur(8px)',
                            border: '1px solid var(--app-border)',
                            borderRadius: '12px',
                            fontSize: '12px',
                            color: 'var(--app-text)',
                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                          }}
                          formatter={(value: any) => [`${Math.round(Number(value))} M/H`, 'CLIMB VAM']}
                        />
                        <Legend
                          verticalAlign="top"
                          align="right"
                          iconType="circle"
                          wrapperStyle={{
                            fontSize: '10px',
                            textTransform: 'uppercase',
                            letterSpacing: '0.1em',
                            paddingBottom: '12px',
                            color: 'var(--app-text)',
                          }}
                        />
                        <Bar
                          dataKey="vam"
                          name="CLIMB VAM (M/H)"
                          fill={METRIC_COLORS.climbVam.hex}
                          radius={[6, 6, 0, 0]}
                          maxBarSize={48}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="overflow-x-auto border border-app-border/50 rounded-2xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-app-border/50 bg-app-bg/30 text-[10px] font-bold uppercase tracking-widest text-app-muted">
                        <th className="py-3 px-4">Climb</th>
                        <th className="py-3 px-4">Duration</th>
                        <th className="py-3 px-4">Ascent</th>
                        <th className="py-3 px-4">Distance</th>
                        <th className="py-3 px-4">Avg Grade</th>
                        <th className="py-3 px-4">VAM</th>
                        <th className="py-3 px-4">Avg Power</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-app-border/40 text-xs">
                      {climbs.map((climb) => (
                        <tr key={climb.id} className="hover:bg-app-bg/20 transition-colors">
                          <td className="py-3 px-4 font-bold text-app-text">{climb.name}</td>
                          <td className="py-3 px-4 tabular-nums">
                            {formatNumericalDuration(climb.durationSec)}
                          </td>
                          <td className="py-3 px-4 tabular-nums font-semibold">
                            {climb.ascentM} M
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            {climb.distanceKm > 0 ? `${climb.distanceKm.toFixed(2)} KM` : '—'}
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            {climb.avgGradePct !== null ? `${climb.avgGradePct}%` : '—'}
                          </td>
                          <td
                            className="py-3 px-4 tabular-nums font-black"
                            style={{ color: METRIC_COLORS.climbVam.hex }}
                          >
                            {climb.vam} M/H
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            {climb.avgPower !== null ? (
                              <span>
                                <strong style={{ color: METRIC_COLORS.power.hex }}>
                                  {climb.avgPower} W
                                </strong>
                                {climb.wPerKg !== null && (
                                  <span className="text-[10px] text-app-muted font-bold ml-1.5 uppercase">
                                    ({climb.wPerKg} W/KG)
                                  </span>
                                )}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </PanelFrame>
  );
};
