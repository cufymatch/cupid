'use client';

import { useEffect, useRef, useState } from 'react';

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

export default function QuestionPhotoBackground({ currentStep }: QuestionPhotoBackgroundProps) {
  const currentPhoto = QUESTION_BACKGROUNDS[currentStep % QUESTION_BACKGROUNDS.length] || QUESTION_BACKGROUNDS[0];
  const [lockedHeight, setLockedHeight] = useState<number | null>(null);
  const lastWidthRef = useRef<number>(0);

  // Lock background height so Android keyboard open/close (adjustResize) never squashes or wobbles the background
  useEffect(() => {
    if (typeof window === 'undefined') return;
    lastWidthRef.current = window.innerWidth;
    setLockedHeight(window.innerHeight);

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w !== lastWidthRef.current) {
        lastWidthRef.current = w;
        setLockedHeight(h);
      } else {
        setLockedHeight((prev) => (prev === null || h > prev ? h : prev));
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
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
      }}
    >
      {/* 1. Base Warm Linen Background */}
      <div className="absolute inset-0 bg-[#FCFBF7]" />

      {/* 2. Soft Ambient Warm Glow */}
      <div className="absolute -top-32 -right-32 w-[600px] h-[600px] bg-gradient-to-bl from-[#FF6A39]/18 via-[#FFB88C]/10 to-transparent blur-3xl" />
      <div className="absolute -bottom-32 -left-32 w-[600px] h-[600px] bg-gradient-to-tr from-[#581C3F]/14 via-[#FF5A26]/8 to-transparent blur-3xl" />

      {/* 3. Persistent GPU crossfade stack — zero flash/glitch when stepping or opening keyboard */}
      {QUESTION_BACKGROUNDS.map((src) => {
        const isActive = src === currentPhoto;
        return (
          <img
            key={src}
            src={src}
            alt=""
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center filter saturate-[1.12] contrast-[1.05]"
            style={{
              opacity: isActive ? 0.35 : 0,
              transition: 'opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'opacity',
            }}
          />
        );
      })}

      {/* 4. Soft Frosted Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#FCFBF7]/75 via-[#FCFBF7]/55 to-[#FCFBF7]/85" />
    </div>
  );
}
