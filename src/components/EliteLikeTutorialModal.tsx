'use client';
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Zap, Trophy, X, ArrowRight } from 'lucide-react';

interface EliteLikeTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function EliteLikeTutorialModal({
  isOpen,
  onClose,
}: EliteLikeTutorialModalProps) {
  if (!isOpen) return null;

  const handleGotIt = () => {
    try {
      localStorage.setItem('cupid_elite_like_intro', 'seen');
    } catch {}
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[1000020] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 24 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-sm bg-[#FCFBF7] rounded-[36px] border border-black/10 shadow-[0_24px_70px_rgba(28,25,23,0.35)] p-6 sm:p-7 text-center font-sans overflow-hidden"
        >
          {/* Ambient Glow */}
          <div className="absolute -top-16 -right-16 w-44 h-44 bg-gradient-to-bl from-[#FF6A39]/20 via-[#D946EF]/20 to-transparent blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-44 h-44 bg-gradient-to-tr from-[#7C3AED]/20 via-[#FF451A]/20 to-transparent blur-2xl pointer-events-none" />

          {/* Close button */}
          <button
            onClick={handleGotIt}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#1C1917]/60 cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>

          {/* Top Emblem */}
          <div className="relative inline-flex items-center justify-center mb-4 mt-1">
            <div className="w-20 h-20 rounded-[28px] bg-gradient-to-tr from-[#FF6A39] via-[#D946EF] to-[#8B5CF6] flex items-center justify-center text-white shadow-[0_12px_32px_rgba(255,106,57,0.38)] animate-pulse">
              <Flame size={40} className="fill-white" />
            </div>
          </div>

          <h3 className="text-2xl font-black text-[#1C1917] tracking-tight leading-tight mb-1.5">
            Introducing Elite Like 🔥
          </h3>
          <p className="text-xs font-semibold text-[#1C1917]/60 leading-relaxed mb-6">
            Stand out with a personalized interest score from 1 to 100!
          </p>

          {/* 3 Value Pillars */}
          <div className="space-y-3.5 text-left mb-6">
            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-black/6 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-[#FFF5F2] text-[#FF6A39] flex items-center justify-center flex-shrink-0 font-black text-xs">
                <Zap size={16} />
              </div>
              <div>
                <h4 className="text-xs font-black text-[#1C1917]">Hold for up to 2.5s</h4>
                <p className="text-[11px] text-[#1C1917]/60 font-medium leading-snug">
                  Press and hold the Elite button to charge your interest meter from 1 to 100.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-black/6 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0 font-black text-xs">
                <Flame size={16} />
              </div>
              <div>
                <h4 className="text-xs font-black text-[#1C1917]">Release to Send Score</h4>
                <p className="text-[11px] text-[#1C1917]/60 font-medium leading-snug">
                  Wherever you lift your finger, that exact interest score is sent directly to them.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-black/6 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0 font-black text-xs">
                <Trophy size={16} />
              </div>
              <div>
                <h4 className="text-xs font-black text-[#1C1917]">Boosts You to the Very Top</h4>
                <p className="text-[11px] text-[#1C1917]/60 font-medium leading-snug">
                  The higher your score, the higher your profile ranks at the very top of their feed!
                </p>
              </div>
            </div>
          </div>

          {/* Action button */}
          <button
            onClick={handleGotIt}
            className="w-full h-13 rounded-2xl text-white font-black text-sm tracking-wide flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(255,90,38,0.38)] active:scale-95 transition-all cursor-pointer"
            style={{
              background: 'linear-gradient(90deg, #FF6A39 0%, #D946EF 100%)',
            }}
          >
            <span>Got It, Let's Try!</span>
            <ArrowRight size={16} />
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
