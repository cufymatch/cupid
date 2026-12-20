'use client';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase, isProfileComplete, isMaleGender, isPlanExpired, clearClientSessionCache, invalidateUserDataCaches } from '@/lib/supabase';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Camera, X, Mail, Phone, Lock, User, GraduationCap, MapPin, Briefcase, Heart, Check, HelpCircle, ChevronUp, ChevronDown, Calendar, MessageSquare, Activity, AlertTriangle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import ImageCropper from '@/components/ImageCropper';
import { fetchAppConfig } from '@/lib/config';
import QuestionPhotoBackground from '@/components/QuestionPhotoBackground';
import ThemeColor from '@/components/ThemeColor';
import VoicePromptRecorder from '@/components/VoicePromptRecorder';
import VoicePromptPlayer from '@/components/VoicePromptPlayer';
import SmoothImage from '@/components/SmoothImage';
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from 'framer-motion';

// ─────────────────────────────────────────────────────────────────────────────
// Audio Tick Sound (Web Audio API)
// ─────────────────────────────────────────────────────────────────────────────
let audioCtx: AudioContext | null = null;

function playTickSound() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1000, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.03);

    gain.gain.setValueAtTime(0.012, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.03);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.03);
  } catch (e) {
    // Fail silently
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Instagram Icon Component (Custom inline SVG to resolve compilation error)
// ─────────────────────────────────────────────────────────────────────────────
function InstagramIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DrumWheelPicker — Hinge-style slot-machine age picker
// ─────────────────────────────────────────────────────────────────────────────
function GoogleIcon({ size = 19 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function DrumWheelPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ITEM_H = 48; // px per item
  const VISIBLE = 5;  // items visible in viewport
  const ages = useMemo(() => Array.from({ length: 43 }, (_, i) => i + 18), []);

  const selectedIdx = useMemo(() => {
    const n = parseInt(value);
    const idx = ages.indexOf(n);
    return idx >= 0 ? idx : 7; // default to 25
  }, [value, ages]);

  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startY, setStartY] = useState(0);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [snapIdx, setSnapIdx] = useState(selectedIdx);
  const animRef = useRef<any>(null);

  // Sync external value → internal state
  useEffect(() => {
    const n = parseInt(value);
    const idx = ages.indexOf(n);
    if (idx >= 0 && idx !== snapIdx) setSnapIdx(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const getTranslateY = (idx: number) => -(idx * ITEM_H) + (ITEM_H * Math.floor(VISIBLE / 2));

  // Animate to target index
  const snapTo = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(ages.length - 1, idx));
    setSnapIdx(prev => {
      if (clamped !== prev) {
        playTickSound();
        return clamped;
      }
      return prev;
    });
    setCurrentOffset(getTranslateY(clamped));
    onChange(String(ages[clamped]));
  }, [ages, onChange]);

  useEffect(() => {
    setCurrentOffset(getTranslateY(snapIdx));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep currentOffset and snapTo in refs to prevent stale closures in vanilla touch event handlers
  const currentOffsetRef = useRef(currentOffset);
  useEffect(() => {
    currentOffsetRef.current = currentOffset;
  }, [currentOffset]);

  const snapToRef = useRef(snapTo);
  useEffect(() => {
    snapToRef.current = snapTo;
  }, [snapTo]);

  // Handle touch events manually to prevent browser scroll gestures on mobile devices
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let startTouchY = 0;
    let startOffset = 0;
    let localIsDragging = false;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      localIsDragging = true;
      setIsDragging(true);
      startTouchY = e.touches[0].clientY;
      startOffset = currentOffsetRef.current;

      if (animRef.current) cancelAnimationFrame(animRef.current);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!localIsDragging) return;

      // Prevent browser scroll / pull-to-refresh while dragging the age wheel
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();

      const touch = e.touches[0];
      const deltaY = touch.clientY - startTouchY;
      const raw = startOffset + deltaY;

      const minT = getTranslateY(ages.length - 1);
      const maxT = getTranslateY(0);
      // Rubber-band resistance at extremes
      const clamped = Math.max(minT - 40, Math.min(maxT + 40, raw));

      setCurrentOffset(clamped);
      currentOffsetRef.current = clamped; // immediate update for touchend sync

      const activeIdx = Math.round((getTranslateY(0) - clamped) / ITEM_H);
      const clampedIdx = Math.max(0, Math.min(ages.length - 1, activeIdx));
      setSnapIdx(prev => {
        if (clampedIdx !== prev) {
          playTickSound();
          return clampedIdx;
        }
        return prev;
      });
    };

    const handleTouchEnd = () => {
      if (!localIsDragging) return;
      localIsDragging = false;
      setIsDragging(false);

      const rawIdx = Math.round((getTranslateY(0) - currentOffsetRef.current) / ITEM_H);
      snapToRef.current(rawIdx);
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    container.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [ages]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return; // Handled by touch events
    setIsDragging(true);
    setStartY(e.clientY - currentOffset);
    if (animRef.current) cancelAnimationFrame(animRef.current);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return; // Handled by touch events
    if (!isDragging) return;
    const raw = e.clientY - startY;
    const minT = getTranslateY(ages.length - 1);
    const maxT = getTranslateY(0);
    // Rubber-band resistance at extremes
    const clamped = Math.max(minT - 40, Math.min(maxT + 40, raw));
    setCurrentOffset(clamped);

    const activeIdx = Math.round((getTranslateY(0) - clamped) / ITEM_H);
    const clampedIdx = Math.max(0, Math.min(ages.length - 1, activeIdx));
    setSnapIdx(prev => {
      if (clampedIdx !== prev) {
        playTickSound();
        return clampedIdx;
      }
      return prev;
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return; // Handled by touch events
    if (!isDragging) return;
    setIsDragging(false);
    // Snap to nearest
    const rawIdx = Math.round((getTranslateY(0) - currentOffset) / ITEM_H);
    snapTo(rawIdx);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 1 : -1;
    snapTo(snapIdx + delta);
  };

  const visibleHeight = ITEM_H * VISIBLE;

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        style={{ height: visibleHeight, overflow: 'hidden', position: 'relative', userSelect: 'none', cursor: isDragging ? 'grabbing' : 'grab', width: '100%', touchAction: 'none', overscrollBehavior: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        ref={containerRef}
        className="rounded-2xl bg-white/30 border border-black/5 relative select-none"
      >
        {/* Top & bottom fade masks */}
        <div className="absolute inset-0 pointer-events-none z-10" style={{
          background: 'linear-gradient(to bottom, rgba(252,251,247,0.92) 0%, rgba(252,251,247,0) 30%, rgba(252,251,247,0) 70%, rgba(252,251,247,0.92) 100%)'
        }} />

        {/* Center selection highlight rail */}
        <div
          className="absolute left-0 right-0 pointer-events-none z-10"
          style={{
            top: ITEM_H * Math.floor(VISIBLE / 2),
            height: ITEM_H,
            background: 'linear-gradient(135deg, rgba(255,106,57,0.10) 0%, rgba(255,90,38,0.14) 100%)',
            borderTop: '1.5px solid rgba(255,106,57,0.25)',
            borderBottom: '1.5px solid rgba(255,106,57,0.25)',
          }}
        />

        {/* Scrolling list */}
        <div
          style={{
            transform: `translateY(${currentOffset}px)`,
            transition: isDragging ? 'none' : 'transform 0.32s cubic-bezier(0.34,1.56,0.64,1)',
            willChange: 'transform',
          }}
        >
          {ages.map((age, idx) => {
            const distFromCenter = idx - snapIdx;
            const scale = Math.max(0.78, 1 - Math.abs(distFromCenter) * 0.09);
            const opacity = Math.max(0.2, 1 - Math.abs(distFromCenter) * 0.3);
            return (
              <div
                key={age}
                onClick={() => snapTo(idx)}
                style={{
                  height: ITEM_H,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `scale(${scale})`,
                  opacity,
                  transition: isDragging ? 'none' : 'transform 0.25s, opacity 0.25s',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    fontSize: idx === snapIdx ? 28 : 18,
                    fontWeight: idx === snapIdx ? 800 : 600,
                    color: idx === snapIdx ? '#FF6A39' : '#1C1917',
                    fontFamily: `'Plus Jakarta Sans', sans-serif`,
                    transition: 'font-size 0.2s, color 0.2s',
                    letterSpacing: idx === snapIdx ? '-0.02em' : '0',
                  }}
                >
                  {age}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Stepper buttons */}
      <div className="flex items-center gap-3 mt-1">
        <button
          type="button"
          onClick={() => snapTo(snapIdx - 1)}
          className="w-8 h-8 rounded-full bg-white border border-black/10 flex items-center justify-center text-[#1C1917]/60 hover:border-[#FF6A39]/40 hover:text-[#FF6A39] transition-all duration-200"
        >
          <ChevronUp size={14} />
        </button>
        <span className="text-xs font-bold text-[#1C1917]/40 uppercase tracking-widest">Scroll or drag</span>
        <button
          type="button"
          onClick={() => snapTo(snapIdx + 1)}
          className="w-8 h-8 rounded-full bg-white border border-black/10 flex items-center justify-center text-[#1C1917]/60 hover:border-[#FF6A39]/40 hover:text-[#FF6A39] transition-all duration-200"
        >
          <ChevronDown size={14} />
        </button>
      </div>
    </div>
  );
}

const INTERESTS = ['Coffee dates', 'Hiking', 'Travel', 'Music', 'Movies', 'Cooking', 'Reading', 'Gym', 'Art', 'Photography', 'Dancing', 'Gaming', 'Yoga', 'Food', 'Cricket', 'Netflix', 'Pets', 'Beaches', 'Mountains', 'Startups'];

const INTEREST_CATEGORIES = [
  {
    name: 'Active & Outdoors',
    interests: ['Hiking', 'Gym', 'Yoga', 'Cricket', 'Mountains', 'Beaches', 'Travel']
  },
  {
    name: 'Creativity & Arts',
    interests: ['Art', 'Photography', 'Dancing', 'Music', 'Reading']
  },
  {
    name: 'Lifestyle & Hobbies',
    interests: ['Coffee dates', 'Movies', 'Cooking', 'Gaming', 'Food', 'Netflix', 'Pets', 'Startups']
  }
];

const PROMPTS_LIST = [
  "My love language is...",
  "A perfect Sunday looks like...",
  "I get excited about...",
  "My friends would describe me as...",
  "The way to my heart is...",
  "My biggest green flag is...",
  "I'm looking for someone who...",
  "Unpopular opinion I hold:",
  "We'll get along if...",
  "My most irrational fear is...",
];

const GOAL_ICONS: Record<string, string> = {
  'Something Serious': '',
  'Open to Dating': '',
  'Life Partner': '',
  'Marriage': '',
  'Friends First': ''
};

const LIFESTYLE_EMOJIS: Record<string, string> = {
  'zodiac': 'Zodiac',
  'religion': 'Religion',
  'drinking': 'Drinking',
  'smoking': 'Smoking',
  'diet': 'Diet',
  'pets': 'Pets',
  'political_views': 'Politics'
};

const LOVE_LANGUAGES = [
  'Words of Affirmation',
  'Quality Time',
  'Physical Touch',
  'Acts of Service',
  'Receiving Gifts'
];

const COMMUNICATION_STYLES = [
  'Constant Texter',
  'Phone Calls Lover',
  'Better In Person',
  'Memes & Reels Only'
];

const IDEAL_DATES = [
  'Coffee & bookstore walk',
  'Late-night drive & street food',
  'Sunset picnic & music',
  'Casual drinks & deep talks',
  'Cozy home cooking session',
  'Live gig or comedy show'
];

const WEEKEND_RHYTHMS = [
  'Early Bird Explorer',
  'Night Owl & Party',
  'Cozy Homebody',
  'Spontaneous Trips'
];

interface SelectOption {
  value: string;
  label: string;
}

function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Select option',
}: {
  value: string;
  onChange: (val: string) => void;
  options: (string | SelectOption)[];
  placeholder?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  // Compute position synchronously — called before opening so style is correct on first render
  const computePosition = useCallback((): React.CSSProperties => {
    if (!buttonRef.current) return {};
    const rect = buttonRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const dropdownHeight = Math.min(240, options.length * 44 + 12);
    const showAbove = spaceBelow < dropdownHeight + 8 && rect.top > dropdownHeight;
    return {
      position: 'fixed',
      left: rect.left,
      width: rect.width,
      zIndex: 99999,
      ...(showAbove
        ? { bottom: window.innerHeight - rect.top + 4 }
        : { top: rect.bottom + 4 }),
    };
  }, [options.length]);

  const handleToggle = () => {
    if (!isOpen) {
      // Calculate position BEFORE opening so dropdown renders in right spot immediately
      setDropdownStyle(computePosition());
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleClose = (e: MouseEvent) => {
      if (
        buttonRef.current && !buttonRef.current.contains(e.target as Node) &&
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    let rafId: number | null = null;
    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!buttonRef.current) return;
        setDropdownStyle(computePosition());
      });
    };
    document.addEventListener('mousedown', handleClose);
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', handleClose);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isOpen, computePosition]);

  const parsedOptions = options.map(opt =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );

  const selectedOpt = parsedOptions.find(o => o.value === value);
  const displayLabel = selectedOpt ? selectedOpt.label : placeholder;

  const dropdown = isOpen && mounted ? createPortal(
    <div
      ref={dropdownRef}
      style={dropdownStyle}
      className="bg-white border border-[#1C1917]/10 rounded-2xl shadow-2xl max-h-60 overflow-y-auto"
    >
      <div className="py-1.5">
        {parsedOptions.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onChange(opt.value);
              setIsOpen(false);
            }}
            className={`w-full text-left px-4 py-3 text-xs font-bold transition-colors ${value === opt.value
              ? 'bg-[#FF6A39]/10 text-[#FF6A39]'
              : 'text-[#1C1917]/80 hover:bg-[#1C1917]/5'
              }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <div className="relative w-full">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className={`w-full flex items-center justify-between text-left h-[58px] px-5 border-2 rounded-2xl transition-all duration-200 text-base sm:text-lg font-bold ${isOpen
          ? 'bg-white border-[#FF6A39] shadow-[0_0_0_4px_rgba(255,106,57,0.15)]'
          : 'bg-white/90 border-black/10 hover:border-[#FF6A39]/40 hover:bg-white shadow-xs'
          }`}
      >
        <span className={value ? 'text-[#1C1917]' : 'text-[#1C1917]/35'}>
          {displayLabel}
        </span>
        <svg
          className={`w-4 h-4 transition-transform duration-300 ${isOpen ? 'rotate-180 text-[#FF6A39]' : 'text-[#1C1917]/40'}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {dropdown}
    </div>
  );
}

const STEPS = [
  'Contact',
  'Password',
  'Your Name',
  'Your Age',
  'Gender',
  'Location',
  'About You',
  'Vitals',
  'Work & Study',
  'Instagram',
  'Looking For',
  'Love Style',
  'Date Vibe',
  'Lifestyle',
  'Interests',
  'Prompts',
  'Voice Prompt',
  'Photos',
  'Preview'
];

const ONBOARDING_DRAFT_KEY = 'cupid_onboarding_draft_v1';

const parseMultiValue = (val: string | undefined | null): string[] => {
  if (!val || typeof val !== 'string') return [];
  return val
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
};

const toggleMultiValue = (current: string | undefined | null, option: string): string => {
  const list = parseMultiValue(current);
  const exists = list.includes(option);
  const next = exists ? list.filter(item => item !== option) : [...list, option];
  return next.join(', ');
};

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [signupEmailOrPhone, setSignupEmailOrPhone] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [isOAuthUser, setIsOAuthUser] = useState(false);
  const [oauthUserId, setOauthUserId] = useState('');
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [existingAccountNotice, setExistingAccountNotice] = useState<string | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const availabilityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCheckedKeyRef = useRef<string>('');

  const verifyUniqueContact = useCallback(
    async (emailVal: string, phoneVal: string, excludeId?: string): Promise<{ exists: boolean; isArchived: boolean; matchedBy?: 'email' | 'phone' | null }> => {
      const cleanEmail = (emailVal || '').trim().toLowerCase();
      const digits = (phoneVal || '').replace(/\D/g, '');
      const cleanPhone = digits.length >= 10 ? digits.slice(-10) : '';
      if (!cleanEmail && !cleanPhone) return { exists: false, isArchived: false, matchedBy: null };
      try {
        const res = await fetch('/api/check-archived-signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            phone: cleanPhone,
            checkOnly: true,
            excludeUserId: excludeId ?? oauthUserId,
          }),
        });
        if (!res.ok) return { exists: false, isArchived: false, matchedBy: null };
        const data = await res.json();
        return {
          exists: Boolean(data.exists),
          isArchived: Boolean(data.isArchived),
          matchedBy: data.matchedBy || null,
        };
      } catch {
        return { exists: false, isArchived: false, matchedBy: null };
      }
    },
    [oauthUserId]
  );

  const scheduleBlurUniquenessCheck = useCallback(
    (emailVal: string, phoneVal: string) => {
      if (availabilityTimerRef.current) clearTimeout(availabilityTimerRef.current);
      const cleanEmail = (emailVal || '').trim().toLowerCase();
      const digits = (phoneVal || '').replace(/\D/g, '');
      const validEmail = cleanEmail.includes('@') && cleanEmail.includes('.');
      const validPhone = digits.length >= 10;
      if (!validEmail && !validPhone) {
        setExistingAccountNotice(null);
        return;
      }
      const cacheKey = `${validEmail ? cleanEmail : ''}|${validPhone ? digits.slice(-10) : ''}`;
      availabilityTimerRef.current = setTimeout(async () => {
        setCheckingAvailability(true);
        const result = await verifyUniqueContact(validEmail ? cleanEmail : '', validPhone ? digits : '');
        lastCheckedKeyRef.current = cacheKey;
        setCheckingAvailability(false);
        if (result.exists && !result.isArchived) {
          setExistingAccountNotice('This account already exists. Please log in.');
        } else {
          setExistingAccountNotice(null);
        }
      }, 320);
    },
    [verifyUniqueContact]
  );

  const handleGoogleSignIn = async () => {
    try {
      setGoogleLoading(true);
      try {
        clearClientSessionCache();
        await supabase.auth.signOut({ scope: 'local' });
      } catch { }
      const redirectOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://cupidswipe.in';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${redirectOrigin}/auth/callback?from=signup`,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account'
          }
        }
      });
      if (error) throw error;
    } catch (err: any) {
      console.error('Google sign-in error:', err);
      toast.error(err.message || 'Google sign-in failed. Please check Supabase Google provider configuration.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const [direction, setDirection] = useState(1);
  const [loading, setLoading] = useState(false);
  const [prices, setPrices] = useState({ malePrice: 99, femalePrice: 0 });
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const signupShellRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const draftHydratedRef = useRef(false);

  const handleSignupFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement | null;
    const tag = el?.tagName;
    if (!el || (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT')) return;
    if (lastFocusedRef.current === el) return;
    lastFocusedRef.current = el;
    window.requestAnimationFrame(() => {
      if (document.activeElement === el) {
        try {
          el.scrollIntoView({ block: 'nearest' });
        } catch {}
      }
    });
  };

  const handleSignupBlurCapture = () => {
    window.setTimeout(() => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
        lastFocusedRef.current = null;
      }
    }, 50);
  };

  useEffect(() => {
    if (step === 18 && previewScrollRef.current) {
      previewScrollRef.current.scrollTop = 0;
    }
  }, [step]);

  useEffect(() => {
    fetchAppConfig().then(setPrices);

    const checkExistingUser = async () => {
      let didRedirect = false;
      try {
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          if (params.get('account_exists') === '1') {
            setExistingAccountNotice('This account already exists. Please log in.');
            toast.error('This account already exists. Please log in.');
            window.history.replaceState({}, '', '/signup');
          }
        }
        let user = null;
        try {
          const { data: { session } } = await supabase.auth.getSession();
          user = session?.user ?? null;
        } catch { }
        if (!user) {
          const { data: { user: u } } = await supabase.auth.getUser();
          user = u ?? null;
        }
        if (user) {
          const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
          if (profile && isProfileComplete(profile)) {
            if (isPlanExpired(profile)) {
              invalidateUserDataCaches();
              didRedirect = true;
              router.replace('/payment');
              return;
            }
            if (profile.status === 'approved') {
              didRedirect = true;
              router.replace('/browse');
              return;
            }
            if (profile.status === 'pending') {
              if (isMaleGender(profile.gender) && !profile.payment_screenshot) {
                didRedirect = true;
                router.replace('/payment');
                return;
              }
              didRedirect = true;
              router.replace('/pending');
              return;
            }
            if (profile.status === 'rejected') {
              const emailPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_email')?.answer || user.email || '';
              const phonePrompt = profile.prompts?.find((p: any) => p.question === '_metadata_phone')?.answer || '';
              const interestPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_interested_in')?.answer || 'everyone';
              const collegePrompt = profile.prompts?.find((p: any) => p.question === '_metadata_college')?.answer || '';
              const instagramPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_instagram')?.answer || '';
              const loveLangPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_love_language')?.answer || '';
              const commStylePrompt = profile.prompts?.find((p: any) => p.question === '_metadata_communication_style')?.answer || '';
              const idealDatePrompt = profile.prompts?.find((p: any) => p.question === '_metadata_ideal_date')?.answer || '';
              const weekendPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_weekend_rhythm')?.answer || '';
              const voiceUrlPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_voice_url')?.answer || '';
              const voiceQPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_voice_prompt')?.answer || '';
              const voiceDurPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_voice_duration')?.answer || '';

              const standardPrompts = profile.prompts?.filter((p: any) => !p.question.startsWith('_metadata_')) || [];
              const promptsState = [
                { question: standardPrompts[0]?.question || PROMPTS_LIST[0], answer: standardPrompts[0]?.answer || '' },
                { question: standardPrompts[1]?.question || PROMPTS_LIST[1], answer: standardPrompts[1]?.answer || '' },
                { question: standardPrompts[2]?.question || PROMPTS_LIST[2], answer: standardPrompts[2]?.answer || '' },
              ];

              if (voiceUrlPrompt) {
                setVoiceData({
                  blob: null,
                  question: voiceQPrompt || 'Voice prompt',
                  duration: voiceDurPrompt || '0:15',
                  url: voiceUrlPrompt
                });
              }

              setForm(p => ({
                ...p,
                email: emailPrompt,
                phone: phonePrompt,
                full_name: profile.full_name || '',
                age: String(profile.age || ''),
                gender: profile.gender || '',
                interested_in: interestPrompt,
                city: profile.city || '',
                bio: profile.bio || '',
                height: profile.height || '',
                occupation: profile.occupation || '',
                education: profile.education || '',
                religion: profile.religion || '',
                drinking: profile.drinking || '',
                smoking: profile.smoking || '',
                diet: profile.diet || '',
                zodiac: profile.zodiac || '',
                pets: profile.pets || '',
                political_views: profile.political_views || '',
                looking_for: profile.looking_for || '',
                mother_tongue: profile.mother_tongue || '',
                love_language: loveLangPrompt,
                communication_style: commStylePrompt,
                ideal_date: idealDatePrompt,
                weekend_rhythm: weekendPrompt,
                interests: profile.interests || [],
                prompts: promptsState,
                photos: profile.photos || [],
                college_name: collegePrompt,
                instagram_id: instagramPrompt
              }));

              setStep(0);
            }
          } else {
            // New Google/OAuth user OR incomplete trigger skeleton row: prefill email & full name and start cleanly on Step 0 (phone)
            setIsOAuthUser(true);
            setOauthUserId(user.id);
            const googleName = profile?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || '';
            const googleEmail = profile?.email || user.email || '';
            const existingPhone = profile?.phone || '';
            setForm(p => ({
              ...p,
              full_name: googleName || p.full_name,
              email: googleEmail || p.email,
              phone: existingPhone || p.phone,
            }));
            if (googleEmail) setSignupEmailOrPhone(googleEmail);
            setStep(0);
          }
        }
      } catch { } finally {
        if (!didRedirect) {
          setCheckingExisting(false);
        }
      }
    };
    checkExistingUser();
  }, [router]);

  // Instant scroll-to-top (and reset any horizontal offset) on step change inside the single onboarding scroller
  useEffect(() => {
    if (signupShellRef.current) {
      signupShellRef.current.scrollTop = 0;
      signupShellRef.current.scrollLeft = 0;
    }
  }, [step]);

  const isFormMale = () => {
    const g = form.gender || '';
    const lower = g.toLowerCase();
    return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
  };
  const getMyPrice = () => {
    // Females are 100% free for lifetime
    return isFormMale() ? prices.malePrice : 0;
  };

  const [cropQueue, setCropQueue] = useState<File[]>([]);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [cropBatchTotal, setCropBatchTotal] = useState<number>(0);
  const cropHandledRef = useRef<boolean>(false);
  const filePreviewUrlsRef = useRef<Map<File, string>>(new Map());

  const currentCropFile = cropQueue[0] || null;

  const getFileIdentity = (file: File) =>
    file.size > 0 && file.lastModified > 0 ? `${file.name}|${file.size}|${file.lastModified}` : '';

  const getPhotoPreviewUrl = useCallback((item: File | string | undefined | null): string | null => {
    if (!item) return null;
    if (typeof item === 'string') return item;
    const cached = filePreviewUrlsRef.current.get(item);
    if (cached) return cached;
    const url = URL.createObjectURL(item);
    filePreviewUrlsRef.current.set(item, url);
    return url;
  }, []);

  useEffect(() => {
    return () => {
      filePreviewUrlsRef.current.forEach((url) => {
        try { URL.revokeObjectURL(url); } catch {}
      });
      filePreviewUrlsRef.current.clear();
    };
  }, []);

  const downscaleFileIfLarge = async (file: File): Promise<File> => {
    try {
      if (typeof createImageBitmap !== 'function') return file;
      const bitmap = await createImageBitmap(file);
      const maxDim = 1600;
      if (bitmap.width <= maxDim && bitmap.height <= maxDim) {
        bitmap.close();
        return file;
      }
      const ratio = Math.min(maxDim / bitmap.width, maxDim / bitmap.height);
      const targetW = Math.max(1, Math.round(bitmap.width * ratio));
      const targetH = Math.max(1, Math.round(bitmap.height * ratio));
      let blob: Blob | null = null;
      if (typeof OffscreenCanvas !== 'undefined') {
        const off = new OffscreenCanvas(targetW, targetH);
        const offCtx = off.getContext('2d');
        if (offCtx) {
          offCtx.drawImage(bitmap, 0, 0, targetW, targetH);
          blob = await off.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
        }
      }
      if (!blob) {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0, targetW, targetH);
          blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
        }
      }
      bitmap.close();
      if (!blob) return file;
      return new File([blob], file.name.replace(/\.[^/.]+$/, '') + '.jpg', {
        type: 'image/jpeg',
        lastModified: file.lastModified,
      });
    } catch {
      return file;
    }
  };

  const [voiceData, setVoiceData] = useState<{
    blob: Blob | File | null;
    question: string;
    duration: string;
    url?: string;
  } | null>(null);

  const [form, setForm] = useState({
    email: '', password: '', confirmPassword: '', phone: '',
    full_name: '', age: '', gender: '', interested_in: 'everyone', city: '', bio: '',
    height: '', occupation: '', education: '',
    religion: '', drinking: '', smoking: '', diet: '',
    zodiac: '', pets: '', political_views: '',
    looking_for: '', mother_tongue: '',
    love_language: '',
    communication_style: '',
    ideal_date: '',
    weekend_rhythm: '',
    interests: [] as string[],
    prompts: [
      { question: PROMPTS_LIST[0], answer: '' },
      { question: PROMPTS_LIST[1], answer: '' },
      { question: PROMPTS_LIST[2], answer: '' },
    ],
    photos: [] as (File | string)[],
    college_name: '',
    instagram_id: '',
    referral_code: '',
  });

  // Restore saved onboarding draft on mount (never stores passwords or File objects)
  useEffect(() => {
    if (checkingExisting || draftHydratedRef.current || typeof window === 'undefined') return;
    draftHydratedRef.current = true;
    try {
      const raw = window.localStorage.getItem(ONBOARDING_DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return;
      if (saved.form && typeof saved.form === 'object') {
        const persistedPhotos = Array.isArray(saved.form.photos)
          ? saved.form.photos.filter((item: unknown): item is string => typeof item === 'string' && item.startsWith('http'))
          : [];
        setForm(prev => ({
          ...prev,
          ...saved.form,
          // Keep freshly hydrated OAuth email/name when present
          email: prev.email || saved.form.email || '',
          full_name: prev.full_name || saved.form.full_name || '',
          phone: prev.phone || saved.form.phone || '',
          password: '',
          confirmPassword: '',
          photos: prev.photos.length > 0 ? prev.photos : persistedPhotos,
        }));
      }
      if (saved.voiceData && typeof saved.voiceData?.url === 'string' && saved.voiceData.url.startsWith('http')) {
        setVoiceData(prev => prev || {
          blob: null,
          question: saved.voiceData.question || 'Voice prompt',
          duration: saved.voiceData.duration || '0:15',
          url: saved.voiceData.url,
        });
      }
      if (typeof saved.step === 'number' && saved.step >= 0 && saved.step < STEPS.length) {
        const safeStep = isOAuthUser && saved.step === 1 ? 2 : saved.step;
        setStep(prev => (prev === 0 && safeStep > 0 ? safeStep : prev));
      }
    } catch {}
  }, [checkingExisting, isOAuthUser]);

  // Persist onboarding progress debounced (uploaded photo URLs only, zero File/password data)
  useEffect(() => {
    if (checkingExisting || !draftHydratedRef.current || typeof window === 'undefined') return;
    const timer = window.setTimeout(() => {
      try {
        const { password: _p, confirmPassword: _cp, photos, ...restForm } = form;
        const urlPhotos = photos.filter((item): item is string => typeof item === 'string' && item.startsWith('http'));
        const payload = {
          step,
          form: { ...restForm, photos: urlPhotos },
          voiceData: voiceData?.url && voiceData.url.startsWith('http')
            ? { url: voiceData.url, question: voiceData.question, duration: voiceData.duration }
            : null,
          updatedAt: Date.now(),
        };
        window.localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(payload));
      } catch {}
    }, 300);
    return () => window.clearTimeout(timer);
  }, [checkingExisting, step, form, voiceData]);

  const [logoClickCount, setLogoClickCount] = useState(0);
  const handleLogoClick = () => {
    setLogoClickCount(prev => {
      const next = prev + 1;
      if (next >= 3) {
        router.push('/agent/login');
        return 0;
      }
      return next;
    });
  };

  useEffect(() => {
    if (logoClickCount > 0) {
      const timer = setTimeout(() => {
        if (logoClickCount === 1) {
          router.push('/');
        }
        setLogoClickCount(0);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [logoClickCount, router]);

  const set = (key: string, val: any) => setForm(p => ({ ...p, [key]: val }));

  const toggleInterest = (i: string) => {
    const arr = form.interests.includes(i)
      ? form.interests.filter(x => x !== i)
      : form.interests.length < 10 ? [...form.interests, i] : form.interests;
    set('interests', arr);
  };

  const handlePhotoAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const maxRemaining = Math.max(0, 6 - form.photos.length - cropQueue.length);
    if (maxRemaining === 0) {
      toast.error('Maximum 6 photos allowed.');
      return;
    }

    const existingKeys = new Set<string>();
    form.photos.forEach((item) => {
      if (typeof item !== 'string') {
        const k = getFileIdentity(item);
        if (k) existingKeys.add(k);
      }
    });
    cropQueue.forEach((f) => {
      const k = getFileIdentity(f);
      if (k) existingKeys.add(k);
    });

    const uniqueFiles: File[] = [];
    for (const f of files) {
      const id = getFileIdentity(f);
      if (id && existingKeys.has(id)) continue;
      if (id) existingKeys.add(id);
      uniqueFiles.push(f);
      if (uniqueFiles.length >= maxRemaining) break;
    }

    if (uniqueFiles.length === 0) {
      toast('Those photos are already added.');
      return;
    }

    if (files.length > maxRemaining) {
      toast(`Only ${maxRemaining} more photo${maxRemaining === 1 ? '' : 's'} can be added (max 6).`);
    }

    setCropBatchTotal(prev => (cropQueue.length === 0 ? uniqueFiles.length : prev + uniqueFiles.length));
    setCropQueue(prev => [...prev, ...uniqueFiles]);
    if (signupShellRef.current && signupShellRef.current.scrollLeft !== 0) {
      signupShellRef.current.scrollLeft = 0;
    }
  };

  useEffect(() => {
    if (!currentCropFile) {
      setCropImageSrc(null);
      return;
    }
    cropHandledRef.current = false;
    const url = URL.createObjectURL(currentCropFile);
    setCropImageSrc(url);
    return () => {
      try { URL.revokeObjectURL(url); } catch {}
    };
  }, [currentCropFile]);

  const advanceCropQueue = () => {
    setCropQueue(prev => {
      const next = prev.slice(1);
      if (next.length === 0) setCropBatchTotal(0);
      return next;
    });
  };

  const handleCropComplete = (croppedFile: File) => {
    if (cropHandledRef.current) return;
    cropHandledRef.current = true;
    const incomingId = getFileIdentity(croppedFile);
    setForm(p => {
      const dup = incomingId && p.photos.some(item => typeof item !== 'string' && getFileIdentity(item) === incomingId);
      if (dup) return p;
      const photos = [...p.photos, croppedFile].slice(0, 6);
      return { ...p, photos };
    });
    advanceCropQueue();
  };

  const handleCropSkip = async () => {
    if (cropHandledRef.current || !currentCropFile) return;
    cropHandledRef.current = true;
    const fileToAdd = currentCropFile;
    advanceCropQueue();
    const prepared = await downscaleFileIfLarge(fileToAdd);
    const incomingId = getFileIdentity(prepared);
    setForm(p => {
      const dup = incomingId && p.photos.some(item => typeof item !== 'string' && getFileIdentity(item) === incomingId);
      if (dup) return p;
      const photos = [...p.photos, prepared].slice(0, 6);
      return { ...p, photos };
    });
  };

  const handleCropCancel = () => {
    advanceCropQueue();
  };

  const removePhoto = (idx: number) => {
    setForm(p => ({
      ...p,
      photos: p.photos.filter((_, i) => i !== idx)
    }));
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      let uid: string | undefined = undefined;
      const { data: { user: currentUser } } = await supabase.auth.getUser();

      // Always verify email/phone uniqueness against existing accounts (for both Google & standard signup)
      const uniqueCheck = await verifyUniqueContact(form.email, form.phone, currentUser?.id || '');
      if (uniqueCheck.exists && !uniqueCheck.isArchived) {
        const msg = 'This account already exists. Please log in.';
        setExistingAccountNotice(msg);
        setStep(0);
        throw new Error(msg);
      }

      if (currentUser) {
        const { data: existingCurrentProfile } = await supabase
          .from('profiles')
          .select('id, status, age, gender, photos')
          .eq('id', currentUser.id)
          .maybeSingle();
        if (
          existingCurrentProfile &&
          isProfileComplete(existingCurrentProfile) &&
          existingCurrentProfile.status !== 'rejected' &&
          existingCurrentProfile.status !== 'archived'
        ) {
          const msg = 'This account already exists. Please log in.';
          setExistingAccountNotice(msg);
          setStep(0);
          throw new Error(msg);
        }
        uid = currentUser.id;
      } else {
        const checkRes = await fetch('/api/check-archived-signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.email, phone: form.phone, password: form.password })
        });
        const checkData = await checkRes.json();
        if (checkRes.status >= 400) {
          throw new Error(checkData.error || 'Server validation failed');
        }

        if (checkData.exists) {
          if (checkData.isArchived) {
            const { data: logData, error: logError } = await supabase.auth.signInWithPassword({
              email: form.email,
              password: form.password,
            });
            if (logError) {
              throw new Error('Failed to re-authenticate deleted account. Please check your previous password.');
            }
            uid = logData.user!.id;
          } else {
            // SECURITY: Signup must NEVER sign a user into an existing active/pending account
            const msg = 'This account already exists. Please log in.';
            setExistingAccountNotice(msg);
            setStep(0);
            throw new Error(msg);
          }
        } else {
          const { data: authData, error: authError } = await supabase.auth.signUp({
            email: form.email, password: form.password,
          });

          if (authError) {
            if (
              authError.message.toLowerCase().includes('already') ||
              authError.status === 422 ||
              authError.message.toLowerCase().includes('conflict')
            ) {
              const msg = 'This account already exists. Please log in.';
              setExistingAccountNotice(msg);
              setStep(0);
              throw new Error(msg);
            }
            throw authError;
          }

          // Supabase returns empty identities array for already-registered emails when enumeration protection is active
          if (authData.user && Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
            const msg = 'This account already exists. Please log in.';
            setExistingAccountNotice(msg);
            setStep(0);
            throw new Error(msg);
          }

          uid = authData.user?.id;
        }
      }

      if (!uid) throw new Error('Failed to retrieve user identifier.');

      const uploadedUrls: string[] = [];
      for (const item of form.photos) {
        if (typeof item === 'string') {
          uploadedUrls.push(item);
        } else {
          const ext = item.name.split('.').pop();
          const path = `${uid}/${Date.now()}.${ext}`;
          const { error: upErr } = await supabase.storage.from('profile-photos').upload(path, item, { cacheControl: '31536000', upsert: false });
          if (upErr) throw upErr;
          const { data: urlData } = supabase.storage.from('profile-photos').getPublicUrl(path);
          uploadedUrls.push(urlData.publicUrl);
        }
      }

      let voicePromptUrl = '';
      if (voiceData?.blob) {
        try {
          const vExt = (voiceData.blob.type && voiceData.blob.type.includes('mp4')) ? 'm4a' : 'webm';
          const vPath = `${uid}/voice_${Date.now()}.${vExt}`;
          const { error: vUpErr } = await supabase.storage.from('profile-photos').upload(vPath, voiceData.blob, { cacheControl: '31536000', upsert: false });
          if (!vUpErr) {
            const { data: vUrlData } = supabase.storage.from('profile-photos').getPublicUrl(vPath);
            voicePromptUrl = vUrlData.publicUrl;
          }
        } catch (vErr) {
          console.warn('Voice upload error:', vErr);
        }
      }

      let hasEmailColumn = false;
      const { error: emailCheckErr } = await supabase.from('profiles').select('email').limit(1);
      if (!emailCheckErr) hasEmailColumn = true;

      let hasPhoneColumn = false;
      const { error: phoneCheckErr } = await supabase.from('profiles').select('phone').limit(1);
      if (!phoneCheckErr) hasPhoneColumn = true;

      let hasInterestedInColumn = false;
      const { error: interestCheckErr } = await supabase.from('profiles').select('interested_in').limit(1);
      if (!interestCheckErr) hasInterestedInColumn = true;

      const profilePayload: any = {
        id: uid,
        full_name: form.full_name,
        age: parseInt(form.age),
        gender: form.gender,
        city: form.city,
        bio: form.bio,
        height: form.height,
        occupation: form.occupation,
        education: form.education,
        religion: form.religion,
        drinking: form.drinking,
        smoking: form.smoking,
        diet: form.diet,
        zodiac: form.zodiac,
        pets: form.pets,
        political_views: form.political_views,
        looking_for: form.looking_for,
        mother_tongue: form.mother_tongue,
        interests: form.interests,
        prompts: [
          ...form.prompts.filter((p: any) => !p.question.startsWith('_metadata_')),
          { question: '_metadata_email', answer: form.email || '' },
          { question: '_metadata_phone', answer: form.phone || '' },
          { question: '_metadata_interested_in', answer: form.interested_in || '' },
          { question: '_metadata_college', answer: (form as any).college_name || '' },
          { question: '_metadata_instagram', answer: (form as any).instagram_id || '' },
          { question: '_metadata_love_language', answer: form.love_language || '' },
          { question: '_metadata_communication_style', answer: form.communication_style || '' },
          { question: '_metadata_ideal_date', answer: form.ideal_date || '' },
          { question: '_metadata_weekend_rhythm', answer: form.weekend_rhythm || '' },
          ...(voicePromptUrl ? [
            { question: '_metadata_voice_url', answer: voicePromptUrl },
            { question: '_metadata_voice_prompt', answer: voiceData?.question || 'Voice prompt' },
            { question: '_metadata_voice_duration', answer: voiceData?.duration || '0:15' }
          ] : (voiceData?.url && typeof voiceData.url === 'string' && voiceData.url.startsWith('http') ? [
            { question: '_metadata_voice_url', answer: voiceData.url },
            { question: '_metadata_voice_prompt', answer: voiceData.question || 'Voice prompt' },
            { question: '_metadata_voice_duration', answer: voiceData.duration || '0:15' }
          ] : []))
        ],
        photos: uploadedUrls,
        status: 'pending',
        referred_by: form.referral_code.trim() || null,
      };

      if (hasEmailColumn) profilePayload.email = form.email;
      if (hasPhoneColumn) profilePayload.phone = form.phone;
      if (hasInterestedInColumn) profilePayload.interested_in = form.interested_in;

      const { error: profErr } = await supabase.from('profiles').upsert(profilePayload);

      if (profErr) {
        console.error('Profile insertion error:', profErr);
        throw new Error(profErr.message);
      }

      if (getMyPrice() > 0) {
        try { window.localStorage.removeItem(ONBOARDING_DRAFT_KEY); } catch {}
        toast.success('Profile created! Choose a subscription plan.');
        router.push('/payment');
      } else {
        try { window.localStorage.removeItem(ONBOARDING_DRAFT_KEY); } catch {}
        toast.success('Profile created! Under review (Free for Women ✨).');
        router.push('/pending');
      }
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleNextStep = async () => {
    // Step 0: Phone & Email validation + uniqueness check
    if (step === 0) {
      const digits = (form.phone || '').replace(/\D/g, '');
      if (digits.length < 10) {
        toast.error('Please enter a valid 10-digit phone number');
        return;
      }
      if (!form.email || !form.email.includes('@') || !form.email.includes('.')) {
        toast.error('Please enter a valid email address');
        return;
      }
      setLoading(true);
      try {
        const result = await verifyUniqueContact(form.email, form.phone);
        if (result.exists && !result.isArchived) {
          setExistingAccountNotice('This account already exists. Please log in.');
          toast.error('This account already exists. Please log in.');
          return;
        }
        setExistingAccountNotice(null);
      } finally {
        setLoading(false);
      }
      if (isOAuthUser) {
        setDirection(1);
        setStep(2);
        return;
      }
    }

    // Step 1: Password & Referral validation
    if (step === 1) {
      if (form.password.length < 6) {
        toast.error('Password must be at least 6 characters');
        return;
      }
      if (form.password !== form.confirmPassword) {
        toast.error('Passwords do not match');
        return;
      }

      if (form.referral_code && form.referral_code.trim()) {
        setLoading(true);
        try {
          const res = await fetch(`/api/validate-referral?code=${encodeURIComponent(form.referral_code.trim())}`);
          const data = await res.json();
          if (!res.ok || !data.valid) {
            toast.error('Invalid Referral Code');
            setLoading(false);
            return;
          }
        } catch (e) {
          // Allow progression if offline / network glitch
        } finally {
          setLoading(false);
        }
      }
    }

    // Step 2: Name validation
    if (step === 2) {
      if (!form.full_name || form.full_name.trim().length < 2) {
        toast.error('Please enter your full name');
        return;
      }
    }

    // Step 5: City validation
    if (step === 5) {
      if (!form.city.trim()) {
        toast.error('Please enter your city');
        return;
      }
    }

    // Step 9: Instagram validation
    if (step === 9) {
      if (!form.instagram_id.trim()) {
        toast.error('Please enter your Instagram handle');
        return;
      }
    }

    // Step 14: Interests validation
    if (step === 14) {
      if (form.interests.length < 3) {
        toast.error('Please select at least 3 interests');
        return;
      }
    }

    // Step 15: Prompts validation
    if (step === 15) {
      const unAnswered = form.prompts.some(p => !p.question || !p.answer.trim());
      if (unAnswered) {
        toast.error('Please complete all 3 prompts');
        return;
      }
    }

    // Step 17: Photos validation
    if (step === 17) {
      if (form.photos.length < 2) {
        toast.error('Please upload at least 2 photos');
        return;
      }
    }

    setDirection(1);
    setStep(s => s + 1);
  };

  const handleSwitchAccount = async () => {
    try {
      window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
      clearClientSessionCache();
      await supabase.auth.signOut({ scope: 'local' });
    } catch { }
    if (typeof window !== 'undefined') {
      window.location.replace('/login');
      return;
    }
    setIsOAuthUser(false);
    setSignupEmailOrPhone('');
    setForm(p => ({ ...p, email: '', full_name: '', phone: '' }));
    setStep(0);
  };

  const handleBackStep = async () => {
    setDirection(-1);
    if (step === 2 && isOAuthUser) {
      setStep(0);
    } else if (step > 0) {
      setStep(s => s - 1);
    } else {
      if (isOAuthUser) {
        try {
          clearClientSessionCache();
          await supabase.auth.signOut({ scope: 'local' });
        } catch { }
        if (typeof window !== 'undefined') {
          window.location.replace('/login');
        } else {
          router.replace('/login');
        }
      } else {
        router.replace('/');
      }
    }
  };

  const canNext = () => {
    if (step === 0) {
      if (existingAccountNotice) return false;
      const digits = (form.phone || '').replace(/\D/g, '');
      return digits.length >= 10 && !!form.email.trim() && form.email.includes('@');
    }
    if (step === 1) return form.password.length >= 6 && form.password === form.confirmPassword;
    if (step === 2) return form.full_name.trim().length >= 2;
    if (step === 3) {
      const ageNum = parseInt(form.age);
      return form.age && !isNaN(ageNum) && ageNum >= 18 && ageNum <= 60;
    }
    if (step === 4) return !!form.gender && !!form.interested_in;
    if (step === 5) return !!form.city.trim();
    if (step === 6) return true; // Bio
    if (step === 7) return true; // Vitals
    if (step === 8) return true; // Work & Study
    if (step === 9) return !!form.instagram_id.trim();
    if (step === 10) return !!form.looking_for;
    if (step === 11) return true; // Love Style
    if (step === 12) return true; // Date Vibe
    if (step === 13) return true; // Lifestyle
    if (step === 14) return form.interests.length >= 3;
    if (step === 15) return form.prompts.every(p => p.question && p.answer.trim().length > 0);
    if (step === 16) return true; // Voice Prompt (optional)
    if (step === 17) return form.photos.length >= 2;
    if (step === 18) return true; // Preview
    return false;
  };

  if (checkingExisting) {
    return <div className="h-[100dvh] bg-[#FCFBF7]" />;
  }

  return (
    <div className="onboarding-shell select-none bg-[#FCFAF6] relative">
      <ThemeColor color="#FAF5EE" />

      {/* Unified locked background (stable during keyboard open & step transitions) */}
      <QuestionPhotoBackground currentStep={step} />

      {/* Main Container — Header pinned, content scrolls, footer pinned */}
      <div className="relative z-10 w-full max-w-md mx-auto flex flex-col flex-1 min-h-0 h-full overflow-hidden">

        {/* Top Header & Navigation (Uniform across all 19 steps) */}
        <div className="onboarding-header w-full px-4 pt-4 pb-3 sm:px-6 sm:pt-6">
          <div className="flex items-center justify-between mb-3.5">
            <button
              type="button"
              onClick={handleBackStep}
              className="w-10 h-10 rounded-full bg-white/90 border border-black/10 flex items-center justify-center text-[#1C1917] hover:bg-white active:scale-95 transition-all shadow-xs cursor-pointer"
              aria-label="Go back"
            >
              <ArrowLeft size={18} />
            </button>

            <div onClick={handleLogoClick} className="inline-flex items-center gap-2 cursor-pointer group">
              <img src="/photos/logo.png" alt="Cupid Logo" className="w-8 h-8 rounded-xl object-contain shadow-xs" />
              <span className="font-sans text-xl font-extrabold tracking-tight text-[#1C1917]">Cupid</span>
            </div>

            <div className="text-xs font-bold text-[#1C1917]/50 tracking-wider">
              {step + 1}/{STEPS.length}
            </div>
          </div>

          <div className="flex gap-1 items-center w-full">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className="h-1 sm:h-1.5 rounded-full flex-1 transition-all duration-300"
                style={{
                  backgroundColor: i <= step ? '#FF6A39' : 'rgba(28,25,23,0.12)',
                }}
              />
            ))}
          </div>
        </div>

        {/* Question & Input Area — ONLY scrolling region */}
        <div
          ref={signupShellRef}
          onFocusCapture={handleSignupFocusCapture}
          onBlurCapture={handleSignupBlurCapture}
          className="onboarding-scroll flex flex-col justify-start relative"
        >
          <motion.div
            key={step}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="w-full min-w-0"
          >

            {/* Step 0 — Can we get your number? */}
            {step === 0 && (
              <div className="flex flex-col gap-5 min-w-0">
                <div>
                  <h1 className="font-dating-question text-[32px] sm:text-[38px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Can we get your<br />number?
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2">
                    Cupid uses your phone number to verify authentic members (Compulsory).
                  </p>
                </div>

                <div className="flex flex-col gap-4 mt-1 min-w-0">
                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Phone Number <span className="text-[#FF6A39]">*</span>
                    </label>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', maxWidth: '100%', minWidth: 0 }}>
                      <div
                        style={{ flex: '0 0 auto' }}
                        className="h-[54px] px-4 rounded-2xl bg-white/95 border border-black/10 flex items-center justify-center font-black text-base text-[#1C1917] shadow-xs"
                      >
                        +91
                      </div>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        value={form.phone}
                        onChange={e => {
                          const nextPhone = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setExistingAccountNotice(null);
                          set('phone', nextPhone);
                        }}
                        onBlur={() => scheduleBlurUniquenessCheck(form.email, form.phone)}
                        placeholder="98765 43210"
                        style={{ flex: '1 1 0', minWidth: 0, width: '100%', maxWidth: '100%', boxSizing: 'border-box', fontSize: 16 }}
                        className="h-[54px] px-4 rounded-2xl bg-white/95 border border-black/10 text-base font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-colors outline-none shadow-xs"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Email Address <span className="text-[#FF6A39]">*</span>
                    </label>
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={e => {
                        setExistingAccountNotice(null);
                        set('email', e.target.value);
                      }}
                      onBlur={() => scheduleBlurUniquenessCheck(form.email, form.phone)}
                      placeholder="you@email.com"
                      style={{ width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box', fontSize: 16 }}
                      className="h-[54px] px-4 rounded-2xl bg-white/95 border border-black/10 text-base font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-colors outline-none shadow-xs"
                    />
                  </div>

                  {existingAccountNotice && (
                    <div className="w-full rounded-2xl bg-red-50/95 border border-red-200 px-4 py-3 flex items-center justify-between gap-3">
                      <p className="text-xs font-bold text-red-700 leading-snug m-0">
                        {existingAccountNotice}
                      </p>
                      <button
                        type="button"
                        onClick={() => router.push('/login')}
                        className="px-3.5 py-2 rounded-full bg-[#FF5A26] text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer shadow-xs active:scale-95 transition-transform"
                      >
                        Log In
                      </button>
                    </div>
                  )}

                  {isOAuthUser ? (
                    <div className="w-full rounded-2xl bg-emerald-50/90 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center justify-between gap-2">
                      <span className="truncate">✓ Google: {form.email || 'Connected'}</span>
                      <button
                        type="button"
                        onClick={handleSwitchAccount}
                        className="text-[11px] font-extrabold text-[#FF5A26] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Use another email
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Divider */}
                      <div className="relative my-2 flex items-center justify-center">
                        <div className="border-t border-black/10 w-full" />
                        <span className="bg-transparent px-3 text-[11px] font-bold text-[#9CA3AF] tracking-widest uppercase">
                          OR
                        </span>
                        <div className="border-t border-black/10 w-full" />
                      </div>

                      {/* Google Sign In */}
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={googleLoading}
                        className="w-full h-[52px] rounded-full bg-white/95 border border-black/10 shadow-xs flex items-center justify-center gap-3 text-sm font-bold text-[#1C1917] active:scale-95 hover:bg-white transition-all cursor-pointer disabled:opacity-60"
                      >
                        <GoogleIcon size={19} />
                        <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
                      </button>

                      {/* Login Link */}
                      <div className="text-center pt-1 pb-2">
                        <p className="text-xs sm:text-sm font-semibold text-[#4B5563]">
                          Already have an account?{' '}
                          <Link href="/login" className="text-[#FF5A26] font-extrabold hover:underline">
                            Log In
                          </Link>
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Step 1 — Create a password */}
            {step === 1 && (
              <div className="flex flex-col gap-6">
                <div>
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Create a<br />password
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Set a secure password so you can easily sign back in anytime.
                  </p>
                </div>

                <div className="flex flex-col gap-4 mt-1">
                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Password <span className="text-[#FF6A39]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showSignupPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={form.password}
                        onChange={e => set('password', e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full h-[54px] pl-5 pr-12 rounded-2xl bg-white/95 border border-black/10 text-base font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-colors outline-none shadow-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPass(!showSignupPass)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1C1917] p-1 cursor-pointer"
                        aria-label="Toggle password"
                      >
                        {showSignupPass ? <EyeOff size={19} className="stroke-[2.2]" /> : <Eye size={19} className="stroke-[2.2]" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Confirm Password <span className="text-[#FF6A39]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showSignupPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={form.confirmPassword}
                        onChange={e => set('confirmPassword', e.target.value)}
                        placeholder="Re-type your password"
                        className="w-full h-[54px] pl-5 pr-12 rounded-2xl bg-white/95 border border-black/10 text-base font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-colors outline-none shadow-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Referral Code <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={form.referral_code}
                      onChange={e => set('referral_code', e.target.value.toUpperCase())}
                      placeholder="Enter referral code"
                      className="w-full h-[54px] px-5 rounded-2xl bg-white/80 border border-black/10 text-base font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-all outline-none shadow-xs"
                    />
                  </div>
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={handleSwitchAccount}
                      className="text-xs font-extrabold text-[#FF5A26] hover:underline cursor-pointer"
                    >
                      Already have an account? Log In / Switch Email
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2 — What is your name? */}
            {step === 2 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    What is your<br />name?
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    This will be shown on your profile.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-1"
                >
                  <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                    Full Name <span className="text-[#FF6A39]">*</span>
                  </label>
                  <input
                    type="text"
                    autoComplete="name"
                    value={form.full_name}
                    onChange={e => set('full_name', e.target.value)}
                    placeholder="Enter your name"
                    className="w-full h-[56px] px-5 rounded-2xl bg-white/95 border border-black/10 text-base font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-colors outline-none shadow-xs"
                  />
                </motion.div>
              </div>
            )}

            {/* Step 3 — How old are you? */}
            {step === 3 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    How old are<br />you?
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    You must be 18 or older to join Cupid.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-1 flex flex-col items-center"
                >
                  <div className="w-full max-w-[280px]">
                    <DrumWheelPicker
                      value={form.age || '25'}
                      onChange={v => set('age', v)}
                    />
                  </div>
                </motion.div>
              </div>
            )}

            {/* Step 4 — Gender & Dating Preference */}
            {step === 4 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Gender &<br />preference
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Tell us about yourself and who you'd like to meet.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col gap-5 mt-1"
                >
                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      I am a <span className="text-[#FF6A39]">*</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        { value: 'man', label: 'Man' },
                        { value: 'woman', label: 'Woman' },
                        { value: 'non-binary', label: 'Non-binary' }
                      ].map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => set('gender', opt.value)}
                          className={`h-[54px] rounded-2xl font-black text-sm border-2 transition-all cursor-pointer ${form.gender === opt.value
                            ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-md'
                            : 'bg-white/90 text-[#1C1917] border-black/10 hover:border-black/20'
                            }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Looking to meet <span className="text-[#FF6A39]">*</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        { value: 'woman', label: 'Women' },
                        { value: 'man', label: 'Men' },
                        { value: 'everyone', label: 'Everyone' }
                      ].map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => set('interested_in', opt.value)}
                          className={`h-[54px] rounded-2xl font-black text-sm border-2 transition-all cursor-pointer ${form.interested_in === opt.value
                            ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-md'
                            : 'bg-white/90 text-[#1C1917] border-black/10 hover:border-black/20'
                            }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </div>
            )}

            {/* Step 5 — Where do you live? */}
            {step === 5 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Where do you<br />live?
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Matches will be suggested nearby your location.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-1"
                >
                  <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                    Your City <span className="text-[#FF6A39]">*</span>
                  </label>
                  <input
                    type="text"
                    autoComplete="address-level2"
                    value={form.city}
                    onChange={e => set('city', e.target.value)}
                    placeholder="Delhi, Mumbai, Bengaluru..."
                    className="w-full h-[56px] px-5 rounded-2xl bg-white/95 border border-black/10 text-base font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-colors outline-none shadow-xs"
                  />
                </motion.div>
              </div>
            )}

            {/* Step 6 — Write your bio */}
            {step === 6 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Write your<br />bio
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Introduce yourself to your potential matches.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-1"
                >
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider">
                      Bio <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <span className="text-xs font-bold text-[#1C1917]/40">{form.bio.length}/300</span>
                  </div>
                  <textarea
                    value={form.bio}
                    onChange={e => set('bio', e.target.value.slice(0, 300))}
                    placeholder="A little bit about what makes you smile..."
                    rows={5}
                    className="w-full p-5 rounded-2xl bg-white/95 border border-black/10 text-base sm:text-lg font-medium text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] focus:ring-4 focus:ring-black/5 transition-all outline-none resize-none shadow-xs"
                  />
                </motion.div>
              </div>
            )}

            {/* Step 7 — Select your vitals */}
            {step === 7 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Select your<br />vitals
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Height and Mother Tongue help matches connect better.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col gap-4 mt-1"
                >
                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Height <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <CustomSelect
                      value={form.height}
                      onChange={val => set('height', val)}
                      options={["4'10\"", "4'11\"", "5'0\"", "5'1\"", "5'2\"", "5'3\"", "5'4\"", "5'5\"", "5'6\"", "5'7\"", "5'8\"", "5'9\"", "5'10\"", "5'11\"", "6'0\"", "6'1\"", "6'2\"", "6'3\"", "6'4\"", "6'5\"+"]}
                      placeholder="Select height"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Mother Tongue <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <CustomSelect
                      value={form.mother_tongue}
                      onChange={val => set('mother_tongue', val)}
                      options={['Hindi', 'English', 'Bengali', 'Marathi', 'Tamil', 'Telugu', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu', 'Odia', 'Other']}
                      placeholder="Select mother tongue"
                    />
                  </div>
                </motion.div>
              </div>
            )}

            {/* Step 8 — Work & Study */}
            {step === 8 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Work &<br />study
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Share what you do and where you studied.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col gap-4 mt-1"
                >
                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Occupation <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={form.occupation}
                      onChange={e => set('occupation', e.target.value)}
                      placeholder="Software Engineer, Designer, Doctor..."
                      className="w-full h-[58px] px-5 rounded-2xl bg-white/95 border border-black/10 text-lg font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-all outline-none shadow-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      College / University <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={form.college_name}
                      onChange={e => set('college_name', e.target.value)}
                      placeholder="IIT, DU, BITS, etc."
                      className="w-full h-[58px] px-5 rounded-2xl bg-white/95 border border-black/10 text-lg font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-all outline-none shadow-xs"
                    />
                  </div>
                </motion.div>
              </div>
            )}

            {/* Step 9 — What's your Instagram? */}
            {step === 9 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    What's your<br />Instagram?
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Helps us verify your authentic identity.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-1"
                >
                  <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                    Instagram Handle <span className="text-[#FF6A39]">*</span>
                  </label>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', maxWidth: '100%', minWidth: 0 }}>
                    <div style={{ flex: '0 0 auto' }} className="h-[54px] px-4 rounded-2xl bg-white/95 border border-black/10 flex items-center justify-center font-black text-base text-[#1C1917] shadow-xs">
                      @
                    </div>
                    <input
                      type="text"
                      autoComplete="username"
                      value={form.instagram_id.replace(/^@/, '')}
                      onChange={e => set('instagram_id', '@' + e.target.value.replace(/^@/, ''))}
                      placeholder="yourusername"
                      style={{ flex: '1 1 0', minWidth: 0, width: '100%', maxWidth: '100%', boxSizing: 'border-box', fontSize: 16 }}
                      className="h-[54px] px-4 rounded-2xl bg-white/95 border border-black/10 text-base font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-colors outline-none shadow-xs"
                    />
                  </div>
                </motion.div>
              </div>
            )}

            {/* Step 10 — Looking For */}
            {step === 10 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    What are you<br />looking for?
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Select one or more relationship goals.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col gap-2.5 mt-1"
                >
                  {['Something Serious', 'Open to Dating', 'Life Partner', 'Marriage', 'Friends First'].map(opt => {
                    const isSelected = parseMultiValue(form.looking_for).includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => set('looking_for', toggleMultiValue(form.looking_for, opt))}
                        className={`w-full h-[58px] px-6 rounded-2xl font-bold text-base text-left flex items-center justify-between border-2 transition-all cursor-pointer active:scale-[0.98] ${isSelected
                          ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-md'
                          : 'bg-white/90 text-[#1C1917] border-black/10 hover:border-black/20'
                          }`}
                      >
                        <span>{opt}</span>
                        {isSelected && <Check size={18} className="text-white" />}
                      </button>
                    );
                  })}
                </motion.div>
              </div>
            )}

            {/* Step 11 — Love Style (Cupid Dating Questions) */}
            {step === 11 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Your love<br />style
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Understanding how you express and receive love helps find real compatibility.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col gap-5 mt-1"
                >
                  {/* Question 1: Love Language */}
                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Love Language <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {LOVE_LANGUAGES.map(opt => {
                        const isSelected = parseMultiValue(form.love_language).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => set('love_language', toggleMultiValue(form.love_language, opt))}
                            className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-all cursor-pointer active:scale-[0.97] ${isSelected
                              ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-sm'
                              : 'bg-white/90 text-[#1C1917] border-black/10 hover:border-black/25'
                              }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Question 2: Communication Style */}
                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Communication Style <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {COMMUNICATION_STYLES.map(opt => {
                        const isSelected = parseMultiValue(form.communication_style).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => set('communication_style', toggleMultiValue(form.communication_style, opt))}
                            className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-all cursor-pointer active:scale-[0.97] ${isSelected
                              ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-sm'
                              : 'bg-white/90 text-[#1C1917] border-black/10 hover:border-black/25'
                              }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </div>
            )}

            {/* Step 12 — Date Vibe (Cupid Dating Questions) */}
            {step === 12 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Your ideal<br />vibe
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Tell potential matches what a great date and weekend look like to you.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col gap-5 mt-1"
                >
                  {/* Question 1: Ideal First Date */}
                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Ideal First Date <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {IDEAL_DATES.map(opt => {
                        const isSelected = parseMultiValue(form.ideal_date).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => set('ideal_date', toggleMultiValue(form.ideal_date, opt))}
                            className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-all cursor-pointer active:scale-[0.97] ${isSelected
                              ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-sm'
                              : 'bg-white/90 text-[#1C1917] border-black/10 hover:border-black/25'
                              }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Question 2: Weekend Rhythm */}
                  <div>
                    <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
                      Weekend Rhythm <span className="text-[#1C1917]/40 font-normal lowercase">(optional)</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {WEEKEND_RHYTHMS.map(opt => {
                        const isSelected = parseMultiValue(form.weekend_rhythm).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => set('weekend_rhythm', toggleMultiValue(form.weekend_rhythm, opt))}
                            className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold border-2 transition-all cursor-pointer active:scale-[0.97] ${isSelected
                              ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-sm'
                              : 'bg-white/90 text-[#1C1917] border-black/10 hover:border-black/25'
                              }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </div>
            )}

            {/* Step 13 — Lifestyle */}
            {step === 13 && (
              <div className="flex flex-col gap-5">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Your<br />lifestyle
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2">
                    A few habits that define your daily life (Optional).
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col gap-3 pr-1"
                >
                  {[
                    { label: 'Diet', key: 'diet', opts: ['Vegetarian', 'Non-veg', 'Vegan', 'Eggetarian'] },
                    { label: 'Drinking', key: 'drinking', opts: ['Never', 'Socially', 'Regularly'] },
                    { label: 'Smoking', key: 'smoking', opts: ['Never', 'Occasionally', 'Regularly'] },
                    { label: 'Zodiac', key: 'zodiac', opts: ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'] },
                  ].map(({ label, key, opts }) => (
                    <div key={key} className="bg-white/85 border border-black/10 p-3.5 rounded-2xl">
                      <label className="block text-[11px] font-black text-[#1C1917]/60 uppercase tracking-wider mb-2">
                        {label}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {opts.map(o => {
                          const isSelected = (form as any)[key] === o;
                          return (
                            <button
                              key={o}
                              type="button"
                              onClick={() => set(key, o)}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${isSelected
                                ? 'bg-[#1C1917] text-white border-[#1C1917]'
                                : 'bg-white text-[#1C1917]/80 border-black/10 hover:border-black/25'
                                }`}
                            >
                              {o}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </motion.div>
              </div>
            )}

            {/* Step 14 — Interests */}
            {step === 14 && (
              <div className="flex flex-col gap-5">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Your<br />interests
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2">
                    Pick at least 3 things you love doing ({form.interests.length}/10 selected).
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-wrap gap-2 pr-1"
                >
                  {INTERESTS.map(i => {
                    const isSelected = form.interests.includes(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => toggleInterest(i)}
                        className={`px-4 py-2.5 rounded-full text-sm font-bold border-2 transition-all cursor-pointer flex items-center gap-2 ${isSelected
                          ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-sm'
                          : 'bg-white/90 text-[#1C1917] border-black/10 hover:border-black/25'
                          }`}
                      >
                        {isSelected && <Check size={14} className="text-[#FF6A39]" />}
                        <span>{i}</span>
                      </button>
                    );
                  })}
                </motion.div>
              </div>
            )}

            {/* Step 15 — Prompts */}
            {step === 15 && (
              <div className="flex flex-col gap-5">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Show your<br />personality
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2">
                    Answer 3 prompt questions for your profile.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col gap-4 pr-1"
                >
                  {form.prompts.map((p, i) => (
                    <div key={i} className="bg-white/90 border border-black/10 rounded-2xl p-4 flex flex-col gap-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#1C1917] text-white text-[10px] font-black flex items-center justify-center">
                          {i + 1}
                        </span>
                        <span className="text-xs font-bold text-[#1C1917]/70 uppercase tracking-wider">
                          Prompt {i + 1}
                        </span>
                      </div>

                      <CustomSelect
                        value={p.question}
                        onChange={val => {
                          const prompts = [...form.prompts];
                          prompts[i] = { ...prompts[i], question: val };
                          set('prompts', prompts);
                        }}
                        options={PROMPTS_LIST}
                        placeholder="Select a question"
                      />

                      <textarea
                        value={p.answer}
                        onChange={e => {
                          const prompts = [...form.prompts];
                          prompts[i] = { ...prompts[i], answer: e.target.value.slice(0, 150) };
                          set('prompts', prompts);
                        }}
                        placeholder="Write your answer..."
                        rows={2}
                        className="w-full p-3.5 rounded-xl bg-white border border-black/10 text-sm font-medium text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] transition-all outline-none resize-none"
                      />
                    </div>
                  ))}
                </motion.div>
              </div>
            )}

            {/* Step 16 — Voice Prompt (Cufy/Hinge Interactive Voice Note) */}
            {step === 16 && (
              <div className="flex flex-col gap-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Record a<br />voice prompt
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2.5">
                    Let matches hear your real voice, tone, and humor (Optional).
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-1"
                >
                  <VoicePromptRecorder
                    value={voiceData || undefined}
                    onChange={setVoiceData}
                  />
                </motion.div>
              </div>
            )}

            {/* Step 17 — Photos */}
            {step === 17 && (
              <div className="flex flex-col gap-5">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[34px] sm:text-[40px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    Add your<br />photos
                  </h1>
                  <p className="font-dating-subtitle text-sm sm:text-base text-[#1C1917]/70 font-medium leading-relaxed mt-2">
                    Upload at least 2 clear photos. Real faces only.
                  </p>
                </motion.div>

                <div className="mt-1">
                  <div className="grid grid-cols-3 gap-2.5 w-full">
                    {Array.from({ length: 6 }).map((_, i) => {
                      const item = form.photos[i];
                      const url = getPhotoPreviewUrl(item);
                      const isMain = i === 0;
                      return item && url ? (
                        <div
                          key={i}
                          className={`aspect-[3/4] rounded-2xl overflow-hidden relative border-2 transition-all ${isMain ? 'border-[#1C1917] shadow-md' : 'border-black/15'}`}
                        >
                          <img src={url} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={e => { e.stopPropagation(); removePhoto(i); }}
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                          {isMain && (
                            <div className="absolute bottom-1.5 left-1.5 bg-[#1C1917] text-white text-[9px] font-black px-2 py-0.5 rounded-full">
                              COVER
                            </div>
                          )}
                        </div>
                      ) : (
                        <label
                          key={i}
                          htmlFor="photo-upload"
                          className="aspect-[3/4] rounded-2xl overflow-hidden relative cursor-pointer border-2 border-dashed border-black/20 bg-white/60 hover:bg-white hover:border-black/40 flex flex-col items-center justify-center text-center p-2 transition-all"
                        >
                          <div className="flex flex-col items-center gap-1">
                            <Camera size={18} className="text-[#1C1917]/40" />
                            <span className="text-[10px] font-bold text-[#1C1917]/50">
                              {isMain ? 'Cover' : 'Add'}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  <input
                    id="photo-upload"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoAdd}
                    style={{ position: 'fixed', left: 0, top: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
                  />
                </div>
              </div>
            )}

            {/* Step 18 — Preview */}
            {step === 18 && (
              <div className="flex flex-col gap-4">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h1 className="font-dating-question text-[32px] sm:text-[38px] font-black text-[#1C1917] tracking-tight leading-[1.12]">
                    You're ready,<br />{form.full_name ? form.full_name.split(' ')[0] : 'there'}!
                  </h1>
                  <p className="font-dating-subtitle text-xs sm:text-sm text-[#1C1917]/70 font-medium leading-relaxed mt-1.5">
                    Review your profile before finding your person.
                  </p>
                </motion.div>

                {/* Profile Card Mockup — Exactly mirrors how other users see your profile on Cupid /browse */}
                <div
                  ref={previewScrollRef}
                  className="w-full rounded-[28px] border border-black/10 bg-[#FAF7F2] p-2.5 flex flex-col gap-3 shadow-inner"
                >
                  {/* 1. Main Cover Photo Card (Full bleed with overlay) */}
                  <div className="w-full aspect-[4/5] min-h-[340px] max-h-[380px] rounded-[24px] overflow-hidden relative shadow-sm border border-black/5 flex-shrink-0 bg-neutral-200">
                    {form.photos[0] ? (
                      <img
                        src={getPhotoPreviewUrl(form.photos[0]) || ''}
                        alt="Cover"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#1C1917]/5 flex items-center justify-center text-xs font-bold text-[#1C1917]/40">
                        No Cover Photo
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent 40% via-black/60 75% to-black/95 pointer-events-none" />
                    <div className="absolute bottom-4 left-4 right-4 text-white z-10">
                      <div className="flex items-center gap-2">
                        <h3 className="font-sans text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-sm">
                          {form.full_name}{form.age ? `, ${form.age}` : ''}
                        </h3>
                        <ShieldCheck size={22} className="text-emerald-400 fill-emerald-950/40 shrink-0 drop-shadow-sm" />
                      </div>
                      <div className="flex items-center gap-2 text-white/90 text-xs sm:text-sm font-semibold mt-1 flex-wrap">
                        {form.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} className="text-[#FF6A39]" />
                            {form.city}
                          </span>
                        )}
                        {form.city && (form.occupation || form.college_name) && <span className="opacity-60">·</span>}
                        {(form.occupation || form.college_name) && (
                          <span className="inline-flex items-center gap-1">
                            <Briefcase size={12} className="text-[#FF6A39]" />
                            {form.occupation || form.college_name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 2. Playable Voice Prompt Preview */}
                  {voiceData?.url && (
                    <div className="w-full flex-shrink-0">
                      <VoicePromptPlayer
                        audioUrl={voiceData.url}
                        promptQuestion={voiceData.question}
                        duration={voiceData.duration}
                        className="bg-white rounded-2xl border border-black/5 shadow-2xs"
                      />
                    </div>
                  )}

                  {/* 3. Lifestyle & Dating Details Pills (Unified style matching /browse) */}
                  {(() => {
                    const tags = [
                      form.looking_for ? { label: `Looking for ${form.looking_for}`, isPrimary: true } : null,
                      form.love_language ? { label: form.love_language } : null,
                      form.ideal_date ? { label: form.ideal_date } : null,
                      form.communication_style ? { label: form.communication_style } : null,
                      form.weekend_rhythm ? { label: form.weekend_rhythm } : null,
                      form.height ? { label: `${form.height} cm` } : null,
                      form.education ? { label: form.education } : null,
                      form.religion ? { label: form.religion } : null,
                      form.zodiac ? { label: form.zodiac } : null,
                      form.diet ? { label: form.diet } : null,
                      form.drinking ? { label: `Drinks: ${form.drinking}` } : null,
                      form.smoking ? { label: `Smokes: ${form.smoking}` } : null,
                    ].filter(Boolean) as { label: string; isPrimary?: boolean }[];

                    return tags.length > 0 ? (
                      <div className="bg-white/85 backdrop-blur-sm rounded-2xl p-4 border border-black/5 shadow-2xs flex flex-wrap gap-2 flex-shrink-0">
                        {tags.map((t, i) => (
                          <span
                            key={i}
                            className={`rounded-full px-3 py-1.5 text-xs font-bold inline-flex items-center ${t.isPrimary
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

                  {/* 4. Prompt 1 (Hinge-style feed card) */}
                  {form.prompts?.[0]?.answer?.trim() && (
                    <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-2xs flex-shrink-0">
                      <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider mb-2">
                        {form.prompts[0].question}
                      </p>
                      <p className="text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
                        "{form.prompts[0].answer}"
                      </p>
                    </div>
                  )}

                  {/* 5. Photo 2 (Secondary photo card) */}
                  {form.photos[1] && (
                    <div className="w-full aspect-[4/5] min-h-[300px] max-h-[360px] rounded-2xl overflow-hidden shadow-2xs border border-black/5 flex-shrink-0">
                      <img
                        src={getPhotoPreviewUrl(form.photos[1]) || ''}
                        alt="Photo 2"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {/* 6. Bio Quote Card */}
                  {form.bio?.trim() && (
                    <div className="bg-white/85 backdrop-blur-sm rounded-2xl p-5 border border-black/5 shadow-2xs flex-shrink-0">
                      <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider mb-2">
                        About Me
                      </p>
                      <p className="text-sm font-medium text-[#1C1917]/85 leading-relaxed italic">
                        "{form.bio}"
                      </p>
                    </div>
                  )}

                  {/* 7. Prompt 2 Card */}
                  {form.prompts?.[1]?.answer?.trim() && (
                    <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-2xs flex-shrink-0">
                      <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider mb-2">
                        {form.prompts[1].question}
                      </p>
                      <p className="text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
                        "{form.prompts[1].answer}"
                      </p>
                    </div>
                  )}

                  {/* 8. Photo 3 */}
                  {form.photos[2] && (
                    <div className="w-full aspect-[4/5] min-h-[300px] max-h-[360px] rounded-2xl overflow-hidden shadow-2xs border border-black/5 flex-shrink-0 bg-[#EFE9E1]">
                      <SmoothImage
                        src={getPhotoPreviewUrl(form.photos[2]) || ''}
                        alt="Photo 3"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {/* 9. Prompt 3 Card */}
                  {form.prompts?.[2]?.answer?.trim() && (
                    <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-2xs flex-shrink-0">
                      <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider mb-2">
                        {form.prompts[2].question}
                      </p>
                      <p className="text-base sm:text-lg font-bold text-[#1C1917] leading-snug">
                        "{form.prompts[2].answer}"
                      </p>
                    </div>
                  )}

                  {/* 10. Additional Photos (Photos 4, 5, 6) */}
                  {form.photos.slice(3).map((photo, idx) => (
                    <div key={idx} className="w-full aspect-[4/5] min-h-[300px] max-h-[360px] rounded-2xl overflow-hidden shadow-2xs border border-black/5 flex-shrink-0 bg-[#EFE9E1]">
                      <SmoothImage
                        src={getPhotoPreviewUrl(photo) || ''}
                        alt={`Photo ${idx + 4}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}

                    {/* 11. Interests */}
                    {form.interests?.length > 0 && (
                      <div className="bg-white/85 backdrop-blur-sm rounded-2xl p-5 border border-black/5 shadow-2xs flex-shrink-0">
                        <p className="text-[11px] font-bold text-[#1C1917]/50 uppercase tracking-wider mb-2.5">
                          Interests
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {form.interests.map(t => (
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
                </div>
              </div>
            )}

          </motion.div>
        </div>

        {/* Pinned Bottom Button Bar (Normal flex child — never fixed/sticky) */}
        <div className="onboarding-footer w-full">
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={handleNextStep}
              disabled={!canNext() || loading}
              className="w-full h-[56px] rounded-full text-white font-extrabold text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(255,90,38,0.35)] transition-all active:scale-[0.98] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              style={{
                background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)'
              }}
            >
              {loading ? (
                <div className="cupid-btn-spinner" />
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight size={20} className="stroke-[2.5]" />
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="w-full h-[56px] rounded-full text-white font-extrabold text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(255,90,38,0.4)] transition-all active:scale-[0.98] disabled:opacity-40 cursor-pointer"
              style={{
                background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)'
              }}
            >
              <span>{loading ? 'Creating Account...' : 'Complete Profile'}</span>
            </button>
          )}

          {/* Micro Legal note at bottom */}
          <p className="text-center text-[11px] font-semibold text-[#1C1917]/45 mt-3">
            By continuing you agree to our{' '}
            <Link href="/terms" className="underline hover:text-[#1C1917]">Terms</Link>
            {' & '}
            <Link href="/privacy" className="underline hover:text-[#1C1917]">Privacy Policy</Link>
          </p>
        </div>

      </div>

      {cropImageSrc && currentCropFile && (
        <ImageCropper
          key={`${currentCropFile.name}_${currentCropFile.size}_${currentCropFile.lastModified}`}
          imageSrc={cropImageSrc}
          fileName={currentCropFile.name}
          queuePosition={Math.max(1, (cropBatchTotal || cropQueue.length) - cropQueue.length + 1)}
          queueTotal={cropBatchTotal || cropQueue.length}
          onCrop={handleCropComplete}
          onSkip={handleCropSkip}
          onCancel={handleCropCancel}
        />
      )}
    </div>
  );
}
