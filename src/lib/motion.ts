'use client';

/**
 * Central Motion Tokens — Hinge-inspired calm, consistent GPU timing across Cupid.
 */

export const MOTION_DURATION = {
  fast: 0.12, // 120ms — button press, chip toggle
  base: 0.22, // 220ms — tab switch, modal/sheet enter & exit
  slow: 0.32, // 320ms — card transitions, celebratory reveals
} as const;

export const MOTION_EASE = {
  out: [0.22, 1, 0.36, 1] as const,
  inOut: [0.4, 0, 0.2, 1] as const,
} as const;

export const MOTION_SPRING = {
  sheet: { type: 'spring' as const, stiffness: 360, damping: 32, mass: 0.78 },
  card: { type: 'spring' as const, stiffness: 340, damping: 28, mass: 0.75 },
  press: { type: 'spring' as const, stiffness: 500, damping: 30 },
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
