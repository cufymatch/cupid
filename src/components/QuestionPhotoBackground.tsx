'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { isImageDecoded, preloadDecodedImage } from '@/components/SmoothImage';

const QUESTION_BACKGROUNDS = [
  '/photos/back1_opt.jpg',
  '/photos/back2_opt.jpg',
  '/photos/back3_opt.jpg',
  '/photos/back4_opt.jpg',
  '/photos/back5_opt.jpg',
  '/photos/back6_opt.jpg',
];

interface QuestionPhotoBackgroundProps {
  currentStep: number;
}

const QuestionPhotoBackground = memo(function QuestionPhotoBackground({ currentStep }: QuestionPhotoBackgroundProps) {
  const safeIdx = Math.abs(currentStep) % QUESTION_BACKGROUNDS.length;
  const currentPhoto = QUESTION_BACKGROUNDS[safeIdx] || QUESTION_BACKGROUNDS[0];
  const nextPhoto = QUESTION_BACKGROUNDS[(safeIdx + 1) % QUESTION_BACKGROUNDS.length];
  const [lockedHeight, setLockedHeight] = useState<number | null>(null);
  const [readySrcs, setReadySrcs] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    QUESTION_BACKGROUNDS.forEach((src) => {
      if (isImageDecoded(src)) initial[src] = true;
    });
    return initial;
  });
  const lastWidthRef = useRef<number>(0);

  // Decode active background first, then gently warm only the next photo so slow connections never choke
  useEffect(() => {
    let active = true;
    preloadDecodedImage(currentPhoto).then(() => {
      if (!active) return;
      setReadySrcs((prev) => (prev[currentPhoto] ? prev : { ...prev, [currentPhoto]: true }));
      preloadDecodedImage(nextPhoto).then(() => {
        if (!active) return;
        setReadySrcs((prev) => (prev[nextPhoto] ? prev : { ...prev, [nextPhoto]: true }));
      });
    });
    return () => {
      active = false;
    };
  }, [currentPhoto, nextPhoto]);

  // Lock background height so Android keyboard open/close (adjustResize) never squashes or wobbles the background
  useEffect(() => {
    if (typeof window === 'undefined') return;
    lastWidthRef.current = window.innerWidth;
    setLockedHeight(window.innerHeight);

    let rafId: number | null = null;
    const handleResize = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (w !== lastWidthRef.current) {
          lastWidthRef.current = w;
          setLockedHeight(h);
        } else {
          setLockedHeight((prev) => (prev === null || h > prev ? h : prev));
        }
      });
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return (
    <div
      className="fixed top-0 left-0 right-0 overflow-hidden pointer-events-none z-0"
      style={{
        height: lockedHeight ? `${lockedHeight}px` : '100lvh',
        transform: 'translate3d(0,0,0)',
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
      }}
    >
      {/* 1. Base Warm Linen Background */}
      <div className="absolute inset-0 bg-[#FCFBF7]" />

      {/* 2. Soft Ambient Warm Glow — radial gradients avoid expensive full-screen blur filters */}
      <div
        className="absolute -top-32 -right-32 w-[600px] h-[600px]"
        style={{ background: 'radial-gradient(circle, rgba(255,106,57,0.16) 0%, rgba(255,184,140,0.08) 45%, transparent 72%)' }}
      />
      <div
        className="absolute -bottom-32 -left-32 w-[600px] h-[600px]"
        style={{ background: 'radial-gradient(circle, rgba(88,28,63,0.13) 0%, rgba(255,90,38,0.07) 45%, transparent 72%)' }}
      />

      {/* 3. Persistent GPU crossfade stack — reveals only after full decode so slow net never tears */}
      {QUESTION_BACKGROUNDS.map((src) => {
        const isReady = !!readySrcs[src] || isImageDecoded(src);
        const shouldMount = src === currentPhoto || src === nextPhoto || isReady;
        if (!shouldMount) return null;
        const isActive = src === currentPhoto && isReady;
        return (
          <img
            key={src}
            src={src}
            alt=""
            decoding="async"
            onLoad={(e) => {
              const el = e.currentTarget;
              const mark = () => setReadySrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
              if (typeof el.decode === 'function') {
                el.decode().then(mark).catch(mark);
              } else {
                mark();
              }
            }}
            className="absolute inset-0 w-full h-full object-cover object-center filter saturate-[1.12] contrast-[1.05]"
            style={{
              opacity: isActive ? 0.35 : 0,
              transition: 'opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: src === currentPhoto ? 'opacity' : 'auto',
              transform: 'translate3d(0,0,0)',
            }}
          />
        );
      })}

      {/* 4. Soft Frosted Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#FCFBF7]/75 via-[#FCFBF7]/55 to-[#FCFBF7]/85" />
    </div>
  );
});

export default QuestionPhotoBackground;
