'use client';
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowLeft, MapPin, Briefcase, GraduationCap, ShieldCheck, Edit3 } from 'lucide-react';
import VoicePromptPlayer from '@/components/VoicePromptPlayer';
import SmoothImage from '@/components/SmoothImage';
import { MOTION_DURATION, MOTION_EASE } from '@/lib/motion';
import { useRouter } from 'next/navigation';
import { ScreenScroll } from '@/components/AppShell';

interface ProfilePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: any;
}

export default function ProfilePreviewModal({
  isOpen,
  onClose,
  profile,
}: ProfilePreviewModalProps) {
  const router = useRouter();

  const voiceUrl = profile?.prompts?.find((p: any) => p.question === '_metadata_voice_url')?.answer;
  const voiceQ = profile?.prompts?.find((p: any) => p.question === '_metadata_voice_prompt')?.answer || 'Voice prompt';
  const voiceDur = profile?.prompts?.find((p: any) => p.question === '_metadata_voice_duration')?.answer || '0:15';
  const regularPrompts = profile?.prompts?.filter((p: any) => p.answer && !p.question.startsWith('_metadata_')) || [];
  const photos = profile?.photos || [];

  const getPhotoUrl = (p: any) => {
    if (!p) return '';
    if (typeof p === 'string') return p;
    try {
      return URL.createObjectURL(p);
    } catch {
      return '';
    }
  };

  return (
    <AnimatePresence>
      {isOpen && profile && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
          onClick={onClose}
          className="fixed inset-0 z-[1000010] flex items-center justify-center bg-black/75 p-3 sm:p-6 overflow-hidden overscroll-contain"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-[#FCFBF7] rounded-[32px] border border-black/10 shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden"
          >
            {/* Header */}
            <div className="w-full px-5 py-4 border-b border-black/8 bg-white/95 flex items-center justify-between flex-shrink-0">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF6A39] uppercase tracking-wider">
                <ShieldCheck size={14} /> Profile Preview
              </div>
              <h3 className="text-sm font-black text-[#1C1917] mt-0.5">
                How other users see you
              </h3>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#1C1917] transition-all cursor-pointer"
              aria-label="Close"
            >
              <X size={18} className="stroke-[2.5]" />
            </button>
          </div>

          {/* Scrollable Feed Card */}
          <ScreenScroll className="p-4 space-y-4 scroll-smooth">
            {/* 1. Main Cover Photo */}
            <div className="w-full aspect-[4/5] min-h-[340px] max-h-[400px] rounded-[24px] overflow-hidden relative shadow-md bg-neutral-200">
              {photos[0] ? (
                <SmoothImage
                  src={getPhotoUrl(photos[0])}
                  alt={profile.full_name}
                  loading="eager"
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-[#1C1917]/5 flex items-center justify-center text-xs font-bold text-[#1C1917]/40">
                  No Cover Photo
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent 45% via-black/60 75% to-black/95 pointer-events-none" />
              <div className="absolute bottom-4 left-4 right-4 text-white z-10">
                <div className="flex items-center gap-2">
                  <h2 className="font-sans text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-sm">
                    {profile.full_name}{profile.age ? `, ${profile.age}` : ''}
                  </h2>
                  <ShieldCheck size={22} className="text-emerald-400 fill-emerald-950/40 shrink-0 drop-shadow-sm" />
                </div>
                <div className="flex items-center gap-2 text-white/90 text-xs sm:text-sm font-semibold mt-1 flex-wrap">
                  {profile.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} className="text-[#FF6A39]" />
                      {profile.city}
                    </span>
                  )}
                  {profile.city && profile.occupation && <span className="opacity-60">·</span>}
                  {profile.occupation && (
                    <span className="inline-flex items-center gap-1">
                      <Briefcase size={12} className="text-[#FF6A39]" />
                      {profile.occupation}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Voice Prompt Player */}
            {voiceUrl && (
              <div className="w-full">
                <VoicePromptPlayer
                  audioUrl={voiceUrl}
                  promptQuestion={voiceQ}
                  duration={voiceDur}
                  className="bg-white rounded-2xl border border-black/5 shadow-2xs"
                />
              </div>
            )}

            {/* 3. Lifestyle Pills */}
            {(() => {
              const tags = [
                profile.looking_for ? { label: `Looking for ${profile.looking_for}`, isPrimary: true } : null,
                profile.prompts?.find((p: any) => p.question === '_metadata_love_language')?.answer ? { label: `Love: ${profile.prompts?.find((p: any) => p.question === '_metadata_love_language')?.answer}` } : null,
                profile.prompts?.find((p: any) => p.question === '_metadata_ideal_date')?.answer ? { label: profile.prompts?.find((p: any) => p.question === '_metadata_ideal_date')?.answer } : null,
                profile.prompts?.find((p: any) => p.question === '_metadata_communication_style')?.answer ? { label: profile.prompts?.find((p: any) => p.question === '_metadata_communication_style')?.answer } : null,
                profile.height ? { label: `${profile.height} cm` } : null,
                profile.education ? { label: profile.education } : null,
                profile.religion ? { label: profile.religion } : null,
                profile.zodiac ? { label: profile.zodiac } : null,
                profile.diet ? { label: profile.diet } : null,
                profile.drinking ? { label: `Drinks: ${profile.drinking}` } : null,
                profile.smoking ? { label: `Smokes: ${profile.smoking}` } : null,
              ].filter(Boolean) as { label: string; isPrimary?: boolean }[];

              return tags.length > 0 ? (
                <div className="bg-white/90 rounded-2xl p-4 border border-black/5 shadow-2xs flex flex-wrap gap-2">
                  {tags.map((t, i) => (
                    <span
                      key={i}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold inline-flex items-center ${
                        t.isPrimary
                          ? 'bg-[#FFF5F2] border border-[#FF6A39]/20 text-[#FF6A39]'
                          : 'bg-white border border-black/10 text-[#374151] shadow-2xs'
                      }`}
                    >
                      {t.label}
                    </span>
                  ))}
                </div>
              ) : null;
            })()}

            {/* 4. Prompt 1 */}
            {regularPrompts[0] && (
              <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-2xs">
                <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider mb-2">
                  {regularPrompts[0].question}
                </p>
                <p className="text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
                  "{regularPrompts[0].answer}"
                </p>
              </div>
            )}

            {/* 5. Photo 2 */}
            {photos[1] && (
              <div className="w-full aspect-[4/5] min-h-[300px] rounded-2xl overflow-hidden shadow-2xs border border-black/5 bg-[#EFE9E1]">
                <SmoothImage
                  src={getPhotoUrl(photos[1])}
                  alt="Photo 2"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* 6. Bio Card */}
            {profile.bio && (
              <div className="bg-white/90 rounded-2xl p-5 border border-black/5 shadow-2xs">
                <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider mb-2">
                  About Me
                </p>
                <p className="text-sm font-medium text-[#1C1917]/85 leading-relaxed italic">
                  "{profile.bio}"
                </p>
              </div>
            )}

            {/* 7. Prompt 2 */}
            {regularPrompts[1] && (
              <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-2xs">
                <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider mb-2">
                  {regularPrompts[1].question}
                </p>
                <p className="text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
                  "{regularPrompts[1].answer}"
                </p>
              </div>
            )}

            {/* 8. Photo 3 */}
            {photos[2] && (
              <div className="w-full aspect-[4/5] min-h-[300px] rounded-2xl overflow-hidden shadow-2xs border border-black/5 bg-[#EFE9E1]">
                <SmoothImage
                  src={getPhotoUrl(photos[2])}
                  alt="Photo 3"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* 9. Prompt 3 */}
            {regularPrompts[2] && (
              <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-2xs">
                <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider mb-2">
                  {regularPrompts[2].question}
                </p>
                <p className="text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
                  "{regularPrompts[2].answer}"
                </p>
              </div>
            )}

            {/* Remaining Photos */}
            {photos.slice(3).map((ph: any, i: number) => (
              <div key={i} className="w-full aspect-[4/5] min-h-[300px] rounded-2xl overflow-hidden shadow-2xs border border-black/5 bg-[#EFE9E1]">
                <SmoothImage
                  src={getPhotoUrl(ph)}
                  alt={`Photo ${i + 4}`}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            ))}

            {/* Interests */}
            {profile.interests?.length > 0 && (
              <div className="bg-white/90 rounded-2xl p-5 border border-black/5 shadow-2xs">
                <p className="text-[11px] font-bold text-[#1C1917]/50 uppercase tracking-wider mb-2.5">
                  Interests
                </p>
                <div className="flex flex-wrap gap-2">
                  {profile.interests.map((t: string) => (
                    <span
                      key={t}
                      className="bg-white border border-black/10 rounded-full px-3 py-1 text-xs font-bold text-[#1C1917]/75 shadow-2xs"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </ScreenScroll>

          {/* Footer with Edit Profile button */}
          <div className="p-4 bg-white border-t border-black/8 flex items-center gap-3">
            <button
              onClick={() => {
                onClose();
                router.push('/my-profile');
              }}
              className="flex-1 h-12 rounded-2xl text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(255,90,38,0.35)] cursor-pointer active:scale-95 transition-all"
              style={{
                background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)',
              }}
            >
              <Edit3 size={16} />
              <span>Edit My Profile</span>
            </button>
            <button
              onClick={onClose}
              className="cupid-press h-12 px-5 rounded-2xl bg-black/5 hover:bg-black/10 text-xs font-bold text-[#1C1917] cursor-pointer"
            >
              Done
            </button>
          </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
