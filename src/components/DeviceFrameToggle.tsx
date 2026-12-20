'use client';
import React, { useState, useEffect } from 'react';
import { Smartphone, Monitor } from 'lucide-react';

interface DeviceFrameToggleProps {
  children: React.ReactNode;
}

export default function DeviceFrameToggle({ children }: DeviceFrameToggleProps) {
  const [isFrameActive, setIsFrameActive] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const saved = localStorage.getItem('cupid_device_frame_mode');
    if (saved === 'phone') {
      setIsFrameActive(true);
    }
  }, []);

  const toggleFrame = () => {
    const nextState = !isFrameActive;
    setIsFrameActive(nextState);
    if (typeof window !== 'undefined') {
      localStorage.setItem('cupid_device_frame_mode', nextState ? 'phone' : 'full');
    }
  };

  if (!isMounted) return <>{children}</>;

  return (
    <>
      {/* Floating Toggle Switch (Desktop only preview control) */}
      <div className="hidden lg:block fixed bottom-6 right-6 z-50">
        <button
          onClick={toggleFrame}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-neutral-900/90 text-white hover:bg-black text-xs font-bold shadow-[0_8px_24px_rgba(0,0,0,0.25)] border border-white/10 backdrop-blur-md transition-all hover:scale-105 active:scale-95"
          title={isFrameActive ? 'Switch to Full Browser View' : 'Preview in Mobile Phone Frame'}
        >
          {isFrameActive ? (
            <>
              <Monitor size={15} className="text-[#FF5722]" />
              <span>Full Web View</span>
            </>
          ) : (
            <>
              <Smartphone size={15} className="text-[#7C3AED]" />
              <span>Mobile Phone Frame</span>
            </>
          )}
        </button>
      </div>

      {/* Conditional Phone Frame Wrapper */}
      {isFrameActive ? (
        <div className="min-h-[100dvh] w-full bg-[#EFECE6] py-8 px-4 flex flex-col items-center justify-center">
          {/* Top Label */}
          <div className="mb-4 flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-widest">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Native iPhone Preview Mode</span>
          </div>

          {/* iPhone 16 Pro Mockup Frame */}
          <div className="relative w-full max-w-[430px] min-h-[880px] bg-white rounded-[52px] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.35)] border-[8px] border-[#1C1917] overflow-hidden flex flex-col">
            {/* Dynamic Island Pill */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-28 h-6 bg-black rounded-full z-50 flex items-center justify-between px-3">
              <div className="w-2.5 h-2.5 rounded-full bg-[#111] border border-gray-800" />
              <div className="w-2 h-2 rounded-full bg-emerald-400" />
            </div>

            {/* Content within Phone Viewport */}
            <div className="flex-1 w-full overflow-y-auto no-scrollbar pt-6">
              {children}
            </div>

            {/* Bottom Home Indicator Bar */}
            <div className="w-full py-2 flex justify-center bg-white pointer-events-none">
              <div className="w-32 h-1 bg-gray-300 rounded-full" />
            </div>
          </div>
        </div>
      ) : (
        <>{children}</>
      )}
    </>
  );
}
