'use client';
import { useEffect, useState, useRef, useCallback, memo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { supabase, hasStoredSession, clearClientSessionCache, invalidateUserDataCaches, isProfileComplete, isPlanExpired, readPersistedCache, writePersistedCache, removePersistedCache } from '@/lib/supabase';
import { fetchWithSwr, getSwrEntry, setSwrEntry, invalidateSwrPrefix, hasColdBooted, markColdBooted } from '@/lib/swrCache';
import toast from 'react-hot-toast';
import { showCupidAlert } from '@/lib/alerts';
import { Heart, X, User, MapPin, Briefcase, ChevronLeft, ChevronRight, SlidersHorizontal, RefreshCw, GraduationCap, ShieldCheck, Flame, Sparkles, Star, Zap } from 'lucide-react';
import CupidSplash from '@/components/CupidSplash';
import { BrowseSkeleton } from '@/components/AppSkeletons';
import type { PreferencesFilters } from '@/components/PreferencesModal';
import VoicePromptPlayer from '@/components/VoicePromptPlayer';
import QuestionPhotoBackground from '@/components/QuestionPhotoBackground';
import SmoothImage, { isImageDecoded, preloadDecodedImage } from '@/components/SmoothImage';

const MatchModal = dynamic(() => import('@/components/MatchModal'), { ssr: false });
const PreferencesModal = dynamic(() => import('@/components/PreferencesModal'), { ssr: false });
const EliteLikeTutorialModal = dynamic(() => import('@/components/EliteLikeTutorialModal'), { ssr: false });

function CupidHeartIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cupidHeartGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF7A45" />
          <stop offset="0.5" stopColor="#FF4921" />
          <stop offset="1" stopColor="#D92454" />
        </linearGradient>
        <filter id="cupidHeartGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#FF4921" floodOpacity="0.45" />
        </filter>
      </defs>
      <path
        d="M16 27.5C15.4 27.5 14.8 27.2 14.4 26.8C10.5 23.1 3 16.7 3 10.6C3 6.4 6.4 3 10.6 3C12.8 3 14.8 3.9 16 5.5C17.2 3.9 19.2 3 21.4 3C25.6 3 29 6.4 29 10.6C29 16.7 21.5 23.1 17.6 26.8C17.2 27.2 16.6 27.5 16 27.5Z"
        fill="url(#cupidHeartGrad)"
        filter="url(#cupidHeartGlow)"
      />
    </svg>
  );
}

function CupidCrossIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M6 6L18 18M6 18L18 6"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CupidEliteFlameIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="eliteFlameGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FBBF24" />
          <stop offset="0.45" stopColor="#FF6A39" />
          <stop offset="1" stopColor="#C026D3" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C9.5 5.5 8 8.5 8 12C8 14.5 9.5 16.8 11.5 17.6C11.1 16.2 11.4 14.6 12.3 13.5C13.5 12.1 14 10.3 13.5 8.5C16.5 10.5 18 13.5 18 16C18 19.3 15.3 22 12 22C8.7 22 6 19.3 6 16C6 11 9 7 12 2Z"
        fill="url(#eliteFlameGrad)"
      />
    </svg>
  );
}

type Filters = PreferencesFilters;
type DiscoverActionKind = 'pass' | 'like' | 'elite' | 'star';
const DF: Filters = { gender: '', city: '', looking_for: '', minAge: '', maxAge: '', distance: '25' };
const MOBILE_HERO_HEIGHT = 'clamp(280px, 58svh, 480px)';

const BG = `
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
  @keyframes discoverCardExit {
    0%   { opacity: 1; transform: scale(1) translateZ(0); }
    100% { opacity: 0; transform: scale(0.98) translateZ(0); }
  }
  @keyframes discoverCardEnter {
    0%   { opacity: 0; transform: translate3d(0, 12px, 0); }
    100% { opacity: 1; transform: translate3d(0, 0, 0); }
  }
  @keyframes discoverHeroSettle {
    0%   { transform: scale(1.03) translateZ(0); }
    100% { transform: scale(1) translateZ(0); }
  }
  @keyframes discoverActionIconFade {
    0%   { opacity: 0; transform: scale(0.88) translateZ(0); }
    45%  { opacity: 0.96; transform: scale(1.02) translateZ(0); }
    100% { opacity: 0; transform: scale(0.96) translateZ(0); }
  }
  @keyframes btnLikePop {
    0%   { transform: scale(1); }
    40%  { transform: scale(1.12); }
    100% { transform: scale(1); }
  }
  @keyframes btnPassPop {
    0%   { transform: scale(1); }
    40%  { transform: scale(1.12); }
    100% { transform: scale(1); }
  }
  .mesh-bg {
    background: transparent;
  }
  .cupid-discover-desktop { display: none; }
  .cupid-discover-mobile { display: flex; }
  @media (min-width: 900px) {
    .cupid-discover-desktop { display: flex !important; }
    .cupid-discover-mobile { display: none !important; }
  }
  .cupid-discover-exit {
    animation: discoverCardExit 180ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) forwards;
    will-change: transform, opacity;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }
  .cupid-discover-enter {
    animation: discoverCardEnter 280ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
    will-change: transform, opacity;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }
  .cupid-discover-hero-enter {
    animation: discoverHeroSettle 280ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
    will-change: transform;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }
  .cupid-discover-action-icon {
    animation: discoverActionIconFade 150ms var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both;
    will-change: transform, opacity;
  }
  .fade-in { animation: fadeIn var(--motion-base, 220ms) var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }

  @media (hover: hover) and (pointer: fine) {
    .btn-like:hover { transform: scale(1.08) !important; }
    .btn-pass:hover { transform: scale(1.08) !important; border-color: #EF4444 !important; color: #EF4444 !important; }
    .btn-star:hover { transform: scale(1.08) !important; border-color: #FF6A39 !important; color: #FF6A39 !important; }
    .chip-filter:hover { border-color: #FF6A39 !important; color: #FF6A39 !important; }
  }
  .btn-like-pop  { animation: btnLikePop var(--motion-base, 220ms) var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }
  .btn-pass-pop  { animation: btnPassPop var(--motion-base, 220ms) var(--ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }
  .chip-filter { transition: border-color var(--motion-fast, 120ms) var(--ease-out), color var(--motion-fast, 120ms) var(--ease-out), transform var(--motion-fast, 120ms) var(--ease-out); cursor: pointer; }
  .cupid-mobile-dock {
    display: flex !important;
    bottom: calc(96px + env(safe-area-inset-bottom, 0px)) !important;
    transform: translate3d(-50%, 0, 0) !important;
  }
  @media (max-width: 480px) {
    .cupid-mobile-dock {
      bottom: calc(92px + env(safe-area-inset-bottom, 0px)) !important;
      gap: 10px !important;
      padding: 7px 14px !important;
    }
  }
  @media (min-width: 900px) {
    .cupid-mobile-dock { display: none !important; }
  }
  @media (prefers-reduced-motion: reduce) {
    .cupid-discover-exit {
      animation: cupidReducedExitFade var(--motion-fast, 120ms) ease-out forwards !important;
    }
    .cupid-discover-enter,
    .cupid-discover-hero-enter,
    .cupid-discover-action-icon {
      animation: cupidReducedFade var(--motion-fast, 120ms) ease-out both !important;
    }
  }
`;

function DiscoverActionFeedbackIcon({ action }: { action: DiscoverActionKind }) {
  return (
    <div
      className="cupid-discover-action-icon"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 25,
      }}
    >
      <div
        style={{
          width: 72,
          height: 72,
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.92)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.16)',
        }}
      >
        {action === 'pass' ? (
          <X size={34} color="#111827" strokeWidth={2.8} />
        ) : action === 'like' ? (
          <Heart size={34} color="#FF3B30" fill="#FF3B30" strokeWidth={0} />
        ) : action === 'elite' ? (
          <Zap size={32} color="#FF6A39" fill="#FF6A39" />
        ) : (
          <Star size={32} color="#F59E0B" fill="#F59E0B" strokeWidth={0} />
        )}
      </div>
    </div>
  );
}

type DiscoverProfileCardProps = {
  p: any;
  imgIdx: number;
  setImgIdx: React.Dispatch<React.SetStateAction<number>>;
  role: 'active' | 'outgoing' | 'preload';
  isEntering?: boolean;
  isWaiting?: boolean;
  actionBadge?: DiscoverActionKind | null;
  isTransitionLocked: boolean;
  acting: boolean;
  btnPop: 'like' | 'pass' | null;
  fallbacks: string[];
  getPhoto: (p: any, i: number) => string;
  shouldShow: (p: any, key: string) => boolean;
  onStartEliteHold: (e: React.PointerEvent | React.MouseEvent | React.TouchEvent) => void;
  onEndEliteHold: () => void;
  onPass: () => void;
  onLike: () => void;
  onViewProfile: (id: string) => void;
};

const DiscoverProfileCard = memo(function DiscoverProfileCard({
  p,
  imgIdx,
  setImgIdx,
  role,
  isEntering = false,
  isWaiting = false,
  actionBadge = null,
  isTransitionLocked,
  acting,
  btnPop,
  fallbacks,
  getPhoto,
  shouldShow,
  onStartEliteHold,
  onEndEliteHold,
  onPass,
  onLike,
  onViewProfile,
}: DiscoverProfileCardProps) {
  const isOutgoing = role === 'outgoing';
  const isPreload = role === 'preload';

  const cardMotionClass = isOutgoing
    ? 'cupid-discover-exit'
    : isEntering
      ? 'cupid-discover-enter'
      : '';

  const wrapperStyle: React.CSSProperties = isPreload
    ? {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 0,
      opacity: 0.001,
      pointerEvents: 'none',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      maxHeight: 620,
      overflow: 'hidden',
    }
    : isOutgoing
      ? {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 4,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }
      : {
        position: 'relative',
        zIndex: 2,
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        opacity: isWaiting ? 0.78 : 1,
        transform: isWaiting ? 'scale(0.985) translateZ(0)' : undefined,
        transition: isWaiting ? 'opacity 180ms var(--ease-out), transform 180ms var(--ease-out)' : undefined,
      };

  if (isPreload) {
    return (
      <div aria-hidden="true" style={wrapperStyle}>
        <div
          className="cupid-discover-desktop"
          style={{ width: '100%', maxWidth: 900, height: 620, borderRadius: 32, overflow: 'hidden', background: 'white', position: 'relative' }}
        >
          <div style={{ position: 'relative', width: '52%', flexShrink: 0, height: '100%', background: '#EFE9E1', overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%' }}>
              <SmoothImage src={getPhoto(p, 0)} alt="" loading="eager" fetchPriority="low" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
          </div>
        </div>
        <div
          className="cupid-discover-mobile"
          style={{ width: '100%', maxWidth: 480, position: 'relative', flexDirection: 'column', gap: 16 }}
        >
          <div style={{ position: 'relative', width: 'calc(100% - 24px)', margin: '0 auto', height: MOBILE_HERO_HEIGHT, borderRadius: '24px', overflow: 'hidden', background: '#EFE9E1' }}>
            <div style={{ width: '100%', height: '100%' }}>
              <SmoothImage src={getPhoto(p, 0)} alt="" loading="eager" fetchPriority="low" style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none', userSelect: 'none', display: 'block' }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={wrapperStyle} aria-hidden={isOutgoing || undefined}>
      {/* ── DESKTOP card (>=900px) ── */}
      <div
        className={`cupid-discover-desktop ${cardMotionClass}`}
        style={{
          width: '100%',
          maxWidth: 900,
          height: 620,
          gap: 0,
          borderRadius: 32,
          overflow: 'hidden',
          boxShadow: '0 32px 80px rgba(28,25,23,0.18)',
          background: 'white',
          position: 'relative',
        }}
      >
        {(isOutgoing || isWaiting) && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(20, 14, 12, 0.16)',
              pointerEvents: 'none',
              zIndex: 20,
            }}
          />
        )}
        {actionBadge && <DiscoverActionFeedbackIcon action={actionBadge} />}

        {/* Left: big photo */}
        <div style={{ position: 'relative', width: '52%', flexShrink: 0, height: '100%', background: '#EFE9E1', overflow: 'hidden' }}>
          <div
            className={!isOutgoing && isEntering ? 'cupid-discover-hero-enter' : ''}
            style={{ width: '100%', height: '100%' }}
          >
            <SmoothImage
              src={getPhoto(p, imgIdx)}
              alt=""
              loading="eager"
              fetchPriority="high"
              onError={(e) => {
                const imgEl = e.currentTarget;
                if (!imgEl.dataset.fallbackApplied) {
                  imgEl.dataset.fallbackApplied = '1';
                  imgEl.src = fallbacks[0];
                }
              }}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right,transparent 70%,rgba(0,0,0,0.15))' }} />
          {p.photos?.length > 1 && (
            <div style={{ position: 'absolute', bottom: 20, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 6 }}>
              {p.photos.map((_: any, i: number) => (
                <button key={i} onClick={() => !isOutgoing && setImgIdx(i)} style={{ width: i === imgIdx ? 22 : 7, height: 7, borderRadius: 4, background: 'white', opacity: i === imgIdx ? 1 : 0.45, border: 'none', cursor: 'pointer', transition: 'opacity var(--motion-base) var(--ease-out), transform var(--motion-base) var(--ease-out)' }} />
              ))}
            </div>
          )}
          {!isOutgoing && imgIdx > 0 && <button className="cupid-press" onClick={() => setImgIdx(i => i - 1)} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translate3d(0,-50%,0)', background: 'rgba(28,25,23,0.52)', border: 'none', borderRadius: '50%', width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white', transition: 'transform var(--motion-fast) var(--ease-out), background-color var(--motion-fast) var(--ease-out)' }}><ChevronLeft size={20} /></button>}
          {!isOutgoing && p.photos?.length > 1 && imgIdx < p.photos.length - 1 && <button className="cupid-press" onClick={() => setImgIdx(i => i + 1)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translate3d(0,-50%,0)', background: 'rgba(28,25,23,0.52)', border: 'none', borderRadius: '50%', width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white', transition: 'transform var(--motion-fast) var(--ease-out), background-color var(--motion-fast) var(--ease-out)' }}><ChevronRight size={20} /></button>}
        </div>

        {/* Right: info */}
        <div style={{ flex: 1, padding: '40px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', overflowY: 'auto', maxHeight: 620, WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
          <div>
            <h2 style={{ fontFamily: 'Georgia,serif', fontSize: 36, fontWeight: 700, color: '#111827', margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 10 }}>
              {p.full_name}{shouldShow(p, 'age') ? `, ${p.age}` : ''}
              {p.prompts?.find((x: any) => x.question === '_metadata_verified')?.answer === 'true' && (
                <ShieldCheck size={26} color="#10B981" fill="#D1FAE5" style={{ flexShrink: 0 }} />
              )}
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              {p.city && shouldShow(p, 'city') && <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, color: '#6B7280' }}><MapPin size={14} color="#FF6A39" />{p.city}</span>}
              {p.occupation && shouldShow(p, 'occupation') && <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, color: '#6B7280' }}><Briefcase size={14} color="#FF6A39" />{p.occupation}</span>}
              {p.education && shouldShow(p, 'education') && <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, color: '#6B7280' }}><GraduationCap size={14} color="#FF6A39" />{p.education}</span>}
            </div>

            {(() => {
              const tags = [
                { key: 'love_language', value: p.prompts?.find((x: any) => x.question === '_metadata_love_language')?.answer },
                { key: 'ideal_date', value: p.prompts?.find((x: any) => x.question === '_metadata_ideal_date')?.answer },
                { key: 'communication_style', value: p.prompts?.find((x: any) => x.question === '_metadata_communication_style')?.answer },
                { key: 'height', value: p.height },
                { key: 'religion', value: p.religion },
                { key: 'diet', value: p.diet },
                { key: 'zodiac', value: p.zodiac },
                { key: 'drinking', value: p.drinking ? `Drinks: ${p.drinking}` : null },
                { key: 'smoking', value: p.smoking ? `Smokes: ${p.smoking}` : null },
              ].filter(t => t.value && shouldShow(p, t.key));

              return tags.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                  {tags.map(t => (
                    <span key={t.key} style={{ background: '#FFF5F2', border: '1px solid rgba(255,106,57,0.12)', color: '#FF6A39', borderRadius: 999, padding: '4px 12px', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>
                      {t.value}
                    </span>
                  ))}
                </div>
              ) : null;
            })()}

            {(() => {
              const vUrl = p.prompts?.find((x: any) => x.question === '_metadata_voice_url')?.answer;
              const vPrompt = p.prompts?.find((x: any) => x.question === '_metadata_voice_prompt')?.answer || 'Voice Prompt';
              const vDur = p.prompts?.find((x: any) => x.question === '_metadata_voice_duration')?.answer || '0:15';
              return vUrl ? (
                <div style={{ marginBottom: 16 }}>
                  <VoicePromptPlayer audioUrl={vUrl} promptQuestion={vPrompt} duration={vDur} />
                </div>
              ) : null;
            })()}

            {p.looking_for && <div style={{ display: 'inline-block', background: 'rgba(255,106,57,0.1)', color: '#FF6A39', borderRadius: 999, padding: '4px 14px', fontSize: 12, fontWeight: 700, marginBottom: 20 }}>Looking for {p.looking_for}</div>}
            {p.bio && shouldShow(p, 'bio') && <p style={{ fontSize: 14, color: '#6B7280', lineHeight: 1.7, marginBottom: 20 }}>{p.bio}</p>}
            {p.prompts?.filter((x: any) => x.answer && !x.question.startsWith('_metadata_')).slice(0, 2).map((pr: any, i: number) => (
              <div key={i} style={{ background: '#FDF8F5', borderRadius: 16, padding: '14px 18px', marginBottom: 12, borderLeft: '3px solid #FF6A39' }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: '#FF6A39', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>{pr.question}</p>
                <p style={{ fontSize: 14, color: '#374151', fontStyle: 'italic', lineHeight: 1.5 }}>"{pr.answer}"</p>
              </div>
            ))}
            {p.interests?.length > 0 && shouldShow(p, 'interests') && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {p.interests.slice(0, 6).map((t: string) => (
                  <span key={t} style={{ background: '#F3F4F6', borderRadius: 999, padding: '5px 12px', fontSize: 12, fontWeight: 600, color: '#374151' }}>{t}</span>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 14, marginTop: 24, alignItems: 'center', justifyContent: 'center', pointerEvents: (isOutgoing || isTransitionLocked) ? 'none' : 'auto' }}>
            <button
              onPointerDown={onStartEliteHold}
              onPointerUp={onEndEliteHold}
              onPointerLeave={onEndEliteHold}
              onContextMenu={e => e.preventDefault()}
              style={{
                width: 50,
                height: 50,
                borderRadius: 18,
                background: '#1F1D1B',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                touchAction: 'none',
                boxShadow: '0 6px 18px rgba(0,0,0,0.22)',
                transition: 'transform var(--motion-fast) var(--ease-out)',
              }}
              className="cupid-press"
              title="Hold for Elite Like"
            >
              <Zap size={22} color="#FF6A39" fill="#FF6A39" />
            </button>

            <button
              className={`cupid-press btn-pass${btnPop === 'pass' ? ' btn-pass-pop' : ''}`}
              onClick={onPass}
              style={{
                width: 60,
                height: 60,
                borderRadius: 22,
                background: '#1F1D1B',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'white',
                boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
                transition: 'transform var(--motion-fast) var(--ease-out)',
              }}
              title="Pass"
            >
              <X size={26} color="#FFFFFF" strokeWidth={3} />
            </button>

            <button
              className={`cupid-press btn-like${btnPop === 'like' ? ' btn-like-pop' : ''}`}
              onClick={onLike}
              disabled={acting}
              style={{
                width: 60,
                height: 60,
                borderRadius: 22,
                background: '#1F1D1B',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
                transition: 'transform var(--motion-fast) var(--ease-out)',
              }}
              title="Cupid Like"
            >
              <Heart size={26} color="#FF3B30" fill="#FF3B30" strokeWidth={0} />
            </button>

            <button
              className="cupid-press btn-star"
              onClick={() => onViewProfile(p.id)}
              style={{
                width: 50,
                height: 50,
                borderRadius: 18,
                background: '#8ECAE6',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 6px 18px rgba(142,202,230,0.35)',
                transition: 'transform var(--motion-fast) var(--ease-out)',
              }}
              title="View Profile"
            >
              <Star size={22} color="#000000" fill="#000000" strokeWidth={0} />
            </button>
          </div>
        </div>
      </div>

      {/* ── MOBILE layout (<900px) Hinge Style Feed ── */}
      <div
        className={`cupid-discover-mobile ${cardMotionClass}`}
        style={{
          width: '100%',
          maxWidth: 480,
          position: 'relative',
          flexDirection: 'column',
          gap: 16,
          ...(isOutgoing ? { maxHeight: '85vh', overflow: 'hidden' } : {}),
        }}
      >
        <div style={{ position: 'relative', width: 'calc(100% - 24px)', margin: '0 auto', height: MOBILE_HERO_HEIGHT, borderRadius: '24px', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', background: '#EFE9E1' }}>
          <div
            className={!isOutgoing && isEntering ? 'cupid-discover-hero-enter' : ''}
            style={{ width: '100%', height: '100%' }}
          >
            <SmoothImage
              src={getPhoto(p, 0)}
              alt=""
              loading="eager"
              fetchPriority="high"
              onError={(e) => {
                const imgEl = e.currentTarget;
                if (!imgEl.dataset.fallbackApplied) {
                  imgEl.dataset.fallbackApplied = '1';
                  imgEl.src = fallbacks[0];
                }
              }}
              style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none', userSelect: 'none', display: 'block' }}
            />
          </div>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom,rgba(0,0,0,0.02) 0%,transparent 40%,rgba(0,0,0,0.7) 75%,rgba(0,0,0,0.95) 100%)' }} />
          {(isOutgoing || isWaiting) && (
            <div style={{ position: 'absolute', inset: 0, background: 'rgba(20, 14, 12, 0.2)', pointerEvents: 'none', zIndex: 15 }} />
          )}
          {actionBadge && <DiscoverActionFeedbackIcon action={actionBadge} />}
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '32px 24px 32px' }}>
            <h3 style={{ fontSize: 36, fontWeight: 800, color: 'white', fontFamily: 'Georgia,serif', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6, textShadow: '0 2px 10px rgba(0,0,0,0.3)' }}>
              {p.full_name}{shouldShow(p, 'age') ? `, ${p.age}` : ''}
              {p.prompts?.find((x: any) => x.question === '_metadata_verified')?.answer === 'true' && (
                <ShieldCheck size={26} color="#10B981" fill="#D1FAE5" style={{ flexShrink: 0 }} />
              )}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {p.city && shouldShow(p, 'city') && <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 15, color: 'rgba(255,255,255,0.9)', fontWeight: 500 }}><MapPin size={15} />{p.city}</span>}
              {p.occupation && shouldShow(p, 'occupation') && <><span style={{ color: 'rgba(255,255,255,0.5)' }}>·</span><span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 15, color: 'rgba(255,255,255,0.9)', fontWeight: 500 }}><Briefcase size={15} />{p.occupation}</span></>}
            </div>
          </div>
        </div>

        {!isOutgoing && (
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {(() => {
              const vUrl = p.prompts?.find((x: any) => x.question === '_metadata_voice_url')?.answer;
              const vPrompt = p.prompts?.find((x: any) => x.question === '_metadata_voice_prompt')?.answer || 'Voice Prompt';
              const vDur = p.prompts?.find((x: any) => x.question === '_metadata_voice_duration')?.answer || '0:15';
              return vUrl ? (
                <VoicePromptPlayer audioUrl={vUrl} promptQuestion={vPrompt} duration={vDur} />
              ) : null;
            })()}

            {(() => {
              const tags = [
                { key: 'love_language', value: p.prompts?.find((x: any) => x.question === '_metadata_love_language')?.answer },
                { key: 'ideal_date', value: p.prompts?.find((x: any) => x.question === '_metadata_ideal_date')?.answer },
                { key: 'communication_style', value: p.prompts?.find((x: any) => x.question === '_metadata_communication_style')?.answer },
                { key: 'height', value: p.height },
                { key: 'religion', value: p.religion },
                { key: 'diet', value: p.diet },
                { key: 'zodiac', value: p.zodiac },
                { key: 'drinking', value: p.drinking ? `Drinks: ${p.drinking}` : null },
                { key: 'smoking', value: p.smoking ? `Smokes: ${p.smoking}` : null },
              ].filter(t => t.value && shouldShow(p, t.key));

              return tags.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, background: 'rgba(255,255,255,0.5)', padding: '16px', borderRadius: 24, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                  {tags.map(t => (
                    <span key={t.key} style={{ background: 'white', border: '1px solid rgba(0,0,0,0.05)', borderRadius: 20, padding: '6px 12px', fontSize: 13, fontWeight: 700, color: '#374151', display: 'inline-flex', alignItems: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                      {t.value}
                    </span>
                  ))}
                </div>
              ) : null;
            })()}

            {(() => {
              const regPrompts = p.prompts?.filter((x: any) => x.answer && !x.question.startsWith('_metadata_'));
              const pr = regPrompts?.[0];
              return pr ? (
                <div style={{ background: 'white', borderRadius: 24, padding: '24px', boxShadow: '0 8px 30px rgba(0,0,0,0.04)', border: '1px solid rgba(0,0,0,0.02)' }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>{pr.question}</p>
                  <p style={{ fontSize: 22, color: '#111827', fontFamily: 'Georgia,serif', lineHeight: 1.4, margin: 0 }}>"{pr.answer}"</p>
                </div>
              ) : null;
            })()}

            {p.photos?.length > 1 && (
              <div style={{ width: '100%', aspectRatio: '4 / 5', maxHeight: 460, borderRadius: 24, overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.06)', background: '#EFE9E1' }}>
                <SmoothImage src={getPhoto(p, 1)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
            )}

            {(p.bio || p.looking_for) && (
              <div style={{ background: 'rgba(255,255,255,0.7)', borderRadius: 24, padding: '24px', boxShadow: '0 8px 30px rgba(0,0,0,0.03)' }}>
                {p.looking_for && <div style={{ display: 'inline-block', background: 'rgba(255,106,57,0.1)', color: '#FF6A39', borderRadius: 999, padding: '6px 16px', fontSize: 13, fontWeight: 700, marginBottom: 12 }}>Looking for {p.looking_for}</div>}
                {p.bio && shouldShow(p, 'bio') && <p style={{ fontSize: 15, color: '#4B5563', lineHeight: 1.7, margin: 0 }}>{p.bio}</p>}
              </div>
            )}

            {(() => {
              const regPrompts = p.prompts?.filter((x: any) => x.answer && !x.question.startsWith('_metadata_'));
              const pr = regPrompts?.[1];
              return pr ? (
                <div style={{ background: 'white', borderRadius: 24, padding: '24px', boxShadow: '0 8px 30px rgba(0,0,0,0.04)', border: '1px solid rgba(0,0,0,0.02)' }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>{pr.question}</p>
                  <p style={{ fontSize: 22, color: '#111827', fontFamily: 'Georgia,serif', lineHeight: 1.4, margin: 0 }}>"{pr.answer}"</p>
                </div>
              ) : null;
            })()}

            {p.photos?.length > 2 && (
              <div style={{ width: '100%', aspectRatio: '4 / 5', maxHeight: 460, borderRadius: 24, overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.06)', background: '#EFE9E1' }}>
                <SmoothImage src={getPhoto(p, 2)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
            )}

            {(() => {
              const regPrompts = p.prompts?.filter((x: any) => x.answer && !x.question.startsWith('_metadata_'));
              const pr = regPrompts?.[2];
              return pr ? (
                <div style={{ background: 'white', borderRadius: 24, padding: '24px', boxShadow: '0 8px 30px rgba(0,0,0,0.04)', border: '1px solid rgba(0,0,0,0.02)' }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>{pr.question}</p>
                  <p style={{ fontSize: 22, color: '#111827', fontFamily: 'Georgia,serif', lineHeight: 1.4, margin: 0 }}>"{pr.answer}"</p>
                </div>
              ) : null;
            })()}

            {p.photos?.length > 3 && (
              <div style={{ width: '100%', aspectRatio: '4 / 5', maxHeight: 460, borderRadius: 24, overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.06)', background: '#EFE9E1', contentVisibility: 'auto', containIntrinsicSize: '0 420px' }}>
                <SmoothImage src={getPhoto(p, 3)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
            )}

            {p.photos?.length > 4 && (
              <div style={{ width: '100%', aspectRatio: '4 / 5', maxHeight: 460, borderRadius: 24, overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.06)', background: '#EFE9E1', contentVisibility: 'auto', containIntrinsicSize: '0 420px' }}>
                <SmoothImage src={getPhoto(p, 4)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
            )}

            {p.photos?.length > 5 && (
              <div style={{ width: '100%', aspectRatio: '4 / 5', maxHeight: 460, borderRadius: 24, overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.06)', background: '#EFE9E1', contentVisibility: 'auto', containIntrinsicSize: '0 420px' }}>
                <SmoothImage src={getPhoto(p, 5)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
            )}

            {p.interests?.length > 0 && shouldShow(p, 'interests') && (
              <div style={{ padding: '0 8px', marginBottom: 20 }}>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Interests</h4>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {p.interests.map((t: string) => <span key={t} style={{ background: 'white', boxShadow: '0 2px 10px rgba(0,0,0,0.03)', border: '1px solid rgba(0,0,0,0.04)', borderRadius: 20, padding: '8px 16px', fontSize: 14, fontWeight: 600, color: '#4B5563' }}>{t}</span>)}
                </div>
              </div>
            )}

            <div style={{ height: 210 }} />
          </div>
        )}
      </div>
    </div>
  );
});

export default function BrowsePage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<any[]>(() => {
    try {
      const cached = readPersistedCache('cupid_browse_profiles');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return [];
  });
  const [idx, setIdx] = useState(() => {
    try {
      const cachedIdx = readPersistedCache('cupid_browse_idx');
      if (cachedIdx) return parseInt(cachedIdx, 10) || 0;
    } catch { }
    return 0;
  });
  const [imgIdx, setImgIdx] = useState(0);
  const [loading, setLoading] = useState(() => {
    try {
      const cached = readPersistedCache('cupid_browse_profiles');
      if (cached && JSON.parse(cached)?.length > 0) return false;
    } catch { }
    return true;
  });
  const [myId, setMyId] = useState('');
  const [authVerified, setAuthVerified] = useState(() => hasColdBooted());
  const [showColdSplash, setShowColdSplash] = useState(() => !hasColdBooted());
  const [splashExiting, setSplashExiting] = useState(false);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<Filters>(DF);
  const [showFilter, setShowFilter] = useState(false);
  const [acting, setActing] = useState(false);
  const [isTransitionLocked, setIsTransitionLocked] = useState(false);
  const [outgoingCard, setOutgoingCard] = useState<{ profile: any; imgIdx: number; action: DiscoverActionKind } | null>(null);
  const [waitingDecodeAction, setWaitingDecodeAction] = useState<DiscoverActionKind | null>(null);
  const [isEnteringCard, setIsEnteringCard] = useState(false);
  const [btnPop, setBtnPop] = useState<'like' | 'pass' | null>(null);
  const [myProfile, setMyProfile] = useState<any>(null);
  const [matchedProfile, setMatchedProfile] = useState<any | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [showEliteTutorial, setShowEliteTutorial] = useState(false);
  const [isHoldingElite, setIsHoldingElite] = useState(false);
  const [eliteScore, setEliteScore] = useState(1);
  const [eliteBurstScore, setEliteBurstScore] = useState<number | null>(null);
  const holdTimerRef = useRef<any>(null);
  const holdStartTimeRef = useRef<number>(0);
  const isLockedRef = useRef(false);
  const transitionTimersRef = useRef<number[]>([]);
  const cardKey = useRef(0);
  const browseScrollRef = useRef<HTMLDivElement>(null);

  const FALLBACKS = [
    'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=600&q=80',
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=600&q=80',
    'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=600&q=80',
  ];
  const getPhoto = useCallback((p: any, i: number) => {
    const photos = p?.photos?.filter((u: string) => u && u.startsWith('http'));
    if (photos?.length > 0) return photos[Math.min(i, photos.length - 1)];
    const seed = String(p?.id || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return FALLBACKS[seed % FALLBACKS.length];
  }, []);

  // Preload & decode upcoming 2 profiles' first images + current profile photos + prefetch detail route
  useEffect(() => {
    if (!profiles.length) return;
    const current = profiles[idx];
    const next1 = profiles[idx + 1];
    const next2 = profiles[idx + 2];

    if (current?.id) {
      router.prefetch(`/profile/${current.id}`);
    }

    const warmProfile = async () => {
      const next1Hero = next1 ? getPhoto(next1, 0) : null;
      const next2Hero = next2 ? getPhoto(next2, 0) : null;
      if (next1Hero) preloadDecodedImage(next1Hero);
      if (next2Hero) preloadDecodedImage(next2Hero);

      const currentPhotos = (current?.photos || []).filter((u: string) => u && u.startsWith('http'));
      for (const url of currentPhotos.slice(0, 3)) {
        preloadDecodedImage(url);
      }
    };
    warmProfile();
  }, [profiles, idx, getPhoto, router]);

  useEffect(() => {
    return () => {
      transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
      transitionTimersRef.current = [];
    };
  }, []);

  // Listen for open-cupid-preferences custom event & URL param
  useEffect(() => {
    const handleOpenPref = () => setShowFilter(true);
    window.addEventListener('open-cupid-preferences', handleOpenPref);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('openPref') === 'true') {
        setShowFilter(true);
      }
    }
    return () => {
      window.removeEventListener('open-cupid-preferences', handleOpenPref);
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    };
  }, []);

  const isMale = useCallback((g: string) => {
    if (!g) return false;
    const lower = g.toLowerCase();
    return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
  }, []);

  const getInterestedIn = (profile: any) => {
    if (!profile) return 'everyone';
    if (profile.interested_in) return profile.interested_in;
    const prompt = profile.prompts?.find((x: any) => x.question === '_metadata_interested_in');
    return prompt?.answer || 'everyone';
  };

  const shouldShow = useCallback((p: any, key: string) => {
    const prompt = p.prompts?.find((x: any) => x.question === '_metadata_hidden_fields');
    if (!prompt) return true;
    try {
      const hiddenFields = JSON.parse(prompt.answer);
      return !hiddenFields.includes(key);
    } catch {
      return true;
    }
  }, []);

  useEffect(() => {
    if (!hasStoredSession()) {
      clearClientSessionCache();
      router.replace('/login');
      return;
    }
    const cachedProfiles = readPersistedCache('cupid_browse_profiles');
    const cachedNavProfile = readPersistedCache('cupid_nav_profile');
    if (cachedNavProfile) {
      try {
        const parsedNav = JSON.parse(cachedNavProfile);
        if (isPlanExpired(parsedNav)) {
          invalidateUserDataCaches();
          router.replace('/payment');
          return;
        }
      } catch { }
    }
    if (cachedProfiles || cachedNavProfile) {
      setAuthVerified(true);
    }

    // 1. Instantly load browse profiles from in-memory cache if available
    if (cachedProfiles) {
      try {
        const parsed = JSON.parse(cachedProfiles);
        if (parsed && parsed.length > 0) {
          setProfiles(parsed);
          const cachedIdx = readPersistedCache('cupid_browse_idx');
          setIdx(cachedIdx ? parseInt(cachedIdx) : 0);
          setLoading(false);
        }
      } catch (e) {
        console.error("Failed to parse cached browse profiles", e);
      }
    }

    // 2. Perform full database refresh in the background
    (async () => {
      try {
        if (typeof window !== 'undefined') {
          const urlParams = new URLSearchParams(window.location.search);
          const oauthCode = urlParams.get('code');
          if (oauthCode) {
            try {
              await supabase.auth.exchangeCodeForSession(oauthCode);
            } catch { }
            urlParams.delete('code');
            const cleanSearch = urlParams.toString();
            window.history.replaceState({}, '', window.location.pathname + (cleanSearch ? `?${cleanSearch}` : ''));
          }
        }

        let sessionUser = null;
        try {
          const { data: { session } } = await supabase.auth.getSession();
          sessionUser = session?.user || null;
        } catch { }

        if (!sessionUser) {
          const { data: { user } } = await supabase.auth.getUser();
          sessionUser = user;
        }

        if (!sessionUser) {
          clearClientSessionCache();
          router.replace('/login');
          return;
        }

        const user = sessionUser;
        setMyId(user.id);
        setAuthVerified(true);

        const cachedFilters = readPersistedCache('cupid_browse_filters');
        const activeFilters = cachedFilters ? JSON.parse(cachedFilters) : DF;
        setFilters(activeFilters);
        const filterKey = JSON.stringify(activeFilters);
        const browseCacheKey = `browse:${user.id}:${filterKey}`;
        const cachedBrowseSwr = getSwrEntry<{ me: any; likedIds: string[]; rawProfiles: any[] }>(browseCacheKey, 60_000);

        const [me, browsePayload] = await Promise.all([
          fetchWithSwr(
            `me:${user.id}`,
            async () => {
              const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
              return data;
            },
            { staleTimeMs: 60_000 }
          ),
          fetchWithSwr(
            browseCacheKey,
            async () => {
              let q = supabase.from('profiles').select('*').eq('status', 'approved').neq('id', user.id);
              if (activeFilters.gender) q = q.eq('gender', activeFilters.gender);
              if (activeFilters.city) q = q.ilike('city', `%${activeFilters.city}%`);
              if (activeFilters.looking_for) q = q.eq('looking_for', activeFilters.looking_for);
              if (activeFilters.minAge) q = q.gte('age', parseInt(activeFilters.minAge));
              if (activeFilters.maxAge) q = q.lte('age', parseInt(activeFilters.maxAge));

              const [likesRes, profilesRes] = await Promise.all([
                supabase.from('likes').select('to_user_id').eq('from_user_id', user.id),
                q.order('created_at', { ascending: false })
              ]);
              return {
                me: null,
                likedIds: (likesRes.data || []).map((l: any) => l.to_user_id),
                rawProfiles: profilesRes.data || [],
              };
            },
            { staleTimeMs: 60_000 }
          )
        ]);

        const likesRes = { data: browsePayload.likedIds.map((id: string) => ({ to_user_id: id })) };
        const profilesRes = { data: browsePayload.rawProfiles };
        if (cachedBrowseSwr.isFresh && profiles.length > 0 && myProfile) {
          setLoading(false);
        }
        if (!me || !isProfileComplete(me)) { router.replace('/signup'); return; }
        setMyProfile(me);
        if (isPlanExpired(me)) {
          invalidateUserDataCaches();
          router.replace('/payment');
          return;
        }
        if (me.status !== 'approved') {
          invalidateUserDataCaches();
          router.replace('/pending');
          return;
        }

        // Sync today's Elite Like usage with user profile metadata & local storage
        if (typeof window !== 'undefined' && user?.id) {
          try {
            const nowTime = new Date();
            const localToday = `${nowTime.getFullYear()}-${String(nowTime.getMonth() + 1).padStart(2, '0')}-${String(nowTime.getDate()).padStart(2, '0')}`;
            const userEliteKey = `cupid_last_elite_date_${user.id}`;

            const eliteDatePrompt = me.prompts?.find((p: any) => p.question === '_metadata_last_elite_like_date');
            const eliteAtPrompt = me.prompts?.find((p: any) => p.question === '_metadata_last_elite_like_at');

            let usedToday = false;
            if (eliteDatePrompt?.answer === localToday) {
              usedToday = true;
            } else if (eliteAtPrompt?.answer) {
              const lastAt = new Date(eliteAtPrompt.answer);
              const lastAtStr = `${lastAt.getFullYear()}-${String(lastAt.getMonth() + 1).padStart(2, '0')}-${String(lastAt.getDate()).padStart(2, '0')}`;
              if (lastAtStr === localToday) {
                usedToday = true;
              }
            } else if (localStorage.getItem(userEliteKey) === localToday || localStorage.getItem('cupid_last_elite_date') === localToday) {
              usedToday = true;
            }

            if (usedToday) {
              localStorage.setItem(userEliteKey, localToday);
              localStorage.setItem('cupid_last_elite_date', localToday);
            } else {
              // It's a new day or never used; clear previous day's lock
              localStorage.removeItem(userEliteKey);
              localStorage.removeItem('cupid_last_elite_date');
            }
          } catch (e) {
            console.warn('Error syncing elite like status:', e);
          }
        }

        const ls = likesRes.data;
        const s = new Set(ls?.map((l: any) => l.to_user_id) || []) as Set<string>;
        setLiked(s);

        const rawProfiles = profilesRes.data || [];
        const myPref = getInterestedIn(me);
        const now = new Date();

        const filtered = rawProfiles.filter((p: any) => {
          if (s.has(p.id)) return false;

          // Dating Preference filter
          if (myPref === 'man' || myPref === 'male') {
            if (!isMale(p.gender)) return false;
          } else if (myPref === 'woman' || myPref === 'female') {
            const isF = (p.gender || '').toLowerCase() === 'female' || (p.gender || '').toLowerCase() === 'woman' || (p.gender || '').toLowerCase() === 'girl' || (p.gender || '').toLowerCase() === 'f';
            if (!isF) return false;
          } else if (myPref === 'others' || myPref === 'other') {
            const isM = isMale(p.gender);
            const isF = (p.gender || '').toLowerCase() === 'female' || (p.gender || '').toLowerCase() === 'woman' || (p.gender || '').toLowerCase() === 'girl' || (p.gender || '').toLowerCase() === 'f';
            if (isM || isF) return false;
          }

          return true;
        });

        setProfiles(filtered);

        // Restore index position based on previously viewed profile ID or index
        let targetIdx = 0;
        const currentId = readPersistedCache('cupid_browse_current_id');
        const hasCache = readPersistedCache('cupid_browse_profiles') !== null;
        if (hasCache && currentId) {
          const idxFromId = filtered.findIndex((p: any) => p.id === currentId);
          if (idxFromId !== -1) {
            targetIdx = idxFromId;
          } else {
            const cachedIdx = readPersistedCache('cupid_browse_idx');
            const parsedIdx = cachedIdx ? parseInt(cachedIdx) : 0;
            if (parsedIdx < filtered.length) {
              targetIdx = parsedIdx;
            }
          }
        }

        setIdx(targetIdx);
        setImgIdx(0);

        // Update caches cleanly in both sessionStorage and persistent localStorage
        writePersistedCache('cupid_browse_profiles', JSON.stringify(filtered));
        writePersistedCache('cupid_browse_idx', targetIdx.toString());
        writePersistedCache('cupid_browse_filters', JSON.stringify(activeFilters));
      } catch (e) {
        console.error("Error fetching discover page data:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Automatically introduce Elite Like to first-time users
  useEffect(() => {
    if (!myId) return;
    const userIntroKey = `cupid_elite_like_intro_${myId}`;
    try {
      const seen = localStorage.getItem(userIntroKey) === 'seen' || localStorage.getItem('cupid_elite_like_intro') === 'seen';
      if (!seen) {
        const timer = setTimeout(() => {
          setShowEliteTutorial(true);
        }, 850);
        return () => clearTimeout(timer);
      }
    } catch { }
  }, [myId]);

  // Persist current profile ID and index changes immediately to sessionStorage
  useEffect(() => {
    const currentProfile = profiles[idx];
    if (currentProfile) {
      writePersistedCache('cupid_browse_current_id', currentProfile.id);
      writePersistedCache('cupid_browse_idx', idx.toString());
    }
  }, [idx, profiles]);

  // Realtime subscription for incoming matches while browsing
  useEffect(() => {
    if (!myId) return;

    const matchChannel = supabase
      .channel(`browse-matches-${myId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'matches',
        },
        async (payload: any) => {
          const row = payload.new;
          if (!row) return;
          if (row.user1_id === myId || row.user2_id === myId) {
            if (matchId === row.id) return;
            const otherUserId = row.user1_id === myId ? row.user2_id : row.user1_id;
            const { data: partner } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', otherUserId)
              .maybeSingle();
            if (partner) {
              setMatchedProfile(partner);
              setMatchId(row.id);
              setShowMatchModal(true);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(matchChannel);
    };
  }, [myId, matchId]);

  const load = async (uid: string, likedSet: Set<string>, f: Filters, useCache = false, me: any = null) => {
    let activeMe = me;
    if (!activeMe && uid) {
      activeMe = await fetchWithSwr(
        `me:${uid}`,
        async () => {
          const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
          return data;
        },
        { staleTimeMs: 60_000 }
      );
    }
    const myPref = getInterestedIn(activeMe);

    // Fetch the freshest profiles from Supabase to prevent displaying deleted or rejected profiles
    let q = supabase.from('profiles').select('*').eq('status', 'approved').neq('id', uid);
    if (f.gender) q = q.eq('gender', f.gender);
    if (f.city) q = q.ilike('city', `%${f.city}%`);
    if (f.looking_for) q = q.eq('looking_for', f.looking_for);
    if (f.minAge) q = q.gte('age', parseInt(f.minAge));
    if (f.maxAge) q = q.lte('age', parseInt(f.maxAge));
    const { data } = await q.order('created_at', { ascending: false });

    const now = new Date();
    const filtered = (data || []).filter((p: any) => {
      if (likedSet.has(p.id)) return false;

      // Dating Preference filter
      if (myPref === 'man' || myPref === 'male') {
        if (!isMale(p.gender)) return false;
      } else if (myPref === 'woman' || myPref === 'female') {
        const isF = (p.gender || '').toLowerCase() === 'female' || (p.gender || '').toLowerCase() === 'woman' || (p.gender || '').toLowerCase() === 'girl' || (p.gender || '').toLowerCase() === 'f';
        if (!isF) return false;
      } else if (myPref === 'others' || myPref === 'other') {
        const isM = isMale(p.gender);
        const isF = (p.gender || '').toLowerCase() === 'female' || (p.gender || '').toLowerCase() === 'woman' || (p.gender || '').toLowerCase() === 'girl' || (p.gender || '').toLowerCase() === 'f';
        if (isM || isF) return false;
      }

      return true;
    });

    setSwrEntry(`browse:${uid}:${JSON.stringify(f)}`, {
      me: null,
      likedIds: Array.from(likedSet),
      rawProfiles: data || [],
    });

    setProfiles(filtered);

    // Restore index position based on previously viewed profile ID
    let targetIdx = 0;
    const currentId = readPersistedCache('cupid_browse_current_id');
    if (useCache && currentId) {
      const idxFromId = filtered.findIndex((p: any) => p.id === currentId);
      if (idxFromId !== -1) {
        targetIdx = idxFromId;
      } else {
        const cachedIdx = readPersistedCache('cupid_browse_idx');
        const parsedIdx = cachedIdx ? parseInt(cachedIdx) : 0;
        if (parsedIdx < filtered.length) {
          targetIdx = parsedIdx;
        }
      }
    }

    setIdx(targetIdx);
    setImgIdx(0);
    writePersistedCache('cupid_browse_profiles', JSON.stringify(filtered));
    writePersistedCache('cupid_browse_idx', targetIdx.toString());
    writePersistedCache('cupid_browse_filters', JSON.stringify(f));
  };

  const next = () => {
    cardKey.current++;
    setImgIdx(0);
    setIdx(i => {
      const nextIdx = i + 1;
      writePersistedCache('cupid_browse_idx', nextIdx.toString());
      return nextIdx;
    });
  };

  const performLikeAction = async (p: any, prevIdxOnFail?: number) => {
    if (!p) return;
    const prevLiked = new Set(liked);
    setLiked((prev) => {
      const nextSet = new Set(prev);
      nextSet.add(p.id);
      return nextSet;
    });
    invalidateSwrPrefix(`browse:${myId}:`);
    invalidateSwrPrefix(`matches:${myId}`);
    try {
      const { error: likeErr } = await supabase.from('likes').insert({ from_user_id: myId, to_user_id: p.id });
      if (likeErr) {
        setLiked(prevLiked);
        if (typeof prevIdxOnFail === 'number') {
          setIdx(prevIdxOnFail);
          writePersistedCache('cupid_browse_idx', prevIdxOnFail.toString());
        }
        console.error('Like insertion error:', likeErr);
        toast.error(`Like failed: ${likeErr.message}`);
        return;
      }

      const { data: m, error: checkErr } = await supabase.from('likes').select('id').eq('from_user_id', p.id).eq('to_user_id', myId);
      if (checkErr) {
        console.error('Check like error:', checkErr);
      }

      const myName = myProfile?.full_name || 'Someone';

      if (m?.length) {
        const { data: matchRow, error: matchErr } = await supabase.from('matches').insert({ user1_id: myId, user2_id: p.id }).select('id').maybeSingle();
        if (matchErr) {
          console.error('Match creation error:', matchErr);
          toast.error(`Match failed: ${matchErr.message}`);
        } else {
          setMatchedProfile(p);
          setMatchId(matchRow?.id || null);
          setShowMatchModal(true);
          // Trigger Match notification to the other user
          fetch('/api/push-notify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              recipientId: p.id,
              senderId: myId,
              type: 'match',
              senderName: myName,
              url: matchRow?.id ? `/chat/${matchRow.id}` : '/matches',
            })
          }).catch(err => console.error('Error triggering match push:', err));
        }
      } else {
        toast.success('Liked!', { duration: 1200 });
        // Trigger Like notification to the other user
        fetch('/api/push-notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientId: p.id,
            senderId: myId,
            type: 'like',
            senderName: myName,
          })
        }).catch(err => console.error('Error triggering like push:', err));
      }
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong');
    }
  };

  const advanceWithCalmTransition = useCallback(async (action: DiscoverActionKind) => {
    const currentProfile = profiles[idx];
    if (!currentProfile || isLockedRef.current) return;

    isLockedRef.current = true;
    setIsTransitionLocked(true);

    const nextProfile = profiles[idx + 1];
    const nextHeroUrl = nextProfile ? getPhoto(nextProfile, 0) : null;

    if (nextHeroUrl && !isImageDecoded(nextHeroUrl)) {
      setWaitingDecodeAction(action);
      await Promise.race([
        preloadDecodedImage(nextHeroUrl),
        new Promise((resolve) => window.setTimeout(resolve, 1800)),
      ]);
      setWaitingDecodeAction(null);
    }

    if (browseScrollRef.current && browseScrollRef.current.scrollTop > 0) {
      browseScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
    setOutgoingCard({ profile: currentProfile, imgIdx, action });
    setIsEnteringCard(true);
    next();

    const exitDoneTimer = window.setTimeout(() => {
      setOutgoingCard(null);
    }, 190);
    const settleDoneTimer = window.setTimeout(() => {
      setIsEnteringCard(false);
      isLockedRef.current = false;
      setIsTransitionLocked(false);
    }, 290);
    transitionTimersRef.current.push(exitDoneTimer, settleDoneTimer);
  }, [profiles, idx, imgIdx, getPhoto]);

  const handleLikeWithAnim = useCallback(() => {
    const target = profiles[idx];
    if (!target || isLockedRef.current) return;
    const prevIdx = idx;
    setBtnPop('like');
    const popTimer = window.setTimeout(() => setBtnPop(null), 240);
    transitionTimersRef.current.push(popTimer);

    advanceWithCalmTransition('like');
    performLikeAction(target, prevIdx);
  }, [profiles, idx, advanceWithCalmTransition]);

  const handlePassWithAnim = useCallback(() => {
    if (!profiles[idx] || isLockedRef.current) return;
    setBtnPop('pass');
    const popTimer = window.setTimeout(() => setBtnPop(null), 240);
    transitionTimersRef.current.push(popTimer);
    advanceWithCalmTransition('pass');
  }, [profiles, idx, advanceWithCalmTransition]);

  const handleViewProfileWithAnim = useCallback((targetId: string) => {
    if (!targetId || isLockedRef.current) return;
    isLockedRef.current = true;
    setIsTransitionLocked(true);
    setWaitingDecodeAction('star');
    const navTimer = window.setTimeout(() => {
      router.push(`/profile/${targetId}`);
    }, 140);
    transitionTimersRef.current.push(navTimer);
  }, [router]);

  const startEliteHold = useCallback((e: React.PointerEvent | React.MouseEvent | React.TouchEvent) => {
    if (isLockedRef.current) return;
    const nowTime = new Date();
    const localToday = `${nowTime.getFullYear()}-${String(nowTime.getMonth() + 1).padStart(2, '0')}-${String(nowTime.getDate()).padStart(2, '0')}`;
    const userEliteKey = myId ? `cupid_last_elite_date_${myId}` : 'cupid_last_elite_date';

    try {
      const storedDate = localStorage.getItem(userEliteKey) || localStorage.getItem('cupid_last_elite_date');
      const profilePrompt = myProfile?.prompts?.find((p: any) => p.question === '_metadata_last_elite_like_date');
      const profileAtPrompt = myProfile?.prompts?.find((p: any) => p.question === '_metadata_last_elite_like_at');

      let usedToday = false;
      if (storedDate === localToday || profilePrompt?.answer === localToday) {
        usedToday = true;
      } else if (profileAtPrompt?.answer) {
        const lastAt = new Date(profileAtPrompt.answer);
        const lastAtStr = `${lastAt.getFullYear()}-${String(lastAt.getMonth() + 1).padStart(2, '0')}-${String(lastAt.getDate()).padStart(2, '0')}`;
        if (lastAtStr === localToday) {
          usedToday = true;
        }
      }

      if (usedToday) {
        showCupidAlert({
          id: 'elite-daily-limit',
          title: 'Daily Limit Reached',
          message: 'You can only use 1 Elite Like every 24 hours. Resets at midnight.',
          duration: 3800,
        });
        return;
      }
    } catch { }

    let hasSeen = false;
    try {
      const userIntroKey = myId ? `cupid_elite_like_intro_${myId}` : 'cupid_elite_like_intro';
      hasSeen = localStorage.getItem(userIntroKey) === 'seen' || localStorage.getItem('cupid_elite_like_intro') === 'seen';
    } catch { }

    if (!hasSeen) {
      setShowEliteTutorial(true);
      return;
    }

    const currentP = profiles[idx];
    if (!currentP || isLockedRef.current || acting) return;

    setIsHoldingElite(true);
    setEliteScore(1);
    const start = Date.now();
    holdStartTimeRef.current = start;

    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      const current = Math.min(100, Math.max(1, Math.floor((elapsed / 2500) * 100) + 1));
      setEliteScore(current);
      if (current >= 100) {
        if (holdTimerRef.current) clearInterval(holdTimerRef.current);
      }
    }, 25);
  }, [myId, myProfile, profiles, idx, acting]);

  const endEliteHold = useCallback(async () => {
    if (!isHoldingElite) return;
    setIsHoldingElite(false);
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    const finalScore = eliteScore || 1;
    const targetP = profiles[idx];
    if (!targetP || isLockedRef.current || acting) return;

    const nowTime = new Date();
    const localToday = `${nowTime.getFullYear()}-${String(nowTime.getMonth() + 1).padStart(2, '0')}-${String(nowTime.getDate()).padStart(2, '0')}`;

    try {
      if (myId) {
        localStorage.setItem(`cupid_last_elite_date_${myId}`, localToday);
      }
      localStorage.setItem('cupid_last_elite_date', localToday);
    } catch { }

    if (myProfile) {
      const existing = (myProfile.prompts || []).filter(
        (x: any) => x.question !== '_metadata_last_elite_like_date' && x.question !== '_metadata_last_elite_like_at'
      );
      existing.push({ question: '_metadata_last_elite_like_date', answer: localToday });
      existing.push({ question: '_metadata_last_elite_like_at', answer: new Date().toISOString() });
      setMyProfile({ ...myProfile, prompts: existing });
    }

    setActing(true);
    setEliteBurstScore(finalScore);
    setBtnPop('like');
    const popTimer = window.setTimeout(() => setBtnPop(null), 240);
    transitionTimersRef.current.push(popTimer);

    advanceWithCalmTransition('elite');

    try {
      const res = await fetch('/api/elite-like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromUserId: myId,
          toUserId: targetP.id,
          score: finalScore,
          clientDate: localToday,
        }),
      });
      const data = await res.json();
      if (res.status === 429 || data.alreadyUsed) {
        showCupidAlert({
          id: 'elite-daily-limit',
          title: 'Daily Limit Reached',
          message: 'You have already used your 1 free Elite Like for today. Resets at midnight.',
          duration: 3800,
        });
        return;
      }
      if (data.isMatch) {
        setMatchedProfile(targetP);
        setMatchId(data.matchId || null);
        setShowMatchModal(true);
      } else {
        toast.success(`Elite Like sent with ${finalScore}% Interest! ✨ (1 daily used)`, {
          icon: '✨',
          duration: 2500,
        });
      }
    } catch (e) {
      console.error('Error sending elite like:', e);
    } finally {
      setActing(false);
      setEliteBurstScore(null);
    }
  }, [isHoldingElite, eliteScore, profiles, idx, acting, myId, myProfile, advanceWithCalmTransition]);

  const afCount = Object.values(filters).filter(v => v !== '').length;
  const p = profiles[idx];
  const nextP = profiles[idx + 1];

  useEffect(() => {
    if (!showColdSplash || splashExiting) return;
    if (authVerified && !loading) {
      markColdBooted();
      setSplashExiting(true);
      const t = window.setTimeout(() => {
        setShowColdSplash(false);
      }, 260);
      return () => window.clearTimeout(t);
    }
  }, [authVerified, loading, showColdSplash, splashExiting]);

  if (!authVerified || (showColdSplash && loading)) return <CupidSplash />;

  if (loading) return <BrowseSkeleton heroHeight={MOBILE_HERO_HEIGHT} />;

  return (
    <div ref={browseScrollRef} className="cupid-app-scroll" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', position: 'relative', paddingBottom: 140, background: '#FCFAF6' }}>
      {showColdSplash && splashExiting && <CupidSplash exiting />}
      <style>{BG}</style>

      {/* Romantic Photo Background from photos folder with soft warm overlay */}
      <QuestionPhotoBackground currentStep={0} />

      <div className="cupid-tab-enter" style={{ paddingTop: 78, minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingLeft: 0, paddingRight: 0, paddingBottom: 40, position: 'relative', zIndex: 10 }}>

        {/* Centered Discover Header */}
        <div style={{ width: '100%', maxWidth: 480, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', marginBottom: 16, padding: '0 16px', boxSizing: 'border-box' }}>
          <h2 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 26, fontWeight: 800, color: '#111827', margin: 0, letterSpacing: '-0.03em' }}>
            Discover
          </h2>
          <p style={{ fontSize: 13, color: '#9CA3AF', margin: '3px 0 0', fontWeight: 500 }}>
            {p ? 'Discover new connections' : 'No profiles'}
          </p>
        </div>



        {/* Empty state: Seamless transparent editorial illustration matching Likes empty state */}
        {!p ? (
          <div style={{ textAlign: 'center', maxWidth: 360, marginTop: 18, padding: '0 20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{
              width: 175,
              height: 175,
              margin: '0 auto 10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <SmoothImage
                src="/cupid-seen-all-transparent.png"
                alt="You've seen everyone"
                waitForDecode={true}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            </div>
            <h3 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 24, fontWeight: 800, color: '#111827', margin: '0 0 8px', letterSpacing: '-0.025em' }}>
              You've seen everyone!
            </h3>
            <p style={{ color: '#78716C', fontSize: 13.5, margin: '0 auto 20px', maxWidth: 290, lineHeight: 1.5, fontWeight: 500 }}>
              Check back soon as new verified members join daily, or adjust your preferences to meet more people.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 240, margin: '0 auto' }}>
              <button
                className="cupid-press"
                onClick={() => {
                  removePersistedCache('cupid_browse_profiles');
                  removePersistedCache('cupid_browse_idx');
                  load(myId, liked, filters);
                }}
                style={{
                  width: '100%',
                  height: 48,
                  borderRadius: 24,
                  background: 'linear-gradient(135deg, #FF6A39, #FF451A)',
                  color: 'white',
                  border: 'none',
                  fontSize: 14,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  boxShadow: '0 8px 24px rgba(255, 106, 57, 0.35)',
                  transition: 'transform var(--motion-fast) var(--ease-out)',
                }}
              >
                <RefreshCw size={17} className="stroke-[2.5]" />
                <span>Refresh</span>
              </button>

              <button
                className="cupid-press"
                onClick={() => setShowFilter(true)}
                style={{
                  width: '100%',
                  height: 42,
                  borderRadius: 21,
                  background: 'rgba(28, 25, 23, 0.05)',
                  color: '#1C1917',
                  border: '1px solid rgba(28, 25, 23, 0.08)',
                  fontSize: 13,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'background-color var(--motion-fast) var(--ease-out), transform var(--motion-fast) var(--ease-out)',
                }}
              >
                Adjust Filters
              </button>
            </div>
          </div>
        ) : (
          <div style={{ position: 'relative', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {/* Keyed cleanly by profile.id so preload -> active -> outgoing reuse the exact mounted DOM/image without remounting */}
            {nextP && !isTransitionLocked && (!outgoingCard || outgoingCard.profile.id !== nextP.id) && nextP.id !== p.id && (
              <DiscoverProfileCard
                key={nextP.id}
                p={nextP}
                imgIdx={0}
                setImgIdx={setImgIdx}
                role="preload"
                isTransitionLocked={isTransitionLocked}
                acting={acting}
                btnPop={null}
                fallbacks={FALLBACKS}
                getPhoto={getPhoto}
                shouldShow={shouldShow}
                onStartEliteHold={startEliteHold}
                onEndEliteHold={endEliteHold}
                onPass={handlePassWithAnim}
                onLike={handleLikeWithAnim}
                onViewProfile={handleViewProfileWithAnim}
              />
            )}

            <DiscoverProfileCard
              key={p.id}
              p={p}
              imgIdx={imgIdx}
              setImgIdx={setImgIdx}
              role="active"
              isEntering={isEnteringCard}
              isWaiting={waitingDecodeAction !== null}
              actionBadge={waitingDecodeAction}
              isTransitionLocked={isTransitionLocked}
              acting={acting}
              btnPop={btnPop}
              fallbacks={FALLBACKS}
              getPhoto={getPhoto}
              shouldShow={shouldShow}
              onStartEliteHold={startEliteHold}
              onEndEliteHold={endEliteHold}
              onPass={handlePassWithAnim}
              onLike={handleLikeWithAnim}
              onViewProfile={handleViewProfileWithAnim}
            />

            {outgoingCard && outgoingCard.profile.id !== p.id && (
              <DiscoverProfileCard
                key={outgoingCard.profile.id}
                p={outgoingCard.profile}
                imgIdx={outgoingCard.imgIdx}
                setImgIdx={setImgIdx}
                role="outgoing"
                actionBadge={outgoingCard.action}
                isTransitionLocked={true}
                acting={acting}
                btnPop={null}
                fallbacks={FALLBACKS}
                getPhoto={getPhoto}
                shouldShow={shouldShow}
                onStartEliteHold={startEliteHold}
                onEndEliteHold={endEliteHold}
                onPass={handlePassWithAnim}
                onLike={handleLikeWithAnim}
                onViewProfile={handleViewProfileWithAnim}
              />
            )}
          </div>
        )}
      </div>

      {/* ─── Floating Action Dock with Photo 3 White Capsule Container (Hidden when Preferences/Filters open) ─── */}
      {!loading && !showFilter && profiles.length > 0 && idx < profiles.length && p && (
        <div
          className="cupid-mobile-dock"
          style={{
            position: 'fixed',
            bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))',
            left: '50%',
            transform: 'translate3d(-50%, 0, 0)',
            zIndex: 999998,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            background: '#FFFFFF',
            padding: '8px 18px',
            borderRadius: 9999,
            border: '1.5px solid rgba(0, 0, 0, 0.07)',
            boxShadow: '0 16px 42px rgba(0, 0, 0, 0.14), 0 2px 10px rgba(0, 0, 0, 0.05)',
            pointerEvents: isTransitionLocked ? 'none' : 'auto',
          }}
        >
          {/* 1. Pass / Nope (Circular button with bold black X) */}
          <button
            className={`cupid-press btn-pass${btnPop === 'pass' ? ' btn-pass-pop' : ''}`}
            onClick={handlePassWithAnim}
            title="Pass"
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              background: '#F5F5F7',
              border: '1px solid rgba(0, 0, 0, 0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#111827',
              transition: 'transform var(--motion-fast) var(--ease-out), background-color var(--motion-fast) var(--ease-out)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
            }}
          >
            <X size={24} color="#111827" strokeWidth={2.8} />
          </button>

          {/* 2. Elite Like (App logo shape without dots, inline circular border charging) */}
          <div style={{ position: 'relative', width: 58, height: 58, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>

            {/* Circular Progress Stroke wrapping the button */}
            <svg
              width="58"
              height="58"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                pointerEvents: 'none',
                transform: 'rotate(-90deg)',
              }}
            >
              <defs>
                <linearGradient id="eliteInlineGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFA41C" />
                  <stop offset="50%" stopColor="#FF6A39" />
                  <stop offset="100%" stopColor="#E11D48" />
                </linearGradient>
              </defs>
              <circle
                cx="29"
                cy="29"
                r="26.5"
                fill="none"
                stroke={isHoldingElite ? 'rgba(255, 106, 57, 0.25)' : 'transparent'}
                strokeWidth="3.5"
              />
              {isHoldingElite && (
                <circle
                  cx="29"
                  cy="29"
                  r="26.5"
                  fill="none"
                  stroke="url(#eliteInlineGrad)"
                  strokeWidth="3.5"
                  strokeDasharray={166.5}
                  strokeDashoffset={166.5 * (1 - eliteScore / 100)}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.03s linear' }}
                />
              )}
            </svg>

            {/* Inner Elite Like Button */}
            <button
              className="cupid-press"
              onPointerDown={startEliteHold}
              onPointerUp={endEliteHold}
              onPointerLeave={endEliteHold}
              onContextMenu={e => e.preventDefault()}
              title="Press and hold for Elite Like"
              style={{
                width: 50,
                height: 50,
                borderRadius: '50%',
                background: '#FFF5F0',
                border: isHoldingElite ? 'none' : '1.5px solid rgba(255, 106, 57, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                touchAction: 'none',
                transform: isHoldingElite ? 'scale(1.08)' : 'scale(1)',
                transition: 'transform var(--motion-fast) var(--ease-out)',
                boxShadow: isHoldingElite ? '0 0 20px rgba(255, 106, 57, 0.5)' : '0 2px 8px rgba(255, 106, 57, 0.12)',
              }}
            >
              <img
                src="/cupid-elite-logo.png"
                alt="Elite Like"
                style={{
                  width: 28,
                  height: 28,
                  objectFit: 'contain',
                  pointerEvents: 'none',
                  filter: 'drop-shadow(0 2px 4px rgba(255, 106, 57, 0.35))',
                }}
              />
            </button>
          </div>

          {/* 3. Like (Black circle with solid red/coral Heart - matching Photo 3) */}
          <button
            className={`cupid-press btn-like${btnPop === 'like' ? ' btn-like-pop' : ''}`}
            onClick={handleLikeWithAnim}
            title="Like"
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: '#111827',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform var(--motion-fast) var(--ease-out)',
              boxShadow: '0 6px 18px rgba(0, 0, 0, 0.22)',
            }}
          >
            <Heart size={28} color="#FF3355" fill="#FF3355" strokeWidth={0} />
          </button>

          {/* 4. Super Like / View Full Profile (Warm circle with Gold Star - matching Photo 3) */}
          <button
            className="cupid-press btn-star"
            onClick={() => handleViewProfileWithAnim(p.id)}
            title="View Full Profile"
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              background: '#FFFDF0',
              border: '1.5px solid #FDE68A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform var(--motion-fast) var(--ease-out)',
              boxShadow: '0 2px 8px rgba(245, 158, 11, 0.12)',
            }}
          >
            <Star size={24} color="#F59E0B" fill="#F59E0B" strokeWidth={0} />
          </button>
        </div>
      )}

      {/* Elite Like First-Time Tutorial Modal */}
      <EliteLikeTutorialModal
        isOpen={showEliteTutorial}
        onClose={() => setShowEliteTutorial(false)}
        userId={myId}
      />

      {/* Celebratory Mutual Match Modal */}
      <MatchModal
        isOpen={showMatchModal}
        onClose={() => setShowMatchModal(false)}
        matchedProfile={matchedProfile}
        currentUserProfile={myProfile}
        matchId={matchId}
      />

      {/* Preferences & Filters Full-Screen Modal */}
      <PreferencesModal
        isOpen={showFilter}
        onClose={() => setShowFilter(false)}
        filters={filters}
        onApply={(newF) => {
          setFilters(newF);
          load(myId, liked, newF);
        }}
        onReset={() => {
          setFilters(DF);
          load(myId, liked, DF);
        }}
      />

      {/* ─── ELITE LIKE: BOTTOM-TO-TOP FILLING CUPID LOGO ANIMATION ─── */}
      {isHoldingElite && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99998,
            pointerEvents: 'none',
            background: 'radial-gradient(circle at 50% 50%, rgba(20, 10, 18, 0.94) 0%, rgba(10, 5, 10, 0.97) 100%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            paddingBottom: 64,
            animation: 'fadeIn var(--motion-fast, 120ms) var(--ease-out) both',
            fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
          }}
        >
          {/* Animated Ambient Glow - soft radial gradient without expensive runtime blur */}
          <div
            style={{
              position: 'absolute',
              width: 420,
              height: 420,
              borderRadius: '50%',
              background: `radial-gradient(circle, rgba(255, 90, 54, ${0.18 + (eliteScore / 100) * 0.28}) 0%, rgba(225, 29, 72, ${0.09 + (eliteScore / 100) * 0.18}) 42%, transparent 72%)`,
              transform: `scale(${0.9 + (eliteScore / 100) * 0.35}) translateZ(0)`,
              willChange: isHoldingElite ? 'transform' : 'auto',
              pointerEvents: 'none',
            }}
          />

          {/* Cupid Logo Container */}
          <div
            style={{
              position: 'relative',
              width: 170,
              height: 170,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Soft Feathered Circular Ambient Light behind Logo */}
            <div
              style={{
                position: 'absolute',
                width: 280,
                height: 280,
                borderRadius: '50%',
                background: `radial-gradient(circle at center, rgba(255, 120, 50, ${0.32 + (eliteScore / 100) * 0.38}) 0%, rgba(255, 70, 30, ${0.18 + (eliteScore / 100) * 0.25}) 40%, rgba(225, 29, 72, 0.08) 60%, transparent 75%)`,
                pointerEvents: 'none',
                transform: `scale(${0.85 + (eliteScore / 100) * 0.3}) translateZ(0)`,
                willChange: isHoldingElite ? 'transform' : 'auto',
              }}
            />

            {/* Base layer: Transparent outline / silhouette */}
            <img
              src="/cupid-elite-logo.png"
              alt="Cupid Elite Outline"
              style={{
                width: 170,
                height: 170,
                objectFit: 'contain',
                opacity: 0.2,
                filter: 'grayscale(100%) brightness(0.65)',
                userSelect: 'none',
                WebkitUserSelect: 'none',
              }}
            />

            {/* Filled layer: GPU-composited bottom-to-top reveal */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                overflow: 'hidden',
                transform: `translate3d(0, ${100 - eliteScore}%, 0)`,
                willChange: isHoldingElite ? 'transform' : 'auto',
                pointerEvents: 'none',
              }}
            >
              <img
                src="/cupid-elite-logo.png"
                alt="Cupid Elite Filled"
                style={{
                  width: 170,
                  height: 170,
                  objectFit: 'contain',
                  transform: `translate3d(0, -${100 - eliteScore}%, 0)`,
                  filter: 'drop-shadow(0 2px 14px rgba(255, 90, 54, 0.65))',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              />
            </div>

            {/* Liquid Level Shimmer Line */}
            {eliteScore > 2 && eliteScore < 98 && (
              <div
                style={{
                  position: 'absolute',
                  left: '12%',
                  right: '12%',
                  bottom: 0,
                  height: 3,
                  borderRadius: 999,
                  background: 'linear-gradient(90deg, transparent 0%, rgba(255,164,28,0.85) 25%, #FFFFFF 50%, rgba(255,90,54,0.85) 75%, transparent 100%)',
                  boxShadow: '0 0 14px #FF5A36, 0 0 28px #FFA41C',
                  pointerEvents: 'none',
                  transform: `translate3d(0, -${(eliteScore / 100) * 170}px, 0)`,
                  willChange: isHoldingElite ? 'transform' : 'auto',
                }}
              />
            )}
          </div>

          {/* Percentage Counter */}
          <div
            style={{
              fontSize: 58,
              fontWeight: 900,
              color: '#FFFFFF',
              letterSpacing: '-0.03em',
              textShadow: '0 4px 28px rgba(255, 90, 54, 0.7)',
              marginTop: 18,
              lineHeight: 1,
            }}
          >
            {eliteScore}%
          </div>

          {/* Status Label (Clean, 100% visible, unobstructed, premium glow) */}
          <div
            style={{
              marginTop: 14,
              padding: '8px 24px',
              borderRadius: 999,
              background: eliteScore === 100 ? 'rgba(255, 164, 28, 0.24)' : 'rgba(255, 255, 255, 0.14)',
              border: eliteScore === 100 ? '1.5px solid #FFA41C' : '1px solid rgba(255, 255, 255, 0.22)',
              boxShadow: eliteScore === 100 ? '0 0 24px rgba(255, 164, 28, 0.45)' : 'none',
            }}
          >
            <span
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: eliteScore === 100 ? '#FFA41C' : '#FFFFFF',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              {eliteScore === 100 ? 'MAX INTEREST • RELEASE TO SEND' : 'HOLD TO CHARGE INTEREST'}
            </span>
          </div>

          {/* Liquid progress bar underneath */}
          <div
            style={{
              width: 200,
              height: 5,
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.12)',
              marginTop: 14,
              overflow: 'hidden',
              boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.5)',
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: 999,
                background: 'linear-gradient(90deg, #FFA41C 0%, #FF5A36 50%, #E11D48 100%)',
                boxShadow: '0 0 12px rgba(255, 90, 54, 0.8)',
                transformOrigin: 'left center',
                transform: `scaleX(${eliteScore / 100}) translateZ(0)`,
                willChange: isHoldingElite ? 'transform' : 'auto',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
