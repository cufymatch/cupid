'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronLeft, Sparkles, ShieldCheck, Heart } from 'lucide-react';
import ThemeColor from '@/components/ThemeColor';

export interface OnboardingSlide {
  id: string;
  badge: string;
  BadgeIcon: React.ElementType;
  headlineTop: string;
  headlineAccent: string;
  subtitle: string;
  image: string;
  imagePosition: string;
  imageAlt: string;
  ctaText: string;
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 'find-person',
    badge: 'GENUINE MATCHMAKING',
    BadgeIcon: Sparkles,
    headlineTop: 'Find your',
    headlineAccent: 'person',
    subtitle: 'Real people. Meaningful relationships.',
    image: '/photos/sunset_couple.jpg',
    imagePosition: 'object-bottom',
    imageAlt: 'Couple watching sunset on terrace',
    ctaText: 'Get Started',
  },
  {
    id: 'verified-singles',
    badge: '100% HUMAN VERIFIED',
    BadgeIcon: ShieldCheck,
    headlineTop: 'Zero bots.',
    headlineAccent: 'Zero fakes.',
    subtitle: 'Every profile is manually audited. Only genuine singles.',
    image: '/photos/couple2.jpg',
    imagePosition: 'object-center',
    imageAlt: 'Authentic singles laughing together',
    ctaText: 'Continue',
  },
  {
    id: 'real-love',
    badge: 'INTENT FIRST',
    BadgeIcon: Heart,
    headlineTop: 'Fall in love,',
    headlineAccent: 'for real.',
    subtitle: 'Thoughtful prompts designed for dates that turn into love.',
    image: '/photos/couple5.jpg',
    imagePosition: 'object-center',
    imageAlt: 'Romantic couple having real connection',
    ctaText: 'Get Started',
  },
];

import type { Variants } from 'framer-motion';

// SaaS-level spring and transition physics (Linear / Duolingo / Hinge caliber)
const slideVariants: Variants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 260 : -260,
    opacity: 0,
    scale: 0.92,
    filter: 'blur(8px)',
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    filter: 'blur(0px)',
    transition: {
      x: { type: 'spring' as const, stiffness: 340, damping: 28, mass: 0.75 },
      opacity: { duration: 0.32, ease: 'easeOut' },
      scale: { type: 'spring' as const, stiffness: 320, damping: 26 },
      filter: { duration: 0.25 },
    },
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -260 : 260,
    opacity: 0,
    scale: 0.92,
    filter: 'blur(8px)',
    transition: {
      x: { type: 'spring' as const, stiffness: 340, damping: 28, mass: 0.75 },
      opacity: { duration: 0.22, ease: 'easeIn' },
      scale: { duration: 0.22 },
      filter: { duration: 0.2 },
    },
  }),
};

// Background crossfade with subtle cinematic scale
const bgVariants: Variants = {
  enter: {
    opacity: 0,
    scale: 1.08,
  },
  center: {
    opacity: 1,
    scale: 1,
    transition: {
      opacity: { duration: 0.55, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
      scale: { duration: 0.75, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
    },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    transition: {
      opacity: { duration: 0.35, ease: 'easeInOut' },
      scale: { duration: 0.35 },
    },
  },
};

interface OnboardingCarouselProps {
  onComplete?: () => void;
  onLogin?: () => void;
}

export default function OnboardingCarousel({ onComplete, onLogin }: OnboardingCarouselProps) {
  const router = useRouter();
  const [[currentSlide, direction], setSlideState] = useState<[number, number]>([0, 0]);
  const [isNavigating, setIsNavigating] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  // Preload all slide images immediately for zero blank flash
  useEffect(() => {
    SLIDES.forEach((slide) => {
      const img = new Image();
      img.src = slide.image;
    });
  }, []);

  const slideIndex = ((currentSlide % SLIDES.length) + SLIDES.length) % SLIDES.length;
  const slide = SLIDES[slideIndex];

  const handleNext = useCallback(() => {
    if (isNavigating) return;

    if (slideIndex < SLIDES.length - 1) {
      setSlideState(([prev]) => [prev + 1, 1]);
    } else {
      // Reached final slide — navigate with smooth exit
      setIsNavigating(true);
      if (onComplete) {
        onComplete();
      } else {
        router.push('/signup');
      }
    }
  }, [slideIndex, isNavigating, onComplete, router]);

  const handlePrev = useCallback(() => {
    if (isNavigating) return;
    if (slideIndex > 0) {
      setSlideState(([prev]) => [prev - 1, -1]);
    }
  }, [slideIndex, isNavigating]);

  const handleDotClick = useCallback(
    (targetIndex: number) => {
      if (isNavigating || targetIndex === slideIndex) return;
      const newDirection = targetIndex > slideIndex ? 1 : -1;
      setSlideState([targetIndex, newDirection]);
    },
    [slideIndex, isNavigating]
  );

  const handleSkip = useCallback(() => {
    if (isNavigating) return;
    setIsNavigating(true);
    if (onComplete) {
      onComplete();
    } else {
      router.push('/signup');
    }
  }, [isNavigating, onComplete, router]);

  const handleSignIn = useCallback(() => {
    if (isNavigating) return;
    setIsNavigating(true);
    if (onLogin) {
      onLogin();
    } else {
      router.push('/login');
    }
  }, [isNavigating, onLogin, router]);

  // Touch swipe detection for mobile screens
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;

    // Only register distinct horizontal swipes
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 40) {
      if (deltaX < 0) {
        // Swiped right-to-left -> Next slide
        handleNext();
      } else {
        // Swiped left-to-right -> Prev slide
        handlePrev();
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  // Easter egg: 3 clicks on logo opens agent portal
  const [logoClicks, setLogoClicks] = useState(0);
  const handleLogoClick = () => {
    setLogoClicks((prev) => {
      const next = prev + 1;
      if (next === 3) {
        router.push('/agent/login');
        return 0;
      }
      return next;
    });
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 w-full h-full h-[100dvh] overflow-hidden select-none flex flex-col justify-between bg-[#FCFAF6] z-40 touch-pan-y"
    >
      <ThemeColor color="#FCFAF6" />

      {/* ───────────────────────────────────────────────────────────────────────
          BACKGROUND LAYER: Smooth crossfade + subtle parallax zoom
      ───────────────────────────────────────────────────────────────────────── */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={slide.id}
            variants={bgVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="absolute inset-0 w-full h-full"
          >
            <img
              src={slide.image}
              alt={slide.imageAlt}
              fetchPriority={slideIndex === 0 ? 'high' : 'auto'}
              decoding="async"
              className={`w-full h-full object-cover ${slide.imagePosition}`}
            />
          </motion.div>
        </AnimatePresence>

        {/* Multi-stage warm frosted cream overlay matching design token #FCFAF6 */}
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              'linear-gradient(to bottom, #FCFAF6 0%, #FCFAF6 26%, rgba(252,250,246,0.92) 42%, rgba(252,250,246,0.18) 64%, rgba(0,0,0,0.04) 82%, rgba(0,0,0,0.32) 100%)',
          }}
        />
      </div>

      {/* ───────────────────────────────────────────────────────────────────────
          TOP HEADER BAR: Logo + Back button + Skip button
      ───────────────────────────────────────────────────────────────────────── */}
      <header className="relative z-30 w-full px-5 pt-8 sm:pt-12 flex items-center justify-between">
        {/* Left: Back button (visible when slideIndex > 0) */}
        <div className="w-16 flex items-center">
          <AnimatePresence>
            {slideIndex > 0 && (
              <motion.button
                type="button"
                initial={{ opacity: 0, x: -10, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -10, scale: 0.9 }}
                onClick={handlePrev}
                className="w-9 h-9 rounded-full bg-white/80 backdrop-blur-md border border-black/5 flex items-center justify-center text-[#1C1917] shadow-xs active:scale-90 transition-transform cursor-pointer"
                aria-label="Previous slide"
              >
                <ChevronLeft size={20} className="stroke-[2.5] -ml-0.5" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Center: Brand Logo with gentle tap feedback */}
        <motion.div
          onClick={handleLogoClick}
          whileTap={{ scale: 0.94 }}
          className="cursor-pointer inline-flex items-center justify-center"
        >
          <img
            src="/photos/logo.png"
            alt="Cupid"
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-sm transition-transform"
          />
        </motion.div>

        {/* Right: Clean SaaS Skip button */}
        <div className="w-16 flex items-center justify-end">
          {slideIndex < SLIDES.length - 1 ? (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={handleSkip}
              className="text-[12px] sm:text-[13px] font-bold text-[#1C1917]/70 bg-white/75 backdrop-blur-md px-3 py-1.5 rounded-full border border-black/5 shadow-xs active:scale-92 transition-all cursor-pointer hover:text-[#1C1917]"
            >
              Skip
            </motion.button>
          ) : (
            <div className="w-9 h-9" />
          )}
        </div>
      </header>

      {/* ───────────────────────────────────────────────────────────────────────
          MIDDLE CONTENT AREA: SaaS-Level Touch Drag + Staggered Slide Content
      ───────────────────────────────────────────────────────────────────────── */}
      <div className="relative z-20 flex-1 flex flex-col justify-start px-6 pt-3 sm:pt-6 overflow-hidden">
        <motion.div
          className="w-full h-full flex flex-col items-center cursor-grab active:cursor-grabbing"
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.2}
          onDragEnd={(_, info) => {
            const swipeThreshold = 45;
            const velocityThreshold = 350;
            if (info.offset.x < -swipeThreshold || info.velocity.x < -velocityThreshold) {
              handleNext();
            } else if (info.offset.x > swipeThreshold || info.velocity.x > velocityThreshold) {
              handlePrev();
            }
          }}
        >
          <AnimatePresence initial={false} custom={direction} mode="wait">
            <motion.div
              key={slide.id}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="w-full text-center flex flex-col items-center"
            >
              {/* Micro-Pill Feature Badge */}
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.08, type: 'spring', stiffness: 350, damping: 25 }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 backdrop-blur-md border border-[#FF5A26]/20 shadow-xs mb-3 text-[11px] sm:text-xs font-black tracking-wider uppercase text-[#FF5A26]"
              >
                <slide.BadgeIcon size={13} className="stroke-[2.5]" />
                <span>{slide.badge}</span>
              </motion.div>

              {/* Bold Dating App Headline */}
              <motion.h1
                initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ delay: 0.12, type: 'spring', stiffness: 320, damping: 28 }}
                className="text-[40px] sm:text-[48px] font-black text-[#1C1917] tracking-[-0.035em] leading-[1.04]"
              >
                {slide.headlineTop}
                <br />
                <motion.span
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.18, type: 'spring', stiffness: 350, damping: 26 }}
                  className="text-[#FF5A26] inline-block"
                >
                  {slide.headlineAccent}
                </motion.span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.32 }}
                className="text-sm sm:text-base font-semibold text-[#4B5563] mt-2.5 max-w-[310px] tracking-[-0.01em] leading-snug"
              >
                {slide.subtitle}
              </motion.p>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      {/* ───────────────────────────────────────────────────────────────────────
          BOTTOM SECTION: SaaS Pill Button + Dynamic Expanding Dots + Sign In
      ───────────────────────────────────────────────────────────────────────── */}
      <footer className="relative z-30 w-full px-6 pb-6 sm:pb-9 flex flex-col items-center">
        {/* Primary CTA Pill Button with tactile feedback & right-to-left swipe trigger */}
        <motion.button
          type="button"
          onClick={handleNext}
          disabled={isNavigating}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          className="w-full max-w-[340px] h-[56px] rounded-full text-white font-black text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_12px_32px_rgba(255,90,38,0.52)] cursor-pointer select-none transition-shadow relative overflow-hidden"
          style={{
            background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)',
          }}
        >
          {/* Subtle gradient shine reflection */}
          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 60%)',
            }}
          />

          <span className="relative z-10">{slide.ctaText}</span>
          <motion.div
            className="relative z-10"
            animate={{ x: [0, 4, 0] }}
            transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
          >
            <ArrowRight size={22} className="stroke-[2.8]" />
          </motion.div>
        </motion.button>

        {/* ─────────────────────────────────────────────────────────────────────
            THE 3 DYNAMIC SAAS PAGINATION DOTS:
            Smooth layout spring animation, expanding active pill indicator
        ─────────────────────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-center gap-2.5 mt-4 py-1">
          {SLIDES.map((s, idx) => {
            const isActive = idx === slideIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleDotClick(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className="group relative flex items-center justify-center p-1 focus:outline-none cursor-pointer"
              >
                {isActive ? (
                  <motion.div
                    layoutId="activeOnboardingDot"
                    transition={{
                      type: 'spring',
                      stiffness: 450,
                      damping: 32,
                    }}
                    className="h-2.5 w-7 rounded-full bg-gradient-to-r from-[#FF6A39] to-[#FF451A] shadow-[0_2px_10px_rgba(255,90,38,0.6)]"
                  />
                ) : (
                  <motion.div
                    className="h-2.5 w-2.5 rounded-full bg-white/80 border border-black/15 shadow-xs group-hover:bg-white group-active:scale-90 transition-all"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Sign In Link for existing members */}
        <p className="text-xs sm:text-[13px] font-semibold text-[#1C1917]/75 mt-3 select-none">
          Already have an account?{' '}
          <button
            type="button"
            onClick={handleSignIn}
            className="font-black text-[#1C1917] underline decoration-[#FF5A26] underline-offset-2 hover:text-[#FF5A26] transition-colors cursor-pointer"
          >
            Sign In
          </button>
        </p>
      </footer>
    </div>
  );
}
