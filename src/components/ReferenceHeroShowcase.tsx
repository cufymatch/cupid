'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Sparkles, ArrowRight, CheckCircle2, ChevronRight } from 'lucide-react';

interface ShowcaseProps {
  onGetStarted?: () => void;
  className?: string;
}

export default function ReferenceHeroShowcase({ onGetStarted, className = '' }: ShowcaseProps) {
  const router = useRouter();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAgeChecked, setIsAgeChecked] = useState(true);
  const [isAutoPlay, setIsAutoPlay] = useState(true);

  // 3 Slides matching reference UI images
  const TOTAL_SLIDES = 3;

  useEffect(() => {
    if (!isAutoPlay) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % TOTAL_SLIDES);
    }, 6000);
    return () => clearInterval(timer);
  }, [isAutoPlay]);

  const handleAction = () => {
    if (onGetStarted) {
      onGetStarted();
    } else {
      router.push('/signup');
    }
  };

  return (
    <div
      className={`relative w-full max-w-[420px] mx-auto bg-white rounded-[36px] shadow-[0_20px_60px_rgba(124,58,237,0.12)] border border-[#F1F0EC] overflow-hidden flex flex-col justify-between select-none ${className}`}
      style={{ minHeight: '620px' }}
      onMouseEnter={() => setIsAutoPlay(false)}
      onTouchStart={() => setIsAutoPlay(false)}
    >
      {/* Mobile Status Bar Simulation */}
      <div className="pt-3 px-6 pb-2 flex items-center justify-between z-20">
        <span className="text-[12px] font-bold text-gray-900 tracking-tight">9:41</span>
        {/* Dynamic Island Pill */}
        <div className="w-20 h-4.5 bg-black rounded-full flex items-center justify-end px-2 gap-1.5 shadow-sm">
          <div className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
        </div>
        <div className="flex items-center gap-1.5 text-gray-900">
          <span className="text-[10px] font-bold">5G</span>
          <div className="w-5 h-2.5 border border-gray-900 rounded-sm p-0.5 flex items-center">
            <div className="h-full w-full bg-gray-900 rounded-[1px]" />
          </div>
        </div>
      </div>

      {/* Main Slide Stage */}
      <div className="relative flex-1 flex flex-col justify-between p-6 overflow-hidden">
        <AnimatePresence mode="wait">
          {/* SLIDE 0: Concentric Orbit Constellation (Ref Image 3) */}
          {currentSlide === 0 && (
            <motion.div
              key="slide-orbit"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col justify-between"
            >
              {/* Graphic: Orbital Solar Rings with Revolving Avatars */}
              <div className="relative w-full h-[290px] flex items-center justify-center my-2">
                {/* Center Core Profile */}
                <div className="relative z-10 w-22 h-22 rounded-full p-1 bg-gradient-to-tr from-[#7C3AED] via-[#FF5722] to-[#FF9E00] shadow-[0_8px_30px_rgba(255,87,34,0.35)]">
                  <div className="w-full h-full rounded-full overflow-hidden bg-white p-0.5">
                    <img
                      src="/photos/front1.jpg"
                      alt="Featured Member"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  {/* Subtle pulsing beacon */}
                  <div className="absolute inset-0 rounded-full border-2 border-white/60 animate-ping pointer-events-none" />
                </div>

                {/* Inner Orbit Track */}
                <div className="absolute w-[180px] h-[180px] rounded-full border border-dashed border-[#FF6A39]/30 orbit-cw">
                  {/* Orbiting Avatar 1 */}
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full p-0.5 bg-gradient-to-r from-[#7C3AED] to-[#FF5722] shadow-md counter-orbit overflow-hidden">
                    <img src="/photos/front2.jpg" alt="Member" className="w-full h-full object-cover rounded-full" />
                  </div>
                  {/* Orbiting Particle */}
                  <div className="absolute bottom-2 left-6 w-2.5 h-2.5 rounded-full bg-[#FF5722] shadow-[0_0_8px_#FF5722]" />
                </div>

                {/* Outer Orbit Track */}
                <div className="absolute w-[270px] h-[270px] rounded-full border border-[#7C3AED]/20 orbit-ccw">
                  {/* Orbiting Avatar 2 */}
                  <div className="absolute top-10 -right-2 w-9 h-9 rounded-full p-0.5 bg-gradient-to-r from-[#FF5722] to-[#FF9E00] shadow-md counter-orbit overflow-hidden">
                    <img src="/photos/couple1.jpg" alt="Member" className="w-full h-full object-cover rounded-full" />
                  </div>
                  {/* Orbiting Avatar 3 */}
                  <div className="absolute bottom-8 -left-2 w-8 h-8 rounded-full p-0.5 bg-gradient-to-r from-[#7C3AED] to-[#FF5722] shadow-md counter-orbit overflow-hidden">
                    <img src="/photos/front3.jpg" alt="Member" className="w-full h-full object-cover rounded-full" />
                  </div>
                  {/* Orbiting Gradient Particle Dots */}
                  <div className="absolute top-2 left-10 w-2 h-2 rounded-full bg-[#7C3AED] shadow-[0_0_6px_#7C3AED]" />
                  <div className="absolute -bottom-1 right-20 w-3 h-3 rounded-full bg-[#FF6A39] shadow-[0_0_8px_#FF6A39]" />
                </div>
              </div>

              {/* Title & Copy matching Ref Image 3 */}
              <div className="mt-4">
                <h2 className="text-[26px] sm:text-[28px] font-extrabold text-[#0F1E36] leading-[1.15] tracking-tight">
                  Swipe, Chat, and<br />Make Friends<br />Instantly!
                </h2>
                <p className="mt-2 text-xs sm:text-[13px] text-gray-500 font-medium leading-relaxed">
                  Connect with genuine, verified members ready for authentic conversations.
                </p>
              </div>

              {/* Bottom Actions Row */}
              <div className="mt-6 flex items-center justify-between gap-4">
                {/* Stepper Dots (Ref Image 3: 2 dots + active pill) */}
                <div className="flex items-center gap-1.5">
                  <div className="pill-stepper-active" />
                  <div className="pill-stepper-dot cursor-pointer" onClick={() => setCurrentSlide(1)} />
                  <div className="pill-stepper-dot cursor-pointer" onClick={() => setCurrentSlide(2)} />
                </div>

                {/* Primary Action Button */}
                <button
                  onClick={handleAction}
                  className="btn-cufy-gradient flex-1 max-w-[170px]"
                >
                  Sign Up
                </button>
              </div>
            </motion.div>
          )}

          {/* SLIDE 1: Hexagonal Honeycomb Age Verification (Ref Image 2) */}
          {currentSlide === 1 && (
            <motion.div
              key="slide-hex"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col justify-between"
            >
              {/* Graphic: Honeycomb Hexagonal Cluster with Connecting Bridges */}
              <div className="relative w-full h-[290px] flex items-center justify-center my-2">
                {/* Ambient Glow */}
                <div className="absolute inset-0 bg-radial from-[#FF5722]/10 via-transparent to-transparent pointer-events-none" />

                {/* Cluster Layout */}
                <div className="relative w-[280px] h-[250px]">
                  {/* Node 1: Top-left Photo */}
                  <div className="absolute top-0 left-12 w-16 h-18 hex-node bg-gray-200 shadow-md p-0.5 z-10">
                    <img src="/photos/front1.jpg" alt="Verified Member" className="w-full h-full object-cover hex-node" />
                  </div>

                  {/* Node 2: Top-right Solid Purple Gradient */}
                  <div className="absolute top-2 right-12 w-18 h-20 hex-node bg-gradient-to-br from-[#7C3AED] to-[#9333EA] shadow-lg z-0" />

                  {/* Connecting Gradient Bridge 1 */}
                  <div className="absolute top-14 left-16 right-16 h-2 bg-gradient-to-r from-[#FF5400] via-[#FF3B30] to-[#7C3AED] rounded-full z-0 transform -rotate-12" />

                  {/* Node 3: Center Left Fiery Orange Hexagon */}
                  <div className="absolute top-18 left-2 w-18 h-20 hex-node bg-gradient-to-br from-[#FF5400] to-[#FF9E00] shadow-lg z-0" />

                  {/* Node 4: True Center Photo Hexagon */}
                  <div className="absolute top-18 left-24 w-20 h-22 hex-node bg-white shadow-xl p-0.5 z-20">
                    <img src="/photos/front2.jpg" alt="Verified Member" className="w-full h-full object-cover hex-node" />
                  </div>

                  {/* Node 5: Center Right Fiery Orange Node */}
                  <div className="absolute top-22 right-4 w-18 h-20 hex-node bg-gradient-to-br from-[#FF5400] to-[#FF7A00] shadow-md z-0" />

                  {/* Node 6: Bottom Left Deep Purple Hexagon */}
                  <div className="absolute bottom-2 left-14 w-18 h-20 hex-node bg-gradient-to-br from-[#7C3AED] to-[#C77DFF] shadow-lg z-0" />

                  {/* Node 7: Bottom Right Photo Hexagon */}
                  <div className="absolute bottom-0 right-14 w-18 h-20 hex-node bg-white shadow-xl p-0.5 z-10">
                    <img src="/photos/front3.jpg" alt="Verified Member" className="w-full h-full object-cover hex-node" />
                  </div>
                </div>
              </div>

              {/* Title & Copy matching Ref Image 2 */}
              <div className="mt-4">
                <h2 className="text-[26px] sm:text-[28px] font-extrabold text-[#09090B] leading-[1.15] tracking-tight">
                  Verify Your Age<br />for Access
                </h2>
                <p className="mt-2 text-xs sm:text-[13px] text-gray-500 font-medium leading-relaxed">
                  Verify your age to ensure secure and verified access to members and services.
                </p>
              </div>

              {/* Bottom Actions Row matching Ref Image 2 */}
              <div className="mt-6 flex items-center justify-between gap-3">
                {/* 18+ Toggle Badge */}
                <button
                  type="button"
                  onClick={() => setIsAgeChecked(!isAgeChecked)}
                  className={`px-3.5 py-3 rounded-full border flex items-center gap-2 transition-all ${
                    isAgeChecked
                      ? 'border-[#FF5722]/30 bg-[#FFF5F2] text-[#FF5722]'
                      : 'border-gray-200 bg-white text-gray-400'
                  }`}
                >
                  <span className="text-xs font-black">18+</span>
                  <div
                    className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                      isAgeChecked
                        ? 'bg-gradient-to-tr from-[#7C3AED] to-[#FF5722] text-white'
                        : 'bg-gray-200 text-transparent'
                    }`}
                  >
                    <CheckCircle2 size={12} strokeWidth={3} />
                  </div>
                </button>

                {/* Primary Action Button */}
                <button
                  onClick={handleAction}
                  className="btn-cufy-gradient flex-1 flex items-center justify-center gap-2"
                >
                  <span>Verify my age</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          )}

          {/* SLIDE 2: 3D Heart Chat Bubble (Ref Image 1) */}
          {currentSlide === 2 && (
            <motion.div
              key="slide-chat"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col justify-between"
            >
              {/* Graphic: 3D Soft Heart Chat Bubble on Radiant Pink Backdrop */}
              <div className="relative w-full h-[290px] rounded-[28px] bg-gradient-to-b from-[#FF5E8A] via-[#FF7597] to-[#FFA2B8] flex items-center justify-center my-2 overflow-hidden shadow-inner">
                {/* Concentric Wave Arcs */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
                  <div className="w-[200px] h-[200px] rounded-full border border-white/40" />
                  <div className="absolute w-[280px] h-[280px] rounded-full border border-white/25" />
                  <div className="absolute w-[360px] h-[360px] rounded-full border border-white/15" />
                </div>

                {/* Orbit Glow Ring with Sparkles */}
                <div className="absolute w-[210px] h-[100px] rounded-[100%] border border-white/50 transform -rotate-12 shadow-[0_0_15px_rgba(255,255,255,0.4)] pointer-events-none">
                  <Sparkles size={14} className="absolute -top-2 left-6 text-white animate-spin" />
                  <Heart size={10} className="absolute bottom-2 right-12 text-white fill-white" />
                </div>

                {/* 3D Soft Clay Chat Bubble */}
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="relative z-10 w-36 h-28 rounded-[24px] bg-gradient-to-br from-[#FFA07A] via-[#FF6B6B] to-[#FF4757] shadow-[0_16px_36px_rgba(255,71,87,0.45),inset_0_2px_4px_rgba(255,255,255,0.6)] flex items-center justify-center"
                >
                  {/* Glowing White 3D Heart */}
                  <div className="w-14 h-14 rounded-full bg-white shadow-[0_4px_16px_rgba(255,255,255,0.8)] flex items-center justify-center">
                    <Heart size={26} className="text-[#FF4757] fill-[#FF4757]" />
                  </div>

                  {/* Speech Bubble Tail */}
                  <div className="absolute -bottom-2.5 left-10 w-5 h-5 bg-[#FF4757] transform rotate-45 rounded-[4px] shadow-md" />
                </motion.div>
              </div>

              {/* Title & Copy matching Ref Image 1 */}
              <div className="mt-4 text-center">
                <h2 className="text-[26px] sm:text-[28px] font-extrabold text-[#09090B] tracking-tight">
                  Chat
                </h2>
                <p className="mt-2 text-xs sm:text-[13px] text-gray-500 font-medium leading-relaxed max-w-[280px] mx-auto">
                  Share great moments, connect deeply, and create lasting memories.
                </p>
              </div>

              {/* Bottom Actions Row matching Ref Image 1 */}
              <div className="mt-6 flex flex-col items-center gap-4">
                {/* Stepper Dots (Ref Image 1: dot, active gradient pill, dot) */}
                <div className="flex items-center gap-1.5">
                  <div className="pill-stepper-dot cursor-pointer" onClick={() => setCurrentSlide(0)} />
                  <div className="pill-stepper-dot cursor-pointer" onClick={() => setCurrentSlide(1)} />
                  <div className="pill-stepper-active" />
                </div>

                {/* Primary Action Button */}
                <button
                  onClick={handleAction}
                  className="btn-cufy-gradient w-full"
                >
                  Start Chatting
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Utility Row: Sign in link */}
      <div className="py-3 px-6 bg-gray-50/80 border-t border-gray-100 flex items-center justify-between text-xs">
        <span className="text-gray-500">Already verified?</span>
        <Link
          href="/login"
          className="font-bold text-[#FF5722] hover:text-[#7C3AED] transition-colors flex items-center gap-1"
        >
          <span>Log In</span>
          <ChevronRight size={14} />
        </Link>
      </div>
    </div>
  );
}
