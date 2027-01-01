import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Upload,
  Sun,
  Moon,
  BookOpen,
  LayoutList,
  Table,
  Settings,
  History as HistoryIcon,
  Sparkles,
  RefreshCw,
  Loader2,
  PlusCircle,
  Pin,
  PinOff
} from 'lucide-react';
import { cn } from '../../lib/utils';

interface HeaderProps {
  estimatedCp?: number | null;
  cp?: number;
  setCP?: (cp: number) => void;
  autoUpdateCP?: boolean;
  showUploadView: boolean;
  setShowUploadView: (show: boolean) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  setShowAboutModal: (show: boolean) => void;
  areAllPanelsCollapsed: boolean;
  toggleAllPanels: (collapsed: boolean) => void;
  setShowSettings: (show: boolean) => void;
  toggleHistorySidebar: () => void;
  onActivityHistoryClick?: () => void;
  isHistorySidebarOpen: boolean;
  showIntelligence: boolean;
  setShowIntelligence: (show: boolean) => void;
  onSyncGarminClick?: () => void;
  isGarminSyncing?: boolean;
  onQuickLogClick?: () => void;
  hasDockedPanel?: boolean;
  isHistoryDockedOpen?: boolean;
  isCoachDockedOpen?: boolean;
  isHeaderPinned?: boolean;
  onToggleHeaderPin?: () => void;
}

interface HeaderIconButtonProps {
  label: string;
  onClick: () => void;
  isActive?: boolean;
  isSpinning?: boolean;
  icon: React.ElementType;
  ariaPressed?: boolean;
  subtleAccent?: boolean;
  className?: string;
}

const HeaderIconButton: React.FC<HeaderIconButtonProps> = ({
  label,
  onClick,
  isActive = false,
  isSpinning = false,
  icon: Icon,
  ariaPressed,
  subtleAccent = false,
  className,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={ariaPressed}
    className={cn(
      'group relative w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60',
      isActive
        ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
        : isSpinning
          ? 'bg-orange-500/15 text-orange-500'
          : subtleAccent
            ? 'text-orange-500/80 hover:text-orange-500 hover:bg-orange-500/10'
            : 'text-app-muted hover:text-orange-500 hover:bg-orange-500/10',
      className
    )}
  >
    <Icon className={cn('w-4 h-4', isSpinning && 'animate-spin')} />
    <span
      role="tooltip"
      className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 transition-all duration-150 absolute top-[calc(100%+10px)] left-1/2 -translate-x-1/2 z-[70] px-2.5 py-1 rounded-lg bg-[var(--app-tooltip-bg)] backdrop-blur-md border border-app-border text-app-text text-[10px] font-bold uppercase tracking-widest whitespace-nowrap shadow-xl"
    >
      {label}
    </span>
  </button>
);

export const Header: React.FC<HeaderProps> = ({
  showUploadView,
  setShowUploadView,
  theme,
  setTheme,
  setShowAboutModal,
  areAllPanelsCollapsed,
  toggleAllPanels,
  setShowSettings,
  toggleHistorySidebar,
  isHistorySidebarOpen,
  showIntelligence,
  setShowIntelligence,
  onSyncGarminClick,
  isGarminSyncing,
  onQuickLogClick,
  isHistoryDockedOpen = false,
  isCoachDockedOpen = false,
  isHeaderPinned = true,
  onToggleHeaderPin,
}) => {
  const [isRevealed, setIsRevealed] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const revealBar = useCallback(() => {
    clearHideTimer();
    setIsRevealed(true);
  }, [clearHideTimer]);

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setIsRevealed(false);
    }, 260);
  }, [clearHideTimer]);

  useEffect(() => {
    if (isHeaderPinned) {
      clearHideTimer();
      setIsRevealed(false);
    }
  }, [isHeaderPinned, clearHideTimer]);

  useEffect(() => () => clearHideTimer(), [clearHideTimer]);

  const keepOpen = Boolean(showUploadView || isGarminSyncing);
  const isBarVisible = isHeaderPinned || isRevealed || keepOpen;

  const iconCapsule = (
    <nav
      aria-label="Workspace controls"
      className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 bg-app-card/80 backdrop-blur-md border border-app-border p-1 rounded-full shadow-sm"
    >
      {/* Panels / Navigation */}
      <HeaderIconButton
        label={isHistorySidebarOpen ? 'Hide History' : 'Activity History'}
        icon={HistoryIcon}
        onClick={toggleHistorySidebar}
        isActive={isHistorySidebarOpen}
        ariaPressed={isHistorySidebarOpen}
      />
      <HeaderIconButton
        label={showIntelligence ? 'Hide Velo Coach' : 'Velo Coach'}
        icon={Sparkles}
        onClick={() => setShowIntelligence(!showIntelligence)}
        isActive={showIntelligence}
        ariaPressed={showIntelligence}
      />

      <div className="w-[1px] h-4 bg-app-border mx-1" aria-hidden="true" />

      {/* Data Input */}
      <HeaderIconButton
        label={showUploadView ? 'Cancel Upload' : 'Upload Activity'}
        icon={Upload}
        onClick={() => setShowUploadView(!showUploadView)}
        isActive={showUploadView}
        ariaPressed={showUploadView}
      />
      {onQuickLogClick && (
        <HeaderIconButton
          label="Quick Log Workout"
          icon={PlusCircle}
          onClick={onQuickLogClick}
        />
      )}
      {onSyncGarminClick && (
        <HeaderIconButton
          label={isGarminSyncing ? 'Syncing Garmin...' : 'Sync Garmin Connect'}
          icon={isGarminSyncing ? Loader2 : RefreshCw}
          onClick={onSyncGarminClick}
          isSpinning={Boolean(isGarminSyncing)}
        />
      )}

      <div className="w-[1px] h-4 bg-app-border mx-1" aria-hidden="true" />

      {/* Workspace & App */}
      <HeaderIconButton
        label={areAllPanelsCollapsed ? 'Expand All Panels' : 'Collapse All Panels'}
        icon={areAllPanelsCollapsed ? LayoutList : Table}
        onClick={() => toggleAllPanels(areAllPanelsCollapsed)}
        subtleAccent={!areAllPanelsCollapsed}
      />
      <HeaderIconButton
        label={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
        icon={theme === 'dark' ? Sun : Moon}
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      />
      <HeaderIconButton
        label="Settings"
        icon={Settings}
        onClick={() => setShowSettings(true)}
      />
      <HeaderIconButton
        label="Help & Documentation"
        icon={BookOpen}
        onClick={() => setShowAboutModal(true)}
      />

      {onToggleHeaderPin && (
        <>
          <div className="hidden lg:block w-[1px] h-4 bg-app-border mx-1" aria-hidden="true" />
          <HeaderIconButton
            label={isHeaderPinned ? 'Auto-Hide Toolbar' : 'Pin Toolbar Open'}
            icon={isHeaderPinned ? PinOff : Pin}
            onClick={onToggleHeaderPin}
            ariaPressed={!isHeaderPinned}
            subtleAccent={!isHeaderPinned}
            className="hidden lg:flex"
          />
        </>
      )}
    </nav>
  );

  return (
    <>
      {/* Top-edge hover zone & centered grab handle when auto-hide slider is active */}
      {!isHeaderPinned && !isBarVisible && (
        <>
          <div
            onMouseEnter={revealBar}
            aria-hidden="true"
            className="hidden lg:block fixed top-0 left-0 right-0 h-3 z-[55]"
          />
          <div className="hidden lg:flex fixed top-0 left-0 right-0 z-[56] pointer-events-none">
            <div
              className={cn(
                'shrink-0 transition-[width] duration-200',
                isHistoryDockedOpen ? 'w-[280px] 2xl:w-[300px]' : 'w-0'
              )}
            />
            <div className="flex-1 flex justify-center">
              <button
                type="button"
                onMouseEnter={revealBar}
                onClick={revealBar}
                aria-label="Show header toolbar"
                className="pointer-events-auto group flex items-center justify-center w-20 h-3 rounded-b-full bg-app-card/90 backdrop-blur-md border border-t-0 border-app-border shadow-md hover:h-4 hover:border-orange-500/40 transition-all cursor-pointer"
              >
                <span className="w-8 h-0.5 rounded-full bg-orange-500/60 group-hover:bg-orange-500 transition-colors" />
              </button>
            </div>
            <div
              className={cn(
                'shrink-0 transition-[width] duration-200',
                isCoachDockedOpen ? 'w-[320px] 2xl:w-[350px]' : 'w-0'
              )}
            />
          </div>
        </>
      )}

      <header
        onMouseEnter={!isHeaderPinned ? revealBar : undefined}
        onMouseLeave={!isHeaderPinned ? scheduleHide : undefined}
        onFocusCapture={!isHeaderPinned ? revealBar : undefined}
        onBlurCapture={!isHeaderPinned ? (e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            scheduleHide();
          }
        } : undefined}
        className={cn(
          'border-b border-app-border z-50 transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
          isHeaderPinned
            ? 'bg-app-bg/50 backdrop-blur-md sticky top-0'
            : cn(
                'fixed top-0 left-0 right-0 z-[60] bg-app-bg/90 backdrop-blur-xl shadow-2xl',
                isBarVisible
                  ? 'translate-y-0 opacity-100 pointer-events-auto'
                  : '-translate-y-full opacity-0 pointer-events-none'
              )
        )}
      >
        <div className="relative w-full px-4 sm:px-6 py-2.5 sm:py-3 lg:py-0 lg:h-16 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Left Zone: Brand always pinned permanently left */}
          <div className="flex items-center justify-between sm:justify-start shrink-0 z-10">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-7 h-7 sm:w-8 sm:h-8 bg-orange-500 rounded-lg flex items-center justify-center shadow-lg shadow-orange-500/20 shrink-0">
                <Activity className="w-4 h-4 sm:w-5 sm:h-5 text-black" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap">
                VELO<span className="text-orange-500">ANALYTICS</span>
              </h1>
            </div>
          </div>

          {/* Tablet / Mobile flow (below lg, where sidebars cannot dock) */}
          <div className="flex lg:hidden items-center justify-center sm:justify-end">
            {iconCapsule}
          </div>

          {/* Desktop (lg+): mirror exact docked sidebar widths so capsule stays dead-center over main panels */}
          <div className="hidden lg:flex absolute inset-0 pointer-events-none items-center">
            <div
              className={cn(
                'shrink-0 transition-[width] duration-200',
                isHistoryDockedOpen ? 'w-[280px] 2xl:w-[300px]' : 'w-0'
              )}
            />
            <div className="flex-1 flex justify-center px-4">
              {iconCapsule}
            </div>
            <div
              className={cn(
                'shrink-0 transition-[width] duration-200',
                isCoachDockedOpen ? 'w-[320px] 2xl:w-[350px]' : 'w-0'
              )}
            />
          </div>
        </div>
      </header>
    </>
  );
};
