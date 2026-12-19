import React from 'react';
import { motion } from 'motion/react';
import { Plus, Info, Trash2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Equipment, HistoricalActivity } from '../../../types';

interface EquipmentTabProps {
  equipment: Equipment[];
  addBike: (bike: Omit<Equipment, 'id'>) => void;
  updateBike: (id: string, updates: Partial<Equipment>) => void;
  removeBike: (id: string) => void;
  activeBikeId: string;
  setActiveBikeId: (id: string) => void;
  history: HistoricalActivity[];
}

export const EquipmentTab: React.FC<EquipmentTabProps> = ({
  equipment,
  addBike,
  updateBike,
  removeBike,
  activeBikeId,
  setActiveBikeId,
  history,
}) => {
  const getBikeMileage = (bike: Equipment) => {
    const historicalDist = history
      .filter(h => h.bikeId === bike.id)
      .reduce((sum, h) => sum + (h.distance || 0), 0);
    return (bike.startingMileage + historicalDist) / 1000; // Return in KM
  };

  return (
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
  );
};
