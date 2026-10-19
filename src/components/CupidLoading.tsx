'use client';

import React from 'react';
import ThemeColor from '@/components/ThemeColor';

interface CupidLoadingProps {
  fullScreen?: boolean;
  text?: string;
  className?: string;
  videoClassName?: string;
}

export default function CupidLoading({
  fullScreen = true,
  text,
  className = '',
  videoClassName = '',
}: CupidLoadingProps) {
  if (fullScreen) {
    return (
      <div
        className={`fixed inset-0 z-[999999] w-full h-full h-[100vh] h-[100dvh] flex flex-col items-center justify-center select-none overflow-hidden bg-black ${className}`}
      >
        <ThemeColor color="#000000" />
        <div className="relative w-full h-full flex flex-col items-center justify-center p-4">
          <video
            src="/loading.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className={`w-full h-full max-w-sm sm:max-w-md max-h-[85vh] object-contain ${videoClassName}`}
          />
          {text && (
            <p className="absolute bottom-10 z-10 text-xs sm:text-sm font-bold text-white/85 tracking-wide animate-pulse font-sans px-4 text-center">
              {text}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative flex flex-col items-center justify-center ${className}`}>
      <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-2xl overflow-hidden shadow-xl bg-black flex items-center justify-center">
        <video
          src="/loading.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className={`w-full h-full object-contain ${videoClassName}`}
        />
      </div>
      {text && (
        <p className="mt-3 text-xs font-bold text-[#1C1917]/70 tracking-wide animate-pulse">
          {text}
        </p>
      )}
    </div>
  );
}
