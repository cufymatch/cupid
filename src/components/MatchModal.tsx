'use client';
import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowRight, MessageSquare } from 'lucide-react';
import SmoothImage, { preloadDecodedImage } from '@/components/SmoothImage';
import { MOTION_DURATION, MOTION_EASE, MOTION_SPRING } from '@/lib/motion';

interface MatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  matchedProfile: {
    id: string;
    full_name?: string;
    name?: string;
    photos?: string[];
  } | null;
  currentUserProfile?: {
    full_name?: string;
    name?: string;
    photos?: string[];
  } | null;
  matchId?: string | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Luxury Match Celebration Sound (Celestial Glass Harp & Crystal Chime)
// ─────────────────────────────────────────────────────────────────────────────
function playMatchCelebrationSound() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.35, ctx.currentTime);

    // Warm studio filter to give velvety, rounded acoustics
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3600, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    // Gentle dynamics compressor to prevent clipping and provide rich studio glue
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, ctx.currentTime);
    compressor.knee.setValueAtTime(12, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.25, ctx.currentTime);

    master.connect(filter);
    filter.connect(compressor);
    compressor.connect(ctx.destination);

    // Helper: Play a crystalline bell note with acoustic harmonic overtones
    const playBell = (freq: number, startDelay: number, baseGain: number, decaySec: number) => {
      const startTime = ctx.currentTime + startDelay;

      // 1. Fundamental tone (warm sine body)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, startTime);

      gain1.gain.setValueAtTime(0.0001, startTime);
      gain1.gain.exponentialRampToValueAtTime(baseGain, startTime + 0.018);
      gain1.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySec);

      osc1.connect(gain1);
      gain1.connect(master);
      osc1.start(startTime);
      osc1.stop(startTime + decaySec);

      // 2. Crystal overtone (acoustic bell harmonic ratio 2.756)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.756, startTime);

      const overtoneGain = baseGain * 0.28;
      const overtoneDecay = Math.min(decaySec * 0.45, 0.6);

      gain2.gain.setValueAtTime(0.0001, startTime);
      gain2.gain.exponentialRampToValueAtTime(overtoneGain, startTime + 0.008);
      gain2.gain.exponentialRampToValueAtTime(0.0001, startTime + overtoneDecay);

      osc2.connect(gain2);
      gain2.connect(master);
      osc2.start(startTime);
      osc2.stop(startTime + overtoneDecay);

      // 3. Shimmer overtone (high sparkle at ratio 5.404)
      const osc3 = ctx.createOscillator();
      const gain3 = ctx.createGain();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 5.404, startTime);

      const shimmerGain = baseGain * 0.09;
      const shimmerDecay = Math.min(decaySec * 0.28, 0.35);

      gain3.gain.setValueAtTime(0.0001, startTime);
      gain3.gain.exponentialRampToValueAtTime(shimmerGain, startTime + 0.006);
      gain3.gain.exponentialRampToValueAtTime(0.0001, startTime + shimmerDecay);

      osc3.connect(gain3);
      gain3.connect(master);
      osc3.start(startTime);
      osc3.stop(startTime + shimmerDecay);
    };

    // Staggered celestial chime arpeggio: A4 -> E5 -> C#6 -> E6 -> A6
    playBell(440.00,  0.00, 0.32, 1.4); // A4 (warm foundational bell)
    playBell(659.25,  0.08, 0.34, 1.3); // E5
    playBell(1108.73, 0.16, 0.36, 1.5); // C#6
    playBell(1318.51, 0.24, 0.38, 1.6); // E6
    playBell(1760.00, 0.32, 0.40, 1.8); // A6 (sparkling pinnacle)

    // Blooming sustained harmony chord (lush resonant release)
    playBell(880.00,  0.42, 0.26, 2.0); // A5
    playBell(1108.73, 0.44, 0.28, 2.1); // C#6
    playBell(1661.22, 0.46, 0.22, 2.2); // G#6 (dreamy major 7th shimmer)
  } catch (e) {
    // Autoplay restrictions fallback
  }
}

export default function MatchModal({
  isOpen,
  onClose,
  matchedProfile,
  currentUserProfile,
  matchId,
}: MatchModalProps) {
  const router = useRouter();

  const matchName = matchedProfile?.full_name || matchedProfile?.name || 'Someone';
  const firstName = matchName.trim().split(' ')[0] || 'your match';
  const matchPhoto = matchedProfile?.photos?.[0] || '/photos/front1.jpg';
  const userPhoto = currentUserProfile?.photos?.[0] || '/photos/front2.jpg';

  // Sound, Haptics & Pre-decode match photos when modal opens
  useEffect(() => {
    if (!isOpen || !matchedProfile) return;

    preloadDecodedImage(userPhoto);
    preloadDecodedImage(matchPhoto);
    preloadDecodedImage('/cupid-elite-logo.png');

    // 1. Play celebratory sound
    playMatchCelebrationSound();

    // 2. Trigger haptic vibration on mobile
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([60, 40, 80]);
      } catch (e) {}
    }

    // 3. Trigger local browser notification if permission is granted
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('You Matched!', {
          body: `You and ${firstName} have 36 hours to make the first move.`,
          icon: '/photos/logo.png',
          badge: '/photos/logo.png',
          tag: `match_${matchId || matchedProfile.id}`,
        });
      } catch (e) {
        console.warn('Local notification error:', e);
      }
    }
  }, [isOpen, matchedProfile, firstName, matchId]);

  return (
    <AnimatePresence>
      {isOpen && matchedProfile && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#1C1917]/75 overflow-hidden overscroll-contain"
        >
          {/* Soft Ambient Warm Glow */}
          <div className="absolute inset-0 bg-radial from-[#FF6A39]/20 via-transparent to-transparent pointer-events-none" />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
            style={{ backfaceVisibility: 'hidden' }}
            className="relative w-full max-w-[360px] sm:max-w-[400px] bg-[#FCFBF7] rounded-[38px] sm:rounded-[44px] px-6 py-8 sm:px-8 sm:py-9 border border-black/10 shadow-[0_32px_90px_rgba(28,25,23,0.38)] flex flex-col items-center text-center overflow-hidden"
          >
          {/* Subtle Warm Background Gradient Accent inside card */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[280px] h-[220px] bg-gradient-to-b from-[#FF6A39]/10 via-[#FFB88C]/6 to-transparent blur-2xl pointer-events-none" />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 sm:top-5 sm:right-5 w-9 h-9 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#1C1917] transition-all cursor-pointer z-40"
            aria-label="Close match celebration"
          >
            <X size={18} className="stroke-[2.5]" />
          </button>

          {/* ───────────────────────────────────────────────────────────────────────── */}
          {/* ───────────────────────────────────────────────────────────────────────── */}
          {/* Dual Balanced Fan-Out Photo Cards (Both Users Fully Visible) */}
          {/* ───────────────────────────────────────────────────────────────────────── */}
          <div className="relative flex items-center justify-center mt-2 mb-6 sm:mb-7 w-full h-[215px] sm:h-[240px]">
            {/* Left Card: Current User (Tilted Left, Offset to Left) */}
            <motion.div
              initial={{ opacity: 0, x: -70, rotate: -12, scale: 0.92 }}
              animate={{ opacity: 1, x: -50, rotate: -6, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="absolute w-[130px] sm:w-[145px] h-[190px] sm:h-[212px] rounded-[24px] sm:rounded-[28px] border-[2.5px] border-[#1C1917] overflow-hidden bg-stone-200 shadow-[0_12px_32px_rgba(28,25,23,0.18)] z-10"
            >
              <SmoothImage
                src={userPhoto}
                alt="You"
                className="w-full h-full object-cover object-center"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80';
                }}
              />
            </motion.div>

            {/* Right Card: Matched User (Tilted Right, Offset to Right) */}
            <motion.div
              initial={{ opacity: 0, x: 70, rotate: 12, scale: 0.92 }}
              animate={{ opacity: 1, x: 50, rotate: 6, scale: 1 }}
              transition={{ duration: 0.48, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="absolute w-[130px] sm:w-[145px] h-[190px] sm:h-[212px] rounded-[24px] sm:rounded-[28px] border-[2.5px] border-[#1C1917] overflow-hidden bg-stone-200 shadow-[0_16px_36px_rgba(28,25,23,0.22)] z-20"
            >
              <SmoothImage
                src={matchPhoto}
                alt={matchName}
                className="w-full h-full object-cover object-center"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&q=80';
                }}
              />
            </motion.div>

            {/* Center Overlap Circular Badge (Uniting the Two Photos) */}
            <motion.div
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ duration: 0.42, delay: 0.18, type: 'spring', stiffness: 350, damping: 18 }}
              className="absolute z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#1C1917] border-2 border-white shadow-[0_6px_20px_rgba(0,0,0,0.35)] flex items-center justify-center p-1.5"
            >
              <SmoothImage
                src="/cupid-elite-logo.png"
                alt="Cupid"
                className="w-6 h-6 object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/logo.png';
                }}
              />
            </motion.div>
          </div>

          {/* ───────────────────────────────────────────────────────────────────────── */}
          {/* Heading & Subtitle */}
          {/* ───────────────────────────────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.14 }}
            className="flex flex-col items-center"
          >
            <h2 className="font-dating-question text-3xl sm:text-[38px] font-extrabold tracking-tight text-[#1C1917] leading-tight font-sans">
              You Matched!
            </h2>

            <p className="font-dating-subtitle text-xs sm:text-sm text-[#1C1917]/70 font-medium max-w-[270px] sm:max-w-[290px] mt-2 leading-relaxed font-sans">
              You and {firstName} have 36 hours to make the first move.
            </p>
          </motion.div>

          {/* ───────────────────────────────────────────────────────────────────────── */}
          {/* Actions: Primary Send Message Pill & Secondary Keep Swiping */}
          {/* ───────────────────────────────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.22 }}
            className="w-full mt-6 sm:mt-7 flex flex-col gap-2.5"
          >
            <button
              onClick={() => {
                onClose();
                if (matchId) router.push(`/chat/${matchId}`);
                else router.push('/matches');
              }}
              className="cupid-press w-full h-[54px] sm:h-[58px] rounded-full text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-[0_12px_28px_rgba(255,90,38,0.36)] hover:brightness-105 cursor-pointer font-sans"
              style={{
                background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)'
              }}
            >
              <span>Send a Message</span>
              <ArrowRight size={18} className="stroke-[2.8]" />
            </button>

            <button
              onClick={onClose}
              className="cupid-press w-full py-2.5 text-xs font-bold text-[#1C1917]/50 hover:text-[#1C1917] tracking-wider uppercase cursor-pointer"
            >
              Keep Swiping
            </button>
          </motion.div>
        </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
