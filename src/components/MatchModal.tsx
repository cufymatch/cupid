'use client';
import React from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, MessageSquare, X, Sparkles } from 'lucide-react';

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

export default function MatchModal({
  isOpen,
  onClose,
  matchedProfile,
  currentUserProfile,
  matchId,
}: MatchModalProps) {
  const router = useRouter();

  if (!isOpen || !matchedProfile) return null;

  const matchName = matchedProfile.full_name || matchedProfile.name || 'Your Match';
  const matchPhoto = matchedProfile.photos?.[0] || '/photos/front1.jpg';
  const userPhoto = currentUserProfile?.photos?.[0] || '/photos/front2.jpg';

  const handleSendMessage = () => {
    onClose();
    if (matchId) {
      router.push(`/chat/${matchId}`);
    } else {
      router.push('/matches');
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        {/* Background Ambient Glow */}
        <div className="absolute inset-0 bg-radial from-[#581C3F]/25 via-[#FF6A39]/15 to-transparent pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-sm bg-gradient-to-b from-neutral-900 to-black text-white rounded-[36px] p-8 border border-white/10 shadow-[0_30px_90px_rgba(0,0,0,0.6)] flex flex-col items-center text-center overflow-hidden"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white transition-colors"
            aria-label="Close match celebration"
          >
            <X size={18} />
          </button>

          {/* Sparkles Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#FF6A39] text-xs font-bold mb-3 border border-white/5">
            <Sparkles size={14} className="text-[#FF6A39]" />
            <span>Mutual Connection</span>
          </div>

          <h2 className="text-3xl font-black tracking-tight text-white mb-1">
            It&apos;s a Match!
          </h2>

          <p className="text-xs text-gray-400 font-medium max-w-[240px] mb-8 leading-relaxed">
            You and <span className="text-white font-bold">{matchName}</span> liked each other!
          </p>

          {/* Dual Overlapping Photo Avatars */}
          <div className="relative flex items-center justify-center my-2 mb-8">
            {/* User DP */}
            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-[0_12px_36px_rgba(0,0,0,0.6)] z-10 -mr-4 bg-gray-800">
              <img
                src={userPhoto}
                alt="You"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/photos/cupidlogo.jpg';
                }}
              />
            </div>

            {/* Glowing Heart Center Badge */}
            <div className="relative z-30 w-11 h-11 rounded-full bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] text-white flex items-center justify-center shadow-[0_0_24px_rgba(255,106,57,0.8)] border-2 border-white">
              <Heart size={20} fill="currentColor" />
            </div>

            {/* Match Profile DP */}
            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-[0_12px_36px_rgba(0,0,0,0.6)] z-20 -ml-4 bg-gray-800">
              <img
                src={matchPhoto}
                alt={matchName}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/photos/front1.jpg';
                }}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="w-full space-y-3">
            <button
              onClick={handleSendMessage}
              className="btn-cupid-gradient w-full py-3.5 text-sm flex items-center justify-center gap-2"
            >
              <MessageSquare size={18} />
              <span>Send a Message to {matchName}</span>
            </button>

            <button
              onClick={onClose}
              className="w-full py-3 rounded-full bg-transparent hover:bg-white/5 text-gray-400 hover:text-white text-xs font-bold border border-white/10 transition-colors"
            >
              Keep Browsing
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
