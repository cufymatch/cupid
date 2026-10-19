'use client';

import React from 'react';

interface CupidLoadingProps {
  fullScreen?: boolean;
  text?: string;
  className?: string;
}

export default function CupidLoading({
  fullScreen = true,
  text,
  className = '',
}: CupidLoadingProps) {
  if (fullScreen) {
    return (
      <div
        className={`fixed inset-0 z-[999999] w-screen h-screen w-full h-full h-[100vh] h-[100dvh] overflow-hidden select-none bg-white flex items-center justify-center p-0 m-0 ${className}`}
      >
        <video
          src="/loading.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="w-full h-full object-cover"
        />
        {text && (
          <p className="absolute bottom-10 z-10 text-xs sm:text-sm font-bold text-[#1C1917]/70 tracking-wide animate-pulse font-sans px-4 text-center">
            {text}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={`relative flex flex-col items-center justify-center ${className}`}>
      <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-3xl overflow-hidden shadow-xl bg-white flex items-center justify-center">
        <video
          src="/loading.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="w-full h-full object-cover"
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
