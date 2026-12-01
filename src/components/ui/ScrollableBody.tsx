import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ScrollableBodyProps {
  children: React.ReactNode;
  className?: string;
  scrollKey?: string | number;
}

/**
 * Vertical modal/panel scroll viewport with subtle thin scrollbar, top hairline fade,
 * and conditional bottom gradient + clickable micro-chevron when content extends below the fold.
 */
export const ScrollableBody: React.FC<ScrollableBodyProps> = ({
  children,
  className,
  scrollKey,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const checkOverflow = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const threshold = 8;
    setCanScrollUp(scrollTop > threshold);
    setCanScrollDown(scrollTop + clientHeight < scrollHeight - threshold);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (scrollKey !== undefined) {
      el.scrollTop = 0;
    }
    const rafId = requestAnimationFrame(checkOverflow);
    const timerId = window.setTimeout(checkOverflow, 120);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
    };
  }, [scrollKey, checkOverflow]);

  useEffect(() => {
    const el = scrollRef.current;
    const contentEl = contentRef.current;
    if (!el) return;

    const rafId = requestAnimationFrame(checkOverflow);
    const timerId = window.setTimeout(checkOverflow, 120);

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => checkOverflow())
      : null;
    resizeObserver?.observe(el);
    if (contentEl) resizeObserver?.observe(contentEl);

    const mutationObserver = typeof MutationObserver !== 'undefined' && contentEl
      ? new MutationObserver(() => checkOverflow())
      : null;
    if (contentEl) {
      mutationObserver?.observe(contentEl, { childList: true, subtree: true });
    }

    window.addEventListener('resize', checkOverflow);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [checkOverflow]);

  const scrollDownStep = () => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(180, Math.round(el.clientHeight * 0.6));
    el.scrollBy({ top: step, behavior: 'smooth' });
  };

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        ref={scrollRef}
        onScroll={checkOverflow}
        className={cn('flex-1 overflow-y-auto custom-scrollbar scroll-smooth', className)}
      >
        <div ref={contentRef}>{children}</div>
      </div>

      {/* Subtle top edge cue once scrolled */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-0 left-0 right-0 h-4 bg-gradient-to-b from-app-card/85 to-transparent transition-opacity duration-200',
          canScrollUp ? 'opacity-100' : 'opacity-0'
        )}
      />

      {/* Subtle bottom fade + micro down-chevron when more content sits below */}
      <div
        className={cn(
          'pointer-events-none absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-app-card via-app-card/70 to-transparent flex items-end justify-center pb-1.5 transition-opacity duration-200',
          canScrollDown ? 'opacity-100' : 'opacity-0'
        )}
      >
        {canScrollDown && (
          <button
            type="button"
            onClick={scrollDownStep}
            aria-label="Scroll down for more content"
            title="More below — scroll down"
            className="pointer-events-auto w-7 h-4 rounded-full bg-app-card/90 backdrop-blur-sm border border-app-border/80 flex items-center justify-center text-app-muted hover:text-orange-500 hover:border-orange-500/40 shadow-sm transition-all cursor-pointer"
          >
            <ChevronDown className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};
