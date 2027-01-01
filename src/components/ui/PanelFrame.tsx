import React, { useCallback, useEffect, useState } from 'react';
import { Maximize2, Minimize2, Pin, PinOff } from 'lucide-react';
import { cn } from '../../lib/utils';

interface UsePanelFullscreenResult {
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  exitFullscreen: () => void;
}

/**
 * Manages an in-app full-viewport focus mode for an individual dashboard panel.
 *
 * - Keeps the panel mounted in place so all React state, zoom ranges, tooltips,
 *   and exports remain live across enter/exit transitions.
 * - Captures Escape before global dashboard shortcuts so pressing Esc only exits
 *   the maximized panel.
 * - Locks document scrolling while maximized and restores it cleanly on exit.
 */
export function usePanelFullscreen(
  isExpanded: boolean,
  setIsExpanded: (expanded: boolean) => void
): UsePanelFullscreenResult {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next && !isExpanded) {
        setIsExpanded(true);
      }
      return next;
    });
  }, [isExpanded, setIsExpanded]);

  useEffect(() => {
    if (!isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsFullscreen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isFullscreen]);

  return { isFullscreen, toggleFullscreen, exitFullscreen };
}

interface PanelFrameProps extends React.HTMLAttributes<HTMLDivElement> {
  isFullscreen: boolean;
  children: React.ReactNode;
}

export const PanelFrame = React.forwardRef<HTMLDivElement, PanelFrameProps>(
  ({ isFullscreen, className, children, ...rest }, ref) => (
    <div
      ref={ref}
      className={cn(
        isFullscreen
          ? 'fixed inset-0 m-0! w-screen h-screen z-[90] bg-app-bg rounded-none border-0 p-4 sm:p-6 md:p-8 overflow-y-auto custom-scrollbar flex flex-col'
          : 'bg-app-card border border-app-border rounded-2xl sm:rounded-3xl p-4 sm:p-5 lg:p-6',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  )
);

PanelFrame.displayName = 'PanelFrame';

const DIALOG_FOCUS_STORAGE_PREFIX = 'veloanalytics_dialog_focus:';

/**
 * Manages full-viewport Focus mode for modals and slide-in drawers.
 *
 * - Persists the user's preferred Focus state per dialogId in localStorage.
 * - Captures Escape in capture phase ONLY while open & focused so the first
 *   Escape exits Focus back to windowed mode, and the second lets existing
 *   app shortcuts close the dialog normally.
 * - Locks body scroll while open & focused and restores it cleanly on exit.
 */
export function useDialogFullscreen(
  dialogId: string,
  isOpen: boolean
): UsePanelFullscreenResult {
  const storageKey = `${DIALOG_FOCUS_STORAGE_PREFIX}${dialogId}`;
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });

  const persist = useCallback(
    (next: boolean) => {
      try {
        window.localStorage.setItem(storageKey, String(next));
      } catch {
        // Ignore storage errors (private browsing / quota)
      }
    },
    [storageKey]
  );

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
    persist(false);
  }, [persist]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      persist(next);
      return next;
    });
  }, [persist]);

  useEffect(() => {
    if (!isOpen || !isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        exitFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, isFullscreen, exitFullscreen]);

  return { isFullscreen, toggleFullscreen, exitFullscreen };
}

interface DialogFocusButtonProps {
  isFullscreen: boolean;
  onToggle: () => void;
  label: string;
  className?: string;
}

export const DialogFocusButton: React.FC<DialogFocusButtonProps> = ({
  isFullscreen,
  onToggle,
  label,
  className,
}) => (
  <button
    type="button"
    onClick={onToggle}
    title={isFullscreen ? 'Exit Full Screen (ESC)' : 'Expand Full Screen'}
    aria-label={isFullscreen ? `Exit full screen for ${label}` : `Expand ${label} full screen`}
    className={cn(
      'px-3 py-1.5 bg-app-card border rounded-full text-[10px] font-bold uppercase tracking-widest transition-all flex items-center gap-1.5 group cursor-pointer whitespace-nowrap',
      isFullscreen
        ? 'border-orange-500/40 text-orange-500 hover:bg-orange-500 hover:text-black'
        : 'border-app-border text-orange-500/60 hover:text-orange-500 hover:border-orange-500/30',
      className
    )}
  >
    {isFullscreen ? (
      <>
        <span className="hidden sm:inline">Exit</span>
        <Minimize2 className="w-3 h-3 group-hover:scale-95 transition-transform" />
      </>
    ) : (
      <>
        <span className="hidden sm:inline">Focus</span>
        <Maximize2 className="w-3 h-3 group-hover:scale-110 transition-transform" />
      </>
    )}
  </button>
);

const PANEL_PIN_STORAGE_PREFIX = 'veloanalytics_panel_pin:';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches);
    setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

export function usePanelPin(panelId: string) {
  const storageKey = `${PANEL_PIN_STORAGE_PREFIX}${panelId}`;
  const [isPinned, setIsPinnedState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });

  const setIsPinned = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setIsPinnedState((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        try {
          window.localStorage.setItem(storageKey, String(resolved));
        } catch {
          // Ignore storage errors (private browsing / quota)
        }
        return resolved;
      });
    },
    [storageKey]
  );

  const togglePin = useCallback(() => {
    setIsPinned((prev) => !prev);
  }, [setIsPinned]);

  return { isPinned, setIsPinned, togglePin };
}

interface PanelPinButtonProps {
  isPinned: boolean;
  onToggle: () => void;
  label: string;
  className?: string;
}

export const PanelPinButton: React.FC<PanelPinButtonProps> = ({
  isPinned,
  onToggle,
  label,
  className,
}) => (
  <button
    type="button"
    onClick={onToggle}
    title={isPinned ? `Unpin ${label} (Switch to overlay drawer)` : `Pin ${label} open beside dashboard`}
    aria-label={isPinned ? `Unpin ${label}` : `Pin ${label} open`}
    aria-pressed={isPinned}
    className={cn(
      'p-1.5 bg-app-card border rounded-full text-[10px] font-bold uppercase tracking-widest transition-all flex items-center gap-1.5 group cursor-pointer whitespace-nowrap',
      isPinned
        ? 'border-orange-500/40 bg-orange-500/10 text-orange-500 hover:bg-orange-500 hover:text-black'
        : 'border-app-border text-app-muted hover:text-orange-500 hover:border-orange-500/30',
      className
    )}
  >
    {isPinned ? (
      <PinOff className="w-3.5 h-3.5" />
    ) : (
      <Pin className="w-3.5 h-3.5" />
    )}
  </button>
);
