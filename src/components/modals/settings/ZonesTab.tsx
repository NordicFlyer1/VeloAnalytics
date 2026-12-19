import React from 'react';
import { motion } from 'motion/react';
import { ZoneDefinition } from '../../../types';

interface ZonesTabProps {
  cp: number;
  maxHR: number;
  powerZoneDefinitions: ZoneDefinition[];
  setPowerZoneDefinitions: (zones: ZoneDefinition[]) => void;
  hrZoneDefinitions: ZoneDefinition[];
  setHrZoneDefinitions: (zones: ZoneDefinition[]) => void;
}

export const ZonesTab: React.FC<ZonesTabProps> = ({
  cp,
  maxHR,
  powerZoneDefinitions,
  setPowerZoneDefinitions,
  hrZoneDefinitions,
  setHrZoneDefinitions,
}) => {
  return (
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
  );
};
