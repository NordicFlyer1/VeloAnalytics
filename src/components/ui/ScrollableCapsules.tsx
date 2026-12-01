import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ScrollableCapsulesProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  ariaLabel?: string;
}

/**
 * Horizontal capsule slider aligned with AGENTS.md Section 7 & 12.
 * Automatically shows subtle edge fades and conditional left/right chevron cues
 * only when items overflow horizontally.
 */
export const ScrollableCapsules: React.FC<ScrollableCapsulesProps> = ({
  children,
  className,
  innerClassName,
  ariaLabel,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkOverflow = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const threshold = 4;
    setCanScrollLeft(scrollLeft > threshold);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - threshold);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const rafId = requestAnimationFrame(checkOverflow);
    const timerId = window.setTimeout(checkOverflow, 80);

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => checkOverflow())
      : null;
    resizeObserver?.observe(el);

    const mutationObserver = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => checkOverflow())
      : null;
    mutationObserver?.observe(el, { childList: true, subtree: true, characterData: true });

    window.addEventListener('resize', checkOverflow);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [checkOverflow, children]);

  const scrollStep = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(140, Math.round(el.clientWidth * 0.55));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const maskGradient = canScrollLeft && canScrollRight
    ? 'linear-gradient(to right, transparent 0%, black 26px, black calc(100% - 26px), transparent 100%)'
    : canScrollLeft
    ? 'linear-gradient(to right, transparent 0%, black 26px, black 100%)'
    : canScrollRight
    ? 'linear-gradient(to right, black 0%, black calc(100% - 26px), transparent 100%)'
    : undefined;

  return (
    <div
      className={cn(
        'relative flex items-center bg-app-bg/50 p-1 rounded-full border border-app-border max-w-full',
        className
      )}
    >
      <div
        ref={scrollRef}
        onScroll={checkOverflow}
        aria-label={ariaLabel}
        style={
          maskGradient
            ? { maskImage: maskGradient, WebkitMaskImage: maskGradient }
            : undefined
        }
        className={cn(
          'flex items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap scroll-smooth w-full',
          innerClassName
        )}
      >
        {children}
      </div>

      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollStep(-1)}
          aria-label="Scroll options left"
          title="Scroll left"
          className="absolute left-1.5 z-10 w-5 h-5 rounded-full bg-app-card/90 backdrop-blur-sm border border-app-border/80 flex items-center justify-center text-app-muted hover:text-orange-500 hover:border-orange-500/40 shadow-sm transition-all cursor-pointer"
        >
          <ChevronLeft className="w-3 h-3" />
        </button>
      )}

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollStep(1)}
          aria-label="Scroll options right"
          title="Scroll right"
          className="absolute right-1.5 z-10 w-5 h-5 rounded-full bg-app-card/90 backdrop-blur-sm border border-app-border/80 flex items-center justify-center text-app-muted hover:text-orange-500 hover:border-orange-500/40 shadow-sm transition-all cursor-pointer"
        >
          <ChevronRight className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};
