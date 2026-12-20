'use client';

import React from 'react';

interface AppShellProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Shared full-viewport flex shell. Prevents document/body scrolling and pairs
 * with <ScreenScroll> (the single inner scroller) and optional <ScreenFooter>.
 */
export function AppShell({ children, className = '', style }: AppShellProps) {
  return (
    <div className={`app-shell ${className}`.trim()} style={style}>
      {children}
    </div>
  );
}

interface ScreenScrollProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  scrollRef?: React.Ref<HTMLDivElement>;
}

/**
 * The ONLY scrollable container on a screen or modal sheet.
 * Uses overscroll-behavior-y: contain and touch-action: pan-y so downward
 * drags never propagate to Android Chrome's pull-to-refresh or lock upward scroll.
 */
export function ScreenScroll({
  children,
  className = '',
  scrollRef,
  ...rest
}: ScreenScrollProps) {
  return (
    <div
      ref={scrollRef}
      className={`screen-scroll ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

interface ScreenFooterProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Non-fixed flex footer that stays pinned below <ScreenScroll> without
 * overlapping scroll content or jumping independently when the keyboard opens.
 */
export function ScreenFooter({ children, className = '', style }: ScreenFooterProps) {
  return (
    <div className={`screen-footer ${className}`.trim()} style={style}>
      {children}
    </div>
  );
}
