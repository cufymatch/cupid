'use client';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import ThemeColor from '@/components/ThemeColor';

export default function GetStartedPage() {
  const router = useRouter();

  return (
    <div className="fixed inset-0 w-full h-full h-[100dvh] overflow-hidden select-none flex flex-col justify-between bg-[#FCFAF6]">
      <ThemeColor color="#FCFAF6" />

      {/* Fullscreen background sunset couple photo */}
      <div className="absolute inset-0 z-0">
        <img
          src="/photos/sunset_couple.jpg"
          alt="Couple watching sunset"
          className="w-full h-full object-cover object-bottom"
        />
        {/* Smooth gradient fade to warm cream background at top */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to bottom, #FCFAF6 0%, #FCFAF6 24%, rgba(252,250,246,0.88) 40%, rgba(252,250,246,0.1) 62%, rgba(0,0,0,0.05) 85%, rgba(0,0,0,0.25) 100%)'
          }}
        />
      </div>

      {/* Top Section: Logo, Title, Subtitle */}
      <div className="relative z-10 w-full px-6 pt-10 sm:pt-14 text-center">
        {/* Transparent Brand Logo */}
        <div
          onClick={() => router.push('/')}
          className="cursor-pointer inline-block mb-5"
        >
          <img
            src="/photos/logo.png"
            alt="Cupid"
            className="w-18 h-18 sm:w-20 sm:h-20 object-contain mx-auto active:scale-95 transition-transform drop-shadow-sm"
          />
        </div>

        {/* Dating App Punchy Heavy Bold Headline */}
        <h1 className="text-[44px] sm:text-[50px] font-black text-[#1C1917] tracking-[-0.03em] leading-[1.04]">
          Find your<br />
          <span className="text-[#FF5A26]">person</span>
        </h1>

        {/* Subtitle */}
        <p className="text-base sm:text-lg font-semibold text-[#4B5563] mt-3 tracking-[-0.01em]">
          Real people. Meaningful relationships.
        </p>
      </div>

      {/* Bottom Section: Get Started Button & Pagination Dots */}
      <div className="relative z-10 w-full px-6 pb-8 sm:pb-10 flex flex-col items-center">
        {/* Pill Get Started Button */}
        <button
          onClick={() => router.push('/signup')}
          className="w-full max-w-[340px] h-[56px] rounded-full text-white font-extrabold text-base tracking-wide flex items-center justify-center gap-2 active:scale-95 transition-all shadow-[0_12px_32px_rgba(255,90,38,0.48)] cursor-pointer"
          style={{
            background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)'
          }}
        >
          <span>Get Started</span>
          <ArrowRight size={22} className="stroke-[2.8]" />
        </button>

        {/* 3 Pagination Dots */}
        <div className="flex items-center justify-center gap-2.5 mt-4">
          <div className="w-2.5 h-2.5 rounded-full bg-[#FF5A26] shadow-sm" />
          <div className="w-2.5 h-2.5 rounded-full bg-white/75 border border-black/10" />
          <div className="w-2.5 h-2.5 rounded-full bg-white/75 border border-black/10" />
        </div>
      </div>
    </div>
  );
}
