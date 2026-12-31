import React, { useCallback, useEffect, useState } from 'react';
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
          : 'bg-app-card border border-app-border rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  )
);

PanelFrame.displayName = 'PanelFrame';
