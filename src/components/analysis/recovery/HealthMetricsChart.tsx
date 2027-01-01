import React from 'react';
import { 
  ComposedChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend
} from 'recharts';
import { SleepMetric } from '../../../types';
import { safeFormatDate } from '../../../services/wellnessService';
import { METRIC_COLORS } from '../../../constants/metricColors';

interface HealthMetricsChartProps {
  data: SleepMetric[];
  isFullscreen?: boolean;
}

export const HealthMetricsChart: React.FC<HealthMetricsChartProps> = ({ data, isFullscreen = false }) => {
  // Sort by date ascending for the chart and take last 14 days
  const sortedData = [...data].sort((a, b) => a.date.localeCompare(b.date)).slice(-14);

  const chartData = sortedData.map(d => {
    return {
      ...d,
      displayDate: safeFormatDate(d.date),
    };
  });

  return (
    <div className={isFullscreen ? 'flex-1 h-[calc(100vh-320px)] w-full min-h-[300px] mt-2' : 'h-[250px] w-full min-h-[250px] mt-4'}>
      <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={250}>
        <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 10, bottom: 0 }}>
          <CartesianGrid 
            strokeDasharray="3 3" 
            vertical={false} 
            stroke="var(--app-border)" 
          />
          <XAxis 
            dataKey="displayDate" 
            axisLine={false}
            tickLine={false}
            fontSize={10}
            stroke="var(--app-muted)"
            dy={10}
            tick={{ fill: 'var(--app-muted)' }}
          />
          
          {/* Left Axis: PulseOX (%) */}
          <YAxis 
            yAxisId="left"
            axisLine={false}
            tickLine={false}
            fontSize={10}
            stroke={METRIC_COLORS.pulseOx.hex}
            domain={[90, 100]}
            tick={{ fill: METRIC_COLORS.pulseOx.hex }}
            label={{ 
                value: 'PULSE OX (%)', 
                angle: -90, 
                position: 'insideLeft', 
                style: { fontSize: '10px', fill: METRIC_COLORS.pulseOx.hex, fontWeight: 'bold' } 
            }}
          />
          
          {/* Right Axis: Respiration (bpm) */}
          <YAxis 
            yAxisId="right"
            orientation="right"
            axisLine={false}
            tickLine={false}
            fontSize={10}
            stroke={METRIC_COLORS.respiration.hex}
            domain={['auto', 'auto']}
            tick={{ fill: METRIC_COLORS.respiration.hex }}
            label={{ 
                value: 'RESPIRATION (BPM)', 
                angle: 90, 
                position: 'insideRight', 
                style: { fontSize: '10px', fill: METRIC_COLORS.respiration.hex, fontWeight: 'bold' } 
            }}
          />

          <Tooltip 
            contentStyle={{ 
              backgroundColor: 'var(--app-tooltip-bg)', 
              backdropFilter: 'blur(8px)', 
              WebkitBackdropFilter: 'blur(8px)', 
              border: '1px solid var(--app-border)', 
              borderRadius: '12px', 
              fontSize: '12px', 
              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' 
            }}
            itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
            labelStyle={{ color: 'var(--app-text)', fontWeight: 'bold', marginBottom: '4px' }}
          />
          <Legend 
            verticalAlign="top" 
            align="right"
            iconType="circle"
            wrapperStyle={{ 
              fontSize: '10px', 
              textTransform: 'uppercase', 
              letterSpacing: '0.1em',
              paddingBottom: '20px'
            }}
          />
          
          <Line 
            yAxisId="left"
            type="monotone" 
            dataKey="pulseOx" 
            name="PULSE OX" 
            stroke={METRIC_COLORS.pulseOx.hex} 
            strokeWidth={2}
            dot={{ r: 4, fill: METRIC_COLORS.pulseOx.hex, strokeWidth: 0 }}
            activeDot={{ r: 6, strokeWidth: 0 }}
          />

          <Line 
            yAxisId="right"
            type="monotone" 
            dataKey="respiration" 
            name="RESPIRATION" 
            stroke={METRIC_COLORS.respiration.hex} 
            strokeWidth={2}
            dot={{ r: 4, fill: METRIC_COLORS.respiration.hex, strokeWidth: 0 }}
            activeDot={{ r: 6, strokeWidth: 0 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};
