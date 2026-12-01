import React from 'react';
import { History, PlusCircle } from 'lucide-react';
import { HistoricalActivity } from '../../types';

interface EmptyHistoryViewProps {
  summary: any;
  history: HistoricalActivity[];
  selectedHistoryIds: string[];
  loadFromHistory: (id: string) => void;
  onOpenHistory: () => void;
  onOpenQuickLog?: () => void;
}

export const EmptyHistoryView: React.FC<EmptyHistoryViewProps> = ({
  summary,
  history,
  selectedHistoryIds,
  loadFromHistory,
  onOpenHistory,
  onOpenQuickLog
}) => {
  if (summary || history.length === 0 || selectedHistoryIds.length >= 2) return null;

  return (
    <div 
      onClick={onOpenHistory}
      className="flex flex-col items-center justify-center py-40 text-center animate-in fade-in slide-in-from-bottom-8 duration-700 cursor-pointer group hover:bg-white/[0.02] rounded-3xl transition-all"
    >
      <div className="w-24 h-24 bg-app-card rounded-full flex items-center justify-center mb-8 shadow-2xl border border-app-border group-hover:border-orange-500/50 group-hover:scale-110 transition-all duration-500">
        <History className="w-10 h-10 text-orange-500" />
      </div>
      <h2 className="text-3xl font-bold mb-4 tracking-tight group-hover:text-orange-500 transition-colors uppercase">SELECT AN ACTIVITY</h2>
      <p className="text-app-muted mb-8 max-w-md leading-relaxed group-hover:text-app-text transition-colors text-[10px] uppercase font-bold tracking-widest">
        Your history is ready. Click anywhere here to open your activity list and select a workout.
      </p>
      {onOpenQuickLog && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenQuickLog();
          }}
          className="px-6 py-2.5 rounded-full bg-orange-500 text-black text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-orange-500/20 hover:bg-orange-400 transition-all flex items-center gap-2 cursor-pointer"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>Quick Log Workout</span>
        </button>
      )}
    </div>
  );
};
