import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  History, 
  Check, 
  TrendingUp, 
  Trash2, 
  ArrowUpDown, 
  Activity,
  X,
  Search,
  Bike,
  Dumbbell,
  Waves,
  Footprints,
  Mountain,
  PlusCircle,
  Snowflake
} from 'lucide-react';
import { format } from 'date-fns';
import { cn, formatDuration, formatLocalDate, formatHistoryDisplayDate } from '../../lib/utils';
import { HistoricalActivity, ActivitySummary, SportCategory } from '../../types';
import { SectionHeader } from '../ui/SectionHeader';
import { usePanelFullscreen } from '../ui/PanelFrame';
import { ALL_SPORTS_ORDER, SPORT_CONFIG, formatPace, normalizeStressSource } from '../../services/sportUtils';

interface HistorySidebarProps {
  isHistoryExpanded: boolean;
  setIsHistoryExpanded: (expanded: boolean) => void;
  selectedHistoryIds: string[];
  setSelectedHistoryIds: (ids: string[] | ((prev: string[]) => string[])) => void;
  history: HistoricalActivity[];
  sortedHistory: HistoricalActivity[];
  summary: ActivitySummary | null;
  historySortOrder: 'newest' | 'oldest';
  setHistorySortOrder: (order: 'newest' | 'oldest' | ((prev: 'newest' | 'oldest') => 'newest' | 'oldest')) => void;
  handleCompare: () => void;
  loadFromHistory: (id: string) => void;
  removeFromHistory: (id: string) => void;
  removeMultipleFromHistory: (ids: string[]) => void;
  isOpen?: boolean;
  onClose?: () => void;
  onOpenQuickLog?: () => void;
  weightUnit?: 'kg' | 'lbs';
}

function getSportIcon(sport: SportCategory) {
  switch (sport) {
    case 'cycling': return Bike;
    case 'strength': return Dumbbell;
    case 'swimming': return Waves;
    case 'running': return Footprints;
    case 'hiking': return Mountain;
    case 'skiing': return Snowflake;
    default: return Activity;
  }
}

export const HistorySidebar = React.memo(({
  isHistoryExpanded,
  setIsHistoryExpanded,
  selectedHistoryIds,
  setSelectedHistoryIds,
  history,
  sortedHistory,
  summary,
  historySortOrder,
  setHistorySortOrder,
  handleCompare,
  loadFromHistory,
  removeFromHistory,
  removeMultipleFromHistory,
  isOpen,
  onClose,
  onOpenQuickLog,
  weightUnit = 'kg'
}: HistorySidebarProps) => {
  const isMobileView = isOpen !== undefined;
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const allowFullscreen = !isMobileView || isDesktop;
  const { isFullscreen, toggleFullscreen } = usePanelFullscreen(isHistoryExpanded, setIsHistoryExpanded);
  const effectiveFullscreen = allowFullscreen && isFullscreen;
  const [searchQuery, setSearchQuery] = useState('');
  const [sportFilter, setSportFilter] = useState<'all' | SportCategory>('all');

  const filteredHistory = useMemo(() => {
    const bySport = sportFilter === 'all'
      ? sortedHistory
      : sortedHistory.filter(h => (h.sportCategory || 'cycling') === sportFilter);

    if (!searchQuery.trim()) return bySport;
    
    // 1. Parse the search query into tokens
    // Supports: "score:50", "watts:200", "sport:strength", and generic "lunch"
    const rawTerms = searchQuery.toLowerCase().split(/\s+/).filter(t => t.length > 0);
    
    const filters: { field?: string; value: string }[] = rawTerms.map(term => {
      if (term.includes(':')) {
        const [field, ...valParts] = term.split(':');
        return { field, value: valParts.join(':') };
      }
      return { value: term };
    });

    return bySport.filter(h => {
      const sport = (h.sportCategory || 'cycling').toLowerCase();
      return filters.every(filter => {
        const { field, value } = filter;
        
        const bikeScore = h.bikeScore?.toString() || '';
        const avgPower = h.avgPower?.toString() || '';
        const name = (h.name || '').toLowerCase();
        const date = (h.date || '').toLowerCase();
        const fileName = (h.originalFileName || '').toLowerCase();
        const duration = formatDuration(h.duration).toLowerCase();

        if (field) {
          switch (field) {
            case 'sport':
            case 'type':
              return sport.includes(value) || SPORT_CONFIG[(h.sportCategory || 'cycling')].label.toLowerCase().includes(value);
            case 'score':
            case 'bikescore':
            case 'load':
              return bikeScore.startsWith(value) || bikeScore === value;
            case 'watts':
            case 'power':
            case 'w':
            case 'p':
              return avgPower.startsWith(value) || avgPower === value;
            case 'name':
              return name.includes(value);
            case 'date':
              return date.includes(value);
            case 'file':
              return fileName.includes(value);
            case 'time':
            case 'duration':
              return duration.includes(value);
            default:
              return (name + date + fileName + bikeScore + avgPower + duration + sport).includes(value);
          }
        }

        return name.includes(value) || 
               date.includes(value) || 
               fileName.includes(value) || 
               bikeScore.includes(value) || 
               avgPower.includes(value) || 
               duration.includes(value) ||
               sport.includes(value);
      });
    });
  }, [sortedHistory, searchQuery, sportFilter]);

  return (
    <>
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isMobileView && isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] md:hidden"
          />
        )}
      </AnimatePresence>

      <div 
        id="history-section"
        className={cn(
          effectiveFullscreen
            ? "fixed inset-0 m-0! w-screen h-screen z-[90] bg-app-bg rounded-none border-0 p-4 sm:p-6 md:p-8 overflow-y-auto custom-scrollbar flex flex-col"
            : cn(
                "bg-app-card border border-app-border rounded-3xl p-6 sm:p-8 transition-all duration-300 relative",
                isMobileView && cn(
                  "fixed inset-0 top-0 right-0 bottom-0 left-0 w-full h-full z-[120] rounded-none border-0 shadow-2xl overflow-y-auto md:relative md:inset-auto md:w-auto md:h-auto md:rounded-3xl md:border md:shadow-none md:z-auto md:p-8",
                  isOpen ? "translate-x-0" : "translate-x-full md:translate-x-0"
                )
              )
        )}>
        <SectionHeader 
          icon={History}
          title="Activity History"
          description="Manage and compare multisport activities"
          isExpanded={isHistoryExpanded}
          onToggle={() => setIsHistoryExpanded(!isHistoryExpanded)}
          isFullscreen={effectiveFullscreen}
          onToggleFullscreen={allowFullscreen ? toggleFullscreen : undefined}
          renderRight={(
            <div className="flex items-center gap-2">
              {onOpenQuickLog && (
                <button
                  onClick={onOpenQuickLog}
                  className="px-3 py-1.5 bg-app-card border border-app-border rounded-full text-[10px] font-bold uppercase tracking-widest text-orange-500/60 hover:text-orange-500 hover:border-orange-500/30 transition-all flex items-center gap-2 group cursor-pointer whitespace-nowrap export-ignore"
                  title="Quick-Log Strength or Multisport Workout"
                  aria-label="Quick Log"
                >
                  <PlusCircle className="w-3 h-3 group-hover:scale-110 transition-transform" />
                  <span className="hidden sm:inline">Quick Log</span>
                </button>
              )}
              {isMobileView && (
                <button 
                  onClick={onClose}
                  className="p-2 hover:bg-app-bg rounded-full text-app-muted hover:text-app-text md:hidden border border-app-border transition-all cursor-pointer"
                  title="Close History"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          )}
          infoContent={{
            title: "Activity History",
            description: "Your local multisport database. Filter by discipline, select multiple rides to compare power curves, or log manual strength and endurance sessions."
          }}
        />
                
      <AnimatePresence>
        {isHistoryExpanded && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={effectiveFullscreen ? 'flex flex-col flex-1 min-h-0 overflow-visible' : 'overflow-hidden'}
          >
            <div className={cn('space-y-4', effectiveFullscreen && 'flex flex-col flex-1 min-h-0')}>
                {/* Sport Filter Capsules */}
                <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border overflow-x-auto no-scrollbar">
                  <button
                    onClick={() => setSportFilter('all')}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                      sportFilter === 'all'
                        ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                        : "text-app-muted hover:text-app-text"
                    )}
                  >
                    ALL ({history.length})
                  </button>
                  {ALL_SPORTS_ORDER.map(sport => {
                    const count = history.filter(h => (h.sportCategory || 'cycling') === sport).length;
                    if (count === 0 && sportFilter !== sport) return null;
                    const meta = SPORT_CONFIG[sport];
                    const active = sportFilter === sport;
                    return (
                      <button
                        key={sport}
                        onClick={() => setSportFilter(sport)}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                          active
                            ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20"
                            : "text-app-muted hover:text-app-text"
                        )}
                      >
                        {!active && (
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                        )}
                        {meta.shortLabel} ({count})
                      </button>
                    );
                  })}
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-app-muted" />
                  <input 
                    type="text"
                    placeholder="Search terms or 'sport:strength', 'score:90', 'watts:250'..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-app-bg/50 border border-app-border rounded-2xl py-2.5 pl-10 pr-4 text-[10px] font-bold uppercase tracking-widest focus:outline-none focus:border-orange-500/50 transition-all placeholder:text-app-muted/50"
                  />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery('')}
                      className="absolute right-4 top-1/2 -translate-y-1/2 p-0.5 hover:bg-app-bg rounded-full text-app-muted"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-2 sm:gap-4 group cursor-pointer" 
                    onClick={() => {
                      if (selectedHistoryIds.length === filteredHistory.length && filteredHistory.length > 0) {
                        setSelectedHistoryIds([]);
                      } else {
                        setSelectedHistoryIds(filteredHistory.map(h => h.id));
                      }
                    }}
                  >
                    <div className={cn(
                      "w-4 h-4 sm:w-5 sm:h-5 rounded-md border flex items-center justify-center transition-all",
                      selectedHistoryIds.length === filteredHistory.length && filteredHistory.length > 0 ? "bg-orange-500 border-orange-500" : "border-app-border bg-app-bg group-hover:border-app-text/30"
                    )}>
                      {selectedHistoryIds.length === filteredHistory.length && filteredHistory.length > 0 && <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-black" />}
                    </div>
                    <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold group-hover:text-app-text">Select All</span>
                  </div>
            
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {selectedHistoryIds.length >= 2 && (
                      <button 
                        onClick={handleCompare}
                        className="bg-orange-500 text-black px-2.5 sm:px-4 py-1.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all border border-orange-500 shadow-lg shadow-orange-500/20 animate-in fade-in zoom-in duration-300 flex items-center gap-1.5"
                      >
                        <TrendingUp className="w-3 h-3" />
                        Compare
                      </button>
                    )}
                    {selectedHistoryIds.length > 0 && (
                      <button 
                        onClick={() => removeMultipleFromHistory(selectedHistoryIds)}
                        className="bg-red-500/10 hover:bg-red-500/20 text-red-500 px-2.5 sm:px-4 py-1.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all border border-red-500/20 animate-in fade-in zoom-in duration-300 flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    )}
                    {history.length > 0 && (
                      <button 
                        onClick={() => setHistorySortOrder(prev => prev === 'newest' ? 'oldest' : 'newest')}
                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-1 bg-app-card border border-app-border rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-app-text transition-all"
                      >
                        <ArrowUpDown className="w-3 h-3" />
                        {historySortOrder === 'newest' ? 'NEWEST' : 'OLDEST'}
                      </button>
                    )}
                  </div>
                </div>

                <div className={cn(
                  'grid gap-2 overflow-y-auto pr-1 sm:pr-2 custom-scrollbar scroll-smooth',
                  effectiveFullscreen
                    ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 flex-1 min-h-0 max-h-[calc(100vh-280px)] content-start'
                    : 'grid-cols-1 md:grid-cols-2 max-h-[60vh] md:max-h-[500px] no-scrollbar'
                )}>
                  {filteredHistory.length > 0 ? (
                    filteredHistory.map(h => {
                      const sport = h.sportCategory || 'cycling';
                      const meta = SPORT_CONFIG[sport] || SPORT_CONFIG.other;
                      const SportIcon = getSportIcon(sport);
                      const isActive = summary?.startTime && h.date === formatLocalDate(summary.startTime) && h.name === summary.name;

                      let detailMetric = '';
                      if (sport === 'strength') {
                        const vol = h.totalVolumeKg || 0;
                        const volDisplay = weightUnit === 'lbs' ? `${Math.round(vol * 2.20462).toLocaleString()} LBS` : `${Math.round(vol).toLocaleString()} KG`;
                        if (vol > 0 && h.totalSets) detailMetric = ` • ${volDisplay} · ${h.totalSets} SETS`;
                        else if (h.totalSets) detailMetric = ` • ${h.totalSets} SETS`;
                        else if (h.rpe) detailMetric = ` • RPE ${h.rpe}/10`;
                      } else if (sport === 'swimming' && h.avgPaceSecPerKm) {
                        detailMetric = ` • ${formatPace(h.avgPaceSecPerKm / 10)} /100M`;
                      } else if ((sport === 'running' || sport === 'hiking' || sport === 'skiing') && h.avgPaceSecPerKm) {
                        detailMetric = ` • ${formatPace(h.avgPaceSecPerKm)} /KM`;
                      } else if (h.avgPower !== undefined && h.avgPower > 0) {
                        detailMetric = ` • ${Math.round(h.avgPower)}W`;
                      } else if (h.avgHeartRate) {
                        detailMetric = ` • ${Math.round(h.avgHeartRate)} BPM`;
                      }

                      const normalizedSource = normalizeStressSource(h.stressSource);
                      const stressUnit = normalizedSource === 'hrss'
                        ? 'HRSS'
                        : normalizedSource === 'srpe'
                          ? 'SRPE'
                          : normalizedSource === 'paceLoad'
                            ? 'PACELOAD'
                            : (sport === 'cycling' ? 'BIKESCORE' : 'LOAD');

                      return (
                        <div 
                          key={h.id} 
                          onClick={() => loadFromHistory(h.id)}
                          className={cn(
                            "bg-app-bg/40 border rounded-2xl p-3 sm:p-4 flex items-center justify-between group cursor-pointer transition-all active:scale-[0.98]",
                            isActive
                              ? "border-orange-500/50 bg-orange-500/[0.03] ring-1 ring-orange-500/20" 
                              : "border-app-border hover:border-app-border/80"
                          )}
                        >
                          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedHistoryIds(prev => 
                                  prev.includes(h.id) ? prev.filter(id => id !== h.id) : [...prev, h.id]
                                );
                              }}
                              className={cn(
                                "w-5 h-5 rounded-md border flex items-center justify-center transition-all flex-shrink-0 active:scale-110",
                                selectedHistoryIds.includes(h.id) ? "bg-orange-500 border-orange-500" : "border-app-border bg-app-bg"
                              )}
                            >
                              {selectedHistoryIds.includes(h.id) && <Check className="w-3 h-3 text-black" />}
                            </div>
                            <div className={cn("w-7 h-7 rounded-xl flex items-center justify-center shrink-0", meta.bgTintClass)}>
                              <SportIcon className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[11px] sm:text-xs font-bold truncate tracking-tight text-app-text">{h.name}</span>
                              </div>
                              <div className="text-[9px] sm:text-[10px] text-app-muted font-medium tracking-wide truncate tabular-nums">
                                {formatHistoryDisplayDate(h.date)} • {formatDuration(h.duration)}{detailMetric}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
                            <div className="text-right hidden sm:block font-bold">
                              <div className="text-xs tabular-nums" style={{ color: meta.color }}>{Math.round(h.bikeScore || 0)}</div>
                              <div className="text-[10px] text-app-muted uppercase tracking-widest">{stressUnit}</div>
                            </div>
                            <div className="flex items-center gap-1 sm:gap-2">
                              <button 
                                onClick={(e) => { e.stopPropagation(); loadFromHistory(h.id); }}
                                className="px-2.5 sm:px-3 py-1 bg-orange-500/10 hover:bg-orange-500 text-orange-500 hover:text-black rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 border border-orange-500/20"
                              >
                                VIEW
                              </button>
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeFromHistory(h.id);
                                }}
                                className="p-1.5 sm:p-2 hover:bg-red-500/20 rounded-xl transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-red-500" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                ) : (
                  <div className="col-span-full py-12 flex flex-col items-center justify-center text-center opacity-50 bg-app-card/30 rounded-2xl border border-dashed border-app-border">
                    <div className="w-12 h-12 bg-app-card rounded-full flex items-center justify-center mb-4 border border-app-border">
                      <Search className="w-6 h-6 text-app-muted" />
                    </div>
                    <p className="text-[10px] uppercase tracking-widest font-bold mb-2">No matches found</p>
                    <p className="text-[10px] text-app-muted max-w-[200px]">Try searching for a different date or activity name.</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </>
  );
});

HistorySidebar.displayName = 'HistorySidebar';
