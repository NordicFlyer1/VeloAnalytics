import React, { useState, useMemo } from 'react';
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
import { cn, formatDuration, formatLocalDate, formatHistoryDisplayDate } from '../../lib/utils';
import { HistoricalActivity, ActivitySummary, SportCategory } from '../../types';
import { DialogFocusButton, PanelPinButton, useDialogFullscreen, useMediaQuery } from '../ui/PanelFrame';
import { ALL_SPORTS_ORDER, SPORT_CONFIG, formatPace, normalizeStressSource } from '../../services/sportUtils';

interface HistorySidebarProps {
  isHistoryExpanded?: boolean;
  setIsHistoryExpanded?: (expanded: boolean) => void;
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
  isDocked?: boolean;
  canDock?: boolean;
  isPinned?: boolean;
  onTogglePin?: () => void;
  isHeaderPinned?: boolean;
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
  isOpen = false,
  onClose,
  onOpenQuickLog,
  weightUnit = 'kg',
  isDocked = false,
  canDock = false,
  isPinned = false,
  onTogglePin,
  isHeaderPinned = true,
}: HistorySidebarProps) => {
  const isSmUp = useMediaQuery('(min-width: 640px)');
  const { isFullscreen, toggleFullscreen, exitFullscreen } = useDialogFullscreen('history', isOpen && isSmUp);
  const effectiveFullscreen = isOpen && isFullscreen && isSmUp;
  const [searchQuery, setSearchQuery] = useState('');
  const [sportFilter, setSportFilter] = useState<'all' | SportCategory>('all');

  const filteredHistory = useMemo(() => {
    const bySport = sportFilter === 'all'
      ? sortedHistory
      : sortedHistory.filter(h => (h.sportCategory || 'cycling') === sportFilter);

    if (!searchQuery.trim()) return bySport;
    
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

  const handleSelectActivity = (id: string) => {
    if (isFullscreen) exitFullscreen();
    loadFromHistory(id);
  };

  const handleCompareClick = () => {
    if (isFullscreen) exitFullscreen();
    if (!isDocked && onClose) onClose();
    handleCompare();
  };

  const showCompactCard = isDocked && !effectiveFullscreen;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Overlay Backdrop (hidden when docked or focused) */}
          {!isDocked && !effectiveFullscreen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[110]"
            />
          )}

          {/* Drawer / Docked Left Column / Full-Screen Focus */}
          <motion.aside
            id="history-section"
            aria-label="Activity History"
            initial={isDocked ? { opacity: 0 } : { x: '-100%' }}
            animate={{ x: 0, opacity: 1 }}
            exit={isDocked ? { opacity: 0 } : { x: '-100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className={cn(
              'flex flex-col min-h-0',
              effectiveFullscreen
                ? 'fixed inset-0 m-0! w-screen h-screen bg-app-bg border-0 z-[125] p-4 sm:p-6 md:p-8'
                : isDocked
                  ? cn(
                      'sticky w-[280px] 2xl:w-[300px] shrink-0 bg-app-card border-r border-app-border z-20',
                      isHeaderPinned ? 'top-16 h-[calc(100vh-4rem)]' : 'top-0 h-screen'
                    )
                  : 'fixed left-0 top-0 bottom-0 w-full sm:w-[440px] lg:w-[480px] bg-app-card border-r border-app-border z-[115] shadow-2xl'
            )}
          >
            {/* Header */}
            <div
              className={cn(
                'shrink-0 border-b border-app-border bg-app-card/50 backdrop-blur-md',
                effectiveFullscreen
                  ? 'pb-4 mb-4 bg-transparent border-app-border/80 flex items-center justify-between gap-2'
                  : isDocked
                    ? 'p-3.5 space-y-2.5'
                    : 'p-5 flex items-center justify-between gap-2'
              )}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      'rounded-2xl bg-orange-500/10 flex items-center justify-center border border-orange-500/20 shrink-0',
                      showCompactCard ? 'w-8 h-8' : 'w-10 h-10'
                    )}
                  >
                    <History className={cn('text-orange-500', showCompactCard ? 'w-4 h-4' : 'w-5 h-5')} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className={cn('font-bold tracking-tight text-app-text whitespace-nowrap', effectiveFullscreen ? 'text-base' : 'text-sm')}>
                        Activity History
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-app-bg border border-app-border text-[10px] font-bold text-app-muted tabular-nums shrink-0">
                        {history.length}
                      </span>
                    </div>
                    {!showCompactCard && (
                      <p className="text-[10px] text-app-muted uppercase tracking-widest font-bold truncate">
                        Manage &amp; compare sessions
                      </p>
                    )}
                  </div>
                </div>

                {showCompactCard && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-1.5 hover:bg-app-bg/60 rounded-full text-app-muted hover:text-app-text transition-colors cursor-pointer shrink-0"
                    title="Close History"
                    aria-label="Close History"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className={cn('flex items-center gap-1.5 shrink-0', showCompactCard && 'justify-between')}>
                {onOpenQuickLog && (
                  <button
                    type="button"
                    onClick={onOpenQuickLog}
                    className={cn(
                      'bg-app-card border border-app-border rounded-full text-[10px] font-bold uppercase tracking-widest text-orange-500/70 hover:text-orange-500 hover:border-orange-500/30 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap',
                      effectiveFullscreen || showCompactCard ? 'px-2.5 py-1.5' : 'p-1.5'
                    )}
                    title="Quick-Log Strength or Multisport Workout"
                    aria-label="Quick Log"
                  >
                    <PlusCircle className={cn(effectiveFullscreen || showCompactCard ? 'w-3 h-3' : 'w-3.5 h-3.5')} />
                    {(effectiveFullscreen || showCompactCard) && <span>Quick Log</span>}
                  </button>
                )}
                <div className="flex items-center gap-1.5 shrink-0">
                  {canDock && onTogglePin && !effectiveFullscreen && (
                    <PanelPinButton
                      isPinned={isPinned}
                      onToggle={onTogglePin}
                      label="Activity History"
                    />
                  )}
                  <DialogFocusButton
                    isFullscreen={effectiveFullscreen}
                    onToggle={toggleFullscreen}
                    label="Activity History"
                    className="hidden sm:flex"
                  />
                  {!showCompactCard && (
                    <button
                      type="button"
                      onClick={onClose}
                      className="p-1.5 hover:bg-app-bg/60 rounded-full text-app-muted hover:text-app-text transition-colors cursor-pointer"
                      title="Close History"
                      aria-label="Close History"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Filter & Controls Toolbar (pinned above scroll list) */}
            <div
              className={cn(
                'shrink-0 space-y-3 border-b border-app-border/70',
                effectiveFullscreen
                  ? 'pb-4 mb-4 border-app-border/60'
                  : isDocked
                    ? 'p-3.5'
                    : 'p-4 sm:px-5'
              )}
            >
              {/* Sport Filter Capsules */}
              <div className="flex items-center gap-1 bg-app-bg/50 p-1 rounded-full border border-app-border overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSportFilter('all')}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0 cursor-pointer',
                    sportFilter === 'all'
                      ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                      : 'text-app-muted hover:text-app-text'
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
                      type="button"
                      key={sport}
                      onClick={() => setSportFilter(sport)}
                      className={cn(
                        'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0 cursor-pointer',
                        active
                          ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                          : 'text-app-muted hover:text-app-text'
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
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-app-muted" />
                <input
                  type="text"
                  placeholder={showCompactCard ? "Search or 'sport:run'..." : "Search terms or 'sport:strength', 'score:90', 'watts:250'..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={cn(
                    'w-full bg-app-bg/50 border border-app-border rounded-2xl py-2 pl-9 pr-8 font-bold uppercase tracking-widest focus:outline-none focus:border-orange-500/50 transition-all placeholder:text-app-muted/50',
                    effectiveFullscreen ? 'text-xs py-2.5' : 'text-[10px]'
                  )}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-app-bg rounded-full text-app-muted cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Select All & Bulk Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  className="flex items-center gap-2 group cursor-pointer"
                  onClick={() => {
                    if (selectedHistoryIds.length === filteredHistory.length && filteredHistory.length > 0) {
                      setSelectedHistoryIds([]);
                    } else {
                      setSelectedHistoryIds(filteredHistory.map(h => h.id));
                    }
                  }}
                >
                  <div
                    className={cn(
                      'w-4 h-4 rounded-md border flex items-center justify-center transition-all',
                      selectedHistoryIds.length === filteredHistory.length && filteredHistory.length > 0
                        ? 'bg-orange-500 border-orange-500'
                        : 'border-app-border bg-app-bg group-hover:border-app-text/30'
                    )}
                  >
                    {selectedHistoryIds.length === filteredHistory.length && filteredHistory.length > 0 && (
                      <Check className="w-2.5 h-2.5 text-black" />
                    )}
                  </div>
                  <span className="text-[10px] uppercase tracking-widest text-app-muted font-bold group-hover:text-app-text">
                    Select All{selectedHistoryIds.length > 0 ? ` (${selectedHistoryIds.length})` : ''}
                  </span>
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedHistoryIds.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleCompareClick}
                      className="bg-orange-500 text-black px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all border border-orange-500 shadow-lg shadow-orange-500/20 flex items-center gap-1 cursor-pointer"
                    >
                      <TrendingUp className="w-3 h-3" />
                      Compare
                    </button>
                  )}
                  {selectedHistoryIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => removeMultipleFromHistory(selectedHistoryIds)}
                      className="bg-red-500/10 hover:bg-red-500/20 text-red-500 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all border border-red-500/20 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  )}
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHistorySortOrder(prev => prev === 'newest' ? 'oldest' : 'newest')}
                      className="flex items-center gap-1 px-2.5 py-1 bg-app-card border border-app-border rounded-full text-[10px] font-bold uppercase tracking-widest text-app-muted hover:text-app-text transition-all cursor-pointer"
                    >
                      <ArrowUpDown className="w-3 h-3" />
                      {historySortOrder === 'newest' ? 'NEWEST' : 'OLDEST'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Independently Scrolling Activity List */}
            <div
              className={cn(
                'flex-1 min-h-0 overflow-y-auto custom-scrollbar scroll-smooth',
                effectiveFullscreen
                  ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 content-start pr-1'
                  : isDocked
                    ? 'p-3 space-y-2'
                    : 'p-4 sm:p-5 space-y-2'
              )}
            >
              {filteredHistory.length > 0 ? (
                filteredHistory.map(h => {
                  const sport = h.sportCategory || 'cycling';
                  const meta = SPORT_CONFIG[sport] || SPORT_CONFIG.other;
                  const SportIcon = getSportIcon(sport);
                  const isActive = summary?.startTime && h.date === formatLocalDate(summary.startTime) && h.name === summary.name;

                  let detailMetric = '';
                  if (sport === 'strength') {
                    const vol = h.totalVolumeKg || 0;
                    const volDisplay = weightUnit === 'lbs'
                      ? `${Math.round(vol * 2.20462).toLocaleString()} LBS`
                      : `${Math.round(vol).toLocaleString()} KG`;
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
                      onClick={() => handleSelectActivity(h.id)}
                      className={cn(
                        'bg-app-bg/40 border rounded-2xl flex items-center justify-between gap-2 group cursor-pointer transition-all active:scale-[0.99]',
                        effectiveFullscreen ? 'p-4' : showCompactCard ? 'p-2.5' : 'p-3 sm:p-3.5',
                        isActive
                          ? 'border-orange-500/50 bg-orange-500/[0.04] ring-1 ring-orange-500/20'
                          : 'border-app-border hover:border-orange-500/30'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedHistoryIds(prev =>
                              prev.includes(h.id) ? prev.filter(id => id !== h.id) : [...prev, h.id]
                            );
                          }}
                          className={cn(
                            'w-4 h-4 sm:w-5 sm:h-5 rounded-md border flex items-center justify-center transition-all shrink-0 active:scale-110',
                            selectedHistoryIds.includes(h.id)
                              ? 'bg-orange-500 border-orange-500'
                              : 'border-app-border bg-app-bg hover:border-orange-500/50'
                          )}
                          role="checkbox"
                          aria-checked={selectedHistoryIds.includes(h.id)}
                          aria-label={`Select ${h.name}`}
                        >
                          {selectedHistoryIds.includes(h.id) && <Check className="w-3 h-3 text-black" />}
                        </div>
                        <div className={cn('w-7 h-7 rounded-xl flex items-center justify-center shrink-0', meta.bgTintClass)}>
                          <SportIcon className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] sm:text-xs font-bold truncate tracking-tight text-app-text">
                            {h.name}
                          </div>
                          <div className="text-[10px] text-app-muted font-medium tracking-wide truncate tabular-nums">
                            {formatHistoryDisplayDate(h.date)} • {formatDuration(h.duration)}{showCompactCard ? '' : detailMetric}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="text-right font-bold">
                          <div className="text-xs tabular-nums" style={{ color: meta.color }}>
                            {Math.round(h.bikeScore || 0)}
                          </div>
                          {!showCompactCard && (
                            <div className="text-[10px] text-app-muted uppercase tracking-widest leading-none">
                              {stressUnit}
                            </div>
                          )}
                        </div>
                        {!showCompactCard && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectActivity(h.id);
                            }}
                            className="px-2.5 py-1 bg-orange-500/10 hover:bg-orange-500 text-orange-500 hover:text-black rounded-full text-[10px] font-bold uppercase tracking-widest transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 border border-orange-500/20 cursor-pointer"
                          >
                            VIEW
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFromHistory(h.id);
                          }}
                          className="p-1.5 hover:bg-red-500/20 rounded-xl transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                          title="Delete Activity"
                          aria-label={`Delete ${h.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="col-span-full py-12 flex flex-col items-center justify-center text-center opacity-60 bg-app-card/30 rounded-2xl border border-dashed border-app-border">
                  <div className="w-12 h-12 bg-app-card rounded-full flex items-center justify-center mb-4 border border-app-border">
                    <Search className="w-6 h-6 text-app-muted" />
                  </div>
                  <p className="text-[10px] uppercase tracking-widest font-bold mb-2">No matches found</p>
                  <p className="text-[10px] text-app-muted max-w-[200px]">
                    Try searching for a different date or activity name.
                  </p>
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
});

HistorySidebar.displayName = 'HistorySidebar';
