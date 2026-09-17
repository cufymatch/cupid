'use client';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Camera, Sparkles, X, Mail, Phone, Lock, User, GraduationCap, MapPin, Briefcase, Heart, Check, HelpCircle, ChevronUp, ChevronDown, Calendar, MessageSquare, Activity, AlertTriangle } from 'lucide-react';
import ImageCropper from '@/components/ImageCropper';
import { fetchAppConfig } from '@/lib/config';
import BackgroundVideo from '@/components/BackgroundVideo';
import ThemeColor from '@/components/ThemeColor';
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
      
      // Unconditionally prevent default page scrolling
      e.preventDefault();
      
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
        style={{ height: visibleHeight, overflow: 'hidden', position: 'relative', userSelect: 'none', cursor: isDragging ? 'grabbing' : 'grab', width: '100%', touchAction: 'none' }}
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
                    fontFamily: `'Playfair Display', serif`,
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

const INTERESTS_EMOJIS: Record<string, string> = {
  'Coffee dates': '☕', 'Hiking': '🥾', 'Travel': '✈️', 'Music': '🎵',
  'Movies': '🎬', 'Cooking': '🍳', 'Reading': '📚', 'Gym': '🏋️',
  'Art': '🎨', 'Photography': '📷', 'Dancing': '💃', 'Gaming': '🎮',
  'Yoga': '🧘', 'Food': '🍔', 'Cricket': '🏏', 'Netflix': '📺',
  'Pets': '🐶', 'Beaches': '🏖️', 'Mountains': '🏔️', 'Startups': '🚀'
};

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
  'Something Serious': '💝',
  'Open to Dating': '✨',
  'Life Partner': '💍',
  'Marriage': '👰‍♀️',
  'Friends First': '🤝'
};

const LIFESTYLE_EMOJIS: Record<string, string> = {
  'zodiac': '♈ Zodiac',
  'religion': '📿 Religion',
  'drinking': '🍷 Drinking',
  'smoking': '🚬 Smoking',
  'diet': '🥗 Diet',
  'pets': '🐾 Pets',
  'political_views': '🗳️ Politics'
};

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
    const handleScroll = () => {
      if (!buttonRef.current) return;
      setDropdownStyle(computePosition());
    };
    document.addEventListener('mousedown', handleClose);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    return () => {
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
            className={`w-full text-left px-4 py-3 text-xs font-bold transition-colors ${
              value === opt.value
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
        className={`w-full flex items-center justify-between cupid-input text-left h-[52px] px-4 border rounded-2xl transition-all duration-300 ${
          isOpen
            ? 'bg-white border-[#FF6A39] shadow-[0_0_0_3px_rgba(255,106,57,0.12)]'
            : 'bg-white/50 border-black/5 hover:border-[#FF6A39]/40 hover:bg-white/80'
        }`}
      >
        <span className={value ? 'text-[#1C1917] font-medium' : 'text-[#1C1917]/40'}>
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
  'Account',
  'Your Name',
  'Your Age',
  'Your Gender',
  'Your City',
  'Your Bio',
  'Your Vitals',
  'Career & Education',
  'Instagram',
  'Looking For',
  'Lifestyle',
  'Interests',
  'Prompts',
  'Photos',
  'Preview'
];

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [loading, setLoading] = useState(false);
  const [prices, setPrices] = useState({ malePrice: 99, femalePrice: 0 });

  useEffect(() => {
    fetchAppConfig().then(setPrices);

    const checkExistingUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
        if (profile) {
          if (profile.status === 'approved') {
            router.push('/browse');
            return;
          }
          if (profile.status === 'expired') {
            router.push('/payment');
            return;
          }
          if (profile.status === 'pending') {
            const config = await fetchAppConfig();
            const isMale = (g: string) => {
              if (!g) return false;
              const lower = g.toLowerCase();
              return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
            };
            const price = isMale(profile.gender) ? config.malePrice : config.femalePrice;
            if (price > 0 && !profile.payment_screenshot) {
              router.push('/payment');
              return;
            }
            router.push('/pending');
            return;
          }
          if (profile.status === 'rejected') {
            const emailPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_email')?.answer || user.email || '';
            const phonePrompt = profile.prompts?.find((p: any) => p.question === '_metadata_phone')?.answer || '';
            const interestPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_interested_in')?.answer || 'everyone';
            const collegePrompt = profile.prompts?.find((p: any) => p.question === '_metadata_college')?.answer || '';
            const instagramPrompt = profile.prompts?.find((p: any) => p.question === '_metadata_instagram')?.answer || '';

            const standardPrompts = profile.prompts?.filter((p: any) => !p.question.startsWith('_metadata_')) || [];
            const promptsState = [
              { question: standardPrompts[0]?.question || PROMPTS_LIST[0], answer: standardPrompts[0]?.answer || '' },
              { question: standardPrompts[1]?.question || PROMPTS_LIST[1], answer: standardPrompts[1]?.answer || '' },
              { question: standardPrompts[2]?.question || PROMPTS_LIST[2], answer: standardPrompts[2]?.answer || '' },
            ];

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
              interests: profile.interests || [],
              prompts: promptsState,
              photos: profile.photos || [],
              college_name: collegePrompt,
              instagram_id: instagramPrompt
            }));

            setStep(1);
          }
        }
      }
    };
    checkExistingUser();
  }, []);

  const isFormMale = () => {
    const g = form.gender || '';
    const lower = g.toLowerCase();
    return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
  };
  const getMyPrice = () => {
    return isFormMale() ? prices.malePrice : prices.femalePrice;
  };

  const [cropQueue, setCropQueue] = useState<File[]>([]);
  const [currentCropFile, setCurrentCropFile] = useState<File | null>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);

  const [form, setForm] = useState({
    email: '', password: '', confirmPassword: '', phone: '',
    full_name: '', age: '', gender: '', interested_in: 'everyone', city: '', bio: '',
    height: '', occupation: '', education: '',
    religion: '', drinking: '', smoking: '', diet: '',
    zodiac: '', pets: '', political_views: '',
    looking_for: '', mother_tongue: '',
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
    if (files.length > 0) {
      setCropQueue(prev => [...prev, ...files]);
    }
    e.target.value = '';
  };

  useEffect(() => {
    if (cropQueue.length > 0 && !currentCropFile) {
      const nextFile = cropQueue[0];
      setCurrentCropFile(nextFile);
      const reader = new FileReader();
      reader.onload = () => {
        setCropImageSrc(reader.result as string);
      };
      reader.readAsDataURL(nextFile);
    }
  }, [cropQueue, currentCropFile]);

  const handleCropComplete = (croppedFile: File) => {
    setForm(p => {
      const photos = [...p.photos, croppedFile].slice(0, 6);
      return { ...p, photos };
    });
    
    setCropQueue(prev => prev.slice(1));
    setCurrentCropFile(null);
    setCropImageSrc(null);
  };

  const handleCropCancel = () => {
    setCropQueue(prev => prev.slice(1));
    setCurrentCropFile(null);
    setCropImageSrc(null);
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

      if (currentUser) {
        uid = currentUser.id;
      } else {
        const checkRes = await fetch('/api/check-archived-signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.email, password: form.password })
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
              throw new Error('Failed to re-authenticate account. Please make sure the password matches or is valid.');
            }
            uid = logData.user!.id;
          } else {
            const { data: logData, error: logError } = await supabase.auth.signInWithPassword({
              email: form.email,
              password: form.password,
            });
            if (!logError) {
              uid = logData.user!.id;
              const { data: existingProfile } = await supabase.from('profiles').select('id, status').eq('id', uid).maybeSingle();
              if (existingProfile && existingProfile.status !== 'archived' && existingProfile.status !== 'rejected') {
                toast.success('Account already exists! Logging in.');
                if (existingProfile.status === 'pending') {
                  router.push('/payment');
                } else {
                  router.push('/browse');
                }
                return;
              }
            } else {
              throw new Error('This email is already registered. Please enter the correct password to complete your profile registration.');
            }
          }
        } else {
          const { data: authData, error: authError } = await supabase.auth.signUp({
            email: form.email, password: form.password,
          });
          
          if (authError) {
            if (authError.message.includes('already') || authError.status === 422 || authError.message.toLowerCase().includes('conflict')) {
              const { data: logData, error: logError } = await supabase.auth.signInWithPassword({
                email: form.email,
                password: form.password,
              });
              if (logError) {
                throw new Error('This email is already registered. Please enter the correct password to complete your profile registration.');
              }
              uid = logData.user!.id;
              
              const { data: existingProfile } = await supabase.from('profiles').select('id, status').eq('id', uid).maybeSingle();
              if (existingProfile && existingProfile.status !== 'archived' && existingProfile.status !== 'rejected') {
                toast.success('Account already exists! Logging in.');
                if (existingProfile.status === 'pending') {
                  router.push('/payment');
                } else {
                  router.push('/browse');
                }
                return;
              }
            } else {
              throw authError;
            }
          } else {
            uid = authData.user!.id;
          }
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
          const { error: upErr } = await supabase.storage.from('profile-photos').upload(path, item);
          if (upErr) throw upErr;
          const { data: urlData } = supabase.storage.from('profile-photos').getPublicUrl(path);
          uploadedUrls.push(urlData.publicUrl);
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
          { question: '_metadata_instagram', answer: (form as any).instagram_id || '' }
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
        toast.success('Profile created! Choose a subscription plan.');
        router.push('/payment');
      } else {
        toast.success('Profile created! Under review.');
        router.push('/pending');
      }
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleNextStep = async () => {
    if (step === 0) {
      setLoading(true);
      try {
        if (form.referral_code && form.referral_code.trim()) {
          const res = await fetch(`/api/validate-referral?code=${encodeURIComponent(form.referral_code.trim())}`);
          const data = await res.json();
          if (!res.ok || !data.valid) {
            toast.error('Invalid Referral Code');
            setLoading(false);
            return;
          }
        }

        const checkRes = await fetch('/api/check-archived-signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.email, password: form.password })
        });
        const checkData = await checkRes.json();
        
        if (checkRes.status === 401 && checkData.error && checkData.error.includes('deleted')) {
          toast.error(checkData.error);
          setLoading(false);
          return;
        }

        if (checkData.exists) {
          if (!checkData.isArchived) {
            toast.error('This email is already registered. Please log in instead.');
            router.push('/login');
            setLoading(false);
            return;
          }
        }
      } catch (err: any) {
        toast.error(err.message || 'Validation failed');
        setLoading(false);
        return;
      } finally {
        setLoading(false);
      }
    }
    setDirection(1);
    setStep(s => s + 1);
  };

  const handleBackStep = () => {
    setDirection(-1);
    setStep(s => s - 1);
  };

  const canNext = () => {
    if (step === 0) return form.email && form.password.length >= 6 && form.password === form.confirmPassword && form.phone;
    if (step === 1) return !!form.full_name.trim();
    if (step === 2) {
      const ageNum = parseInt(form.age);
      return form.age && !isNaN(ageNum) && ageNum >= 18 && ageNum <= 60;
    }
    if (step === 3) return !!form.gender && !!form.interested_in;
    if (step === 4) return !!form.city.trim();
    if (step === 5) return true;
    if (step === 6) return true;
    if (step === 7) return true;
    if (step === 8) return !!form.instagram_id.trim();
    if (step === 9) return true;
    if (step === 10) return true;
    if (step === 11) return form.interests.length >= 3;
    if (step === 12) return form.prompts.every(p => p.question && p.answer.trim().length > 0);
    if (step === 13) return form.photos.length >= 2;
    return true;
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <ThemeColor color="#FCFBF7" />
      {/* Video Background */}
      <BackgroundVideo />

      <div className="w-full max-w-[620px] relative z-10 my-4 sm:my-8">
        
        {/* Header */}
        <div className="text-center mb-5">
          <div onClick={handleLogoClick} className="inline-flex items-center gap-2.5 mb-3 group cursor-pointer">
            <motion.div
              whileTap={{ scale: 0.92 }}
              className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
              </svg>
            </motion.div>
            <span className="font-serif text-2xl font-extrabold tracking-tight text-[#1C1917]">Cupid</span>
          </div>
        </div>

        {/* Animated Step Progress Track */}
        <div className="mb-5">
          {/* Step pill labels */}
          <div className="flex justify-between items-center mb-2 px-1">
            {STEPS.map((name, i) => (
              <motion.div
                key={i}
                animate={{
                  scale: i === step ? 1.1 : 1,
                  opacity: i === step ? 1 : i < step ? 0.7 : 0.3,
                }}
                transition={{ duration: 0.3 }}
                className={`text-[9px] font-black uppercase tracking-wider ${
                  i === step ? 'text-[#FF6A39]' : i < step ? 'text-[#FF6A39]/70' : 'text-[#1C1917]/30'
                }`}
              >
                {i < step ? '✓' : i === step ? name.slice(0, 5) : ''}
              </motion.div>
            ))}
          </div>
          {/* Animated segmented progress bar */}
          <div className="flex gap-1.5 items-center">
            {STEPS.map((_, i) => (
              <motion.div
                key={i}
                className="h-1.5 rounded-full"
                animate={{
                  flex: i === step ? 3 : 1,
                  backgroundColor: i < step ? '#FF6A39' : i === step ? '#FF6A39' : 'rgba(28,25,23,0.1)',
                  boxShadow: i === step ? '0 0 10px rgba(255,106,57,0.6)' : 'none',
                }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              />
            ))}
          </div>
          <div className="flex justify-between px-0.5 mt-1.5">
            <span className="text-[10px] font-bold text-[#1C1917]/40">Step {step + 1} of {STEPS.length}</span>
            <span className="text-[10px] font-bold text-[#FF6A39]">{STEPS[step]}</span>
          </div>
        </div>

        {/* Main Panel */}
        <div className="backdrop-blur-xl bg-white/92 border border-white/30 p-6 sm:p-8 md:p-10 rounded-[32px] shadow-[0_30px_80px_rgba(0,0,0,0.22),0_0_0_1px_rgba(255,255,255,0.6)_inset] flex flex-col relative overflow-hidden">
          {/* Decorative radial glow accent top-right */}
          <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/8 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-40 h-40 rounded-full bg-gradient-to-tr from-[#FFB88C]/10 to-transparent blur-2xl pointer-events-none" />
          
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              initial={{ opacity: 0, x: direction > 0 ? 50 : -50, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: direction > 0 ? -50 : 50, scale: 0.97 }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1"
            >
              
              {/* Step 0 — Account */}
              {step === 0 && (
                <div className="flex flex-col gap-5">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <Lock size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Create Your Account</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Credentials to log back into your profile</p>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-col gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Email</label>
                      <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="your@email.com" className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Phone Number</label>
                      <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="e.g. +91 98765 43210" className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Password</label>
                      <input type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="Min 6 characters" className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Confirm Password</label>
                      <input type="password" value={form.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} placeholder="Repeat password" className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                      {form.confirmPassword && form.password !== form.confirmPassword && (
                        <p className="text-[#FF5A26] text-xs font-semibold mt-2 px-1">Passwords do not match</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Referral Code <span className="text-[#1C1917]/30 normal-case font-medium">(Optional)</span></label>
                      <input type="text" value={form.referral_code} onChange={e => set('referral_code', e.target.value)} placeholder="Enter referral code" className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 1 — Your Name */}
              {step === 1 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <User size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">What is your name?</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">This will be shown on your profile</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Full Name</label>
                    <input value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Your name" className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                  </div>
                </div>
              )}

              {/* Step 2 — Your Age */}
              {step === 2 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <Calendar size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">How old are you?</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">You must be 18 or older to use Cupid</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col items-center">
                    <div className="w-full max-w-[260px]">
                      <DrumWheelPicker
                        value={form.age || '25'}
                        onChange={v => set('age', v)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3 — Your Gender */}
              {step === 3 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <Heart size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Gender & Preference</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Tell us about your gender and who you would like to meet</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">My Gender</label>
                      <CustomSelect
                        value={form.gender}
                        onChange={val => set('gender', val)}
                        options={[
                          { value: 'man', label: 'Man' },
                          { value: 'woman', label: 'Woman' },
                          { value: 'non-binary', label: 'Non-binary' }
                        ]}
                        placeholder="Select your gender"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Who do you want to date?</label>
                      <CustomSelect
                        value={form.interested_in}
                        onChange={val => set('interested_in', val)}
                        options={[
                          { value: 'woman', label: 'Woman' },
                          { value: 'man', label: 'Man' },
                          { value: 'everyone', label: 'Everyone' }
                        ]}
                        placeholder="Select preference"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 4 — Your City */}
              {step === 4 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <MapPin size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Where do you live?</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Matches will be suggested nearby</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">City</label>
                    <input value={form.city} onChange={e => set('city', e.target.value)} placeholder="Delhi, Mumbai, Bangalore..." className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                  </div>
                </div>
              )}

              {/* Step 5 — Your Bio */}
              {step === 5 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <MessageSquare size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Write a short bio</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Introduce yourself to your potential matches</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Bio <span className="text-[#1C1917]/40 font-medium">(Optional, max 300 chars)</span></label>
                    <textarea value={form.bio} onChange={e => set('bio', e.target.value.slice(0, 300))} placeholder="Write something genuine about yourself..." className="cupid-textarea bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300 text-sm font-medium" />
                    <p className="text-right text-[11px] font-bold text-[#1C1917]/40 mt-1">{form.bio.length}/300</p>
                  </div>
                </div>
              )}

              {/* Step 6 — Your Vitals */}
              {step === 6 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <Activity size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Select your vitals</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Height and Mother Tongue help matches know you better</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Height <span className="text-[#1C1917]/40 font-medium">(Optional)</span></label>
                      <CustomSelect
                        value={form.height}
                        onChange={val => set('height', val)}
                        options={["4'10\"","4'11\"","5'0\"","5'1\"","5'2\"","5'3\"","5'4\"","5'5\"","5'6\"","5'7\"","5'8\"","5'9\"","5'10\"","5'11\"","6'0\"","6'1\"","6'2\"","6'3\"","6'4\"","6'5\"+"]}
                        placeholder="Select height"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Mother Tongue <span className="text-[#1C1917]/40 font-medium">(Optional)</span></label>
                      <CustomSelect
                        value={form.mother_tongue}
                        onChange={val => set('mother_tongue', val)}
                        options={['Hindi','English','Bengali','Marathi','Tamil','Telugu','Gujarati','Kannada','Malayalam','Punjabi','Urdu','Odia','Other']}
                        placeholder="Select tongue"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 7 — Career & Education */}
              {step === 7 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <GraduationCap size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Work & Study</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Share your professional and educational background</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Occupation <span className="text-[#1C1917]/40 font-medium">(Optional)</span></label>
                      <input value={form.occupation} onChange={e => set('occupation', e.target.value)} placeholder="Software Engineer, Designer..." className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Education <span className="text-[#1C1917]/40 font-medium">(Optional)</span></label>
                        <CustomSelect
                          value={form.education}
                          onChange={val => set('education', val)}
                          options={['High School','Diploma','Bachelor\'s','Master\'s','PhD','Other']}
                          placeholder="Select level"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">College Name <span className="text-[#1C1917]/40 font-medium">(Optional)</span></label>
                        <input value={form.college_name} onChange={e => set('college_name', e.target.value)} placeholder="IIT, DU, etc." className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 8 — Instagram */}
              {step === 8 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <InstagramIcon size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Instagram Connection</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Show matches who you are on social media</p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Instagram ID <span className="text-[#FF6A39] font-black">*</span></label>
                    <input value={form.instagram_id} onChange={e => set('instagram_id', e.target.value)} placeholder="@username" className="cupid-input bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300" />
                  </div>
                </div>
              )}

              {/* Step 9 — Looking For */}
              {step === 9 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <Heart size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">What are you looking for?</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Select your relationship intentions</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-2">
                    {['Something Serious', 'Open to Dating', 'Life Partner', 'Marriage', 'Friends First'].map(opt => {
                      const isSelected = form.looking_for === opt;
                      return (
                        <motion.button
                          key={opt}
                          type="button"
                          onClick={() => set('looking_for', opt)}
                          whileTap={{ scale: 0.97 }}
                          className={`flex items-center gap-3 w-full px-4 py-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                            isSelected
                              ? 'bg-gradient-to-r from-[#FF7E53]/10 to-[#FF5A26]/10 border-[#FF6A39] shadow-[0_4px_14px_rgba(255,106,57,0.12)]'
                              : 'bg-white/50 border-black/5 text-[#1C1917]/70 hover:border-[#FF6A39]/30 hover:bg-white/80'
                          }`}
                        >
                          <span className={`text-sm font-bold flex-1 ${isSelected ? 'text-[#FF6A39]' : ''}`}>{opt}</span>
                          {isSelected && (
                            <motion.span
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className="w-5 h-5 rounded-full bg-[#FF6A39] flex items-center justify-center flex-shrink-0"
                            >
                              <svg width="8" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            </motion.span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step 10 — Lifestyle */}
              {step === 10 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <Briefcase size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Your Lifestyle</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Help us narrow down your perfect matches</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4 max-h-[460px] overflow-y-auto pr-1">
                    {[
                      { label: 'Zodiac Sign', key: 'zodiac', opts: ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'] },
                      { label: 'Religion', key: 'religion', opts: ['Hindu','Muslim','Christian','Sikh','Jain','Buddhist','Atheist','Spiritual','Other'] },
                      { label: 'Diet', key: 'diet', opts: ['Vegetarian','Non-vegetarian','Vegan','Eggetarian','Jain'] },
                      { label: 'Drinking', key: 'drinking', opts: ['Never','Socially','Regularly','Prefer not to say'] },
                      { label: 'Smoking', key: 'smoking', opts: ['Never','Occasionally','Regularly','Trying to quit'] },
                      { label: 'Pets', key: 'pets', opts: ['Love pets','Have pets','Allergic to pets','No pets'] },
                      { label: 'Political Views', key: 'political_views', opts: ['Liberal','Conservative','Centrist','Apolitical','Prefer not to say'] },
                    ].map(({ label, key, opts }) => (
                      <div key={key} className="p-4 rounded-2xl bg-white/40 border border-black/5 hover:border-[#FF6A39]/20 transition-all duration-300">
                        <label className="flex items-center gap-2 text-xs font-bold text-[#1C1917]/70 uppercase tracking-wider mb-3">
                          <span>{label}</span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {opts.map(o => {
                            const isSelected = (form as any)[key] === o;
                            return (
                              <button
                                key={o}
                                type="button"
                                onClick={() => set(key, o)}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all duration-200 cursor-pointer ${
                                  isSelected
                                    ? 'bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] border-[#FF6A39] text-white shadow-[0_4px_10px_rgba(255,106,57,0.2)]'
                                    : 'bg-white/60 border-black/5 text-[#1C1917]/70 hover:border-[#FF6A39]/30 hover:bg-white'
                                }`}
                              >
                                {o}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 11 — Interests */}
              {step === 11 && (
                <div>
                  <div className="flex items-start gap-4 mb-5">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <Heart size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Your Interests</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Pick 3–10 things you enjoy doing</p>
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-6 max-h-[440px] overflow-y-auto pr-1">
                    {INTEREST_CATEGORIES.map(category => (
                      <div key={category.name} className="flex flex-col gap-3">
                        <h4 className="text-[11px] font-black text-[#FF6A39] uppercase tracking-wider border-b border-black/5 pb-1">
                          {category.name}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {category.interests.map(i => {
                            const isSelected = form.interests.includes(i);
                            return (
                              <motion.button
                                key={i}
                                type="button"
                                onClick={() => toggleInterest(i)}
                                whileTap={{ scale: 0.9 }}
                                animate={isSelected ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                                transition={{ duration: 0.25 }}
                                className={`px-4 py-2 rounded-full text-xs font-bold border transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                                  isSelected
                                    ? 'bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] border-[#FF6A39] text-white shadow-[0_4px_14px_rgba(255,106,57,0.3)]'
                                    : 'bg-white/60 border-black/5 text-[#1C1917]/70 hover:border-[#FF6A39]/30 hover:bg-white hover:shadow-sm'
                                }`}
                              >
                                <span>{i}</span>
                                {isSelected && (
                                  <motion.span
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    className="w-3.5 h-3.5 rounded-full bg-white/30 flex items-center justify-center"
                                  >
                                    <svg width="6" height="5" viewBox="0 0 8 6" fill="none"><path d="M1 3L3 5L7 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                  </motion.span>
                                )}
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  {/* Live counter */}
                  <div className="flex items-center justify-between mt-4">
                    <p className="text-xs font-bold text-[#1C1917]/40">{form.interests.length}/10 selected</p>
                    {form.interests.length >= 3 ? (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="text-[10px] font-black text-[#FF6A39] bg-[#FF6A39]/10 px-2.5 py-1 rounded-full"
                      >
                        ✓ Good to go!
                      </motion.span>
                    ) : (
                      <span className="text-[10px] font-bold text-[#1C1917]/30">Pick {3 - form.interests.length} more</span>
                    )}
                  </div>

                </div>
              )}

              {/* Step 12 — Prompts */}
              {step === 12 && (
                <div className="flex flex-col gap-5">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <HelpCircle size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Your Prompts</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Answer 3 questions. Let your personality shine</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-5">
                    {form.prompts.map((p, i) => (
                      <div key={i} className="bg-gradient-to-br from-[#FFFDF9] to-[#FFF5F2] border border-[#FF6A39]/10 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">

                        <div className="flex items-center gap-2">
                          <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#FF6A39]/10 text-xs font-extrabold text-[#FF6A39]">{i + 1}</span>
                          <span className="text-xs font-bold text-[#FF6A39] uppercase tracking-wider">Choose a question</span>
                        </div>

                        <CustomSelect
                          value={p.question}
                          onChange={val => {
                            const prompts = [...form.prompts];
                            prompts[i] = { ...prompts[i], question: val };
                            set('prompts', prompts);
                          }}
                          options={PROMPTS_LIST}
                          placeholder="Select a prompt question"
                        />

                        <div className="flex flex-col gap-1.5">
                          <label className="block text-[10px] font-bold text-[#1C1917]/50 uppercase tracking-wider px-1">Your Answer</label>
                          <textarea
                            value={p.answer}
                            onChange={e => {
                              const prompts = [...form.prompts];
                              prompts[i] = { ...prompts[i], answer: e.target.value.slice(0, 150) };
                              set('prompts', prompts);
                            }}
                            placeholder="Write your answer..."
                            className="w-full min-h-[76px] p-3.5 rounded-2xl border border-black/5 bg-white/40 focus:bg-white focus:border-[#FF6A39] transition-all duration-300 text-sm font-medium outline-none resize-none"
                          />
                          <p className="text-right text-[9px] font-bold text-[#1C1917]/35 px-1">{p.answer.length}/150</p>
                        </div>

                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 13 — Photos */}
              {step === 13 && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-4">
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
                      className="w-14 h-14 flex-shrink-0 rounded-2xl bg-gradient-to-br from-[#FF6A39]/15 to-[#581C3F]/10 border border-[#FF6A39]/20 flex items-center justify-center shadow-sm"
                    >
                      <Camera size={22} className="text-[#FF6A39]" />
                    </motion.div>
                    <div>
                      <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-0.5">Your Photos</h2>
                      <p className="text-sm font-medium text-[#1C1917]/50">Upload 2–6 photos. First one will be your cover photo.</p>
                    </div>
                  </div>
                  
                  <div className="mb-5 bg-[#FF5A26]/5 border border-[#FF5A26]/10 rounded-2xl p-4 flex items-start gap-2.5">
                    <AlertTriangle size={18} className="text-[#FF6A39] mt-0.5 flex-shrink-0" />
                    <p className="text-xs font-bold text-red-900 leading-relaxed">
                      Do NOT upload fake, random, or stock photos. Upload your real, clear face photos only — fake profiles are instantly rejected.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {Array.from({ length: 6 }).map((_, i) => {
                      const item = form.photos[i];
                      const url = item ? (typeof item === 'string' ? item : URL.createObjectURL(item)) : null;
                      const isMain = i === 0;
                      return (
                        <div 
                          key={i} 
                          onClick={() => { if (!item) document.getElementById('photo-upload')?.click(); }}
                          className={`aspect-[3/4] rounded-3xl overflow-hidden relative cursor-pointer group transition-all duration-300 hover:scale-[1.02] shadow-sm ${
                            url
                              ? isMain 
                                ? 'border-4 border-[#FF6A39] shadow-[0_8px_20px_rgba(255,106,57,0.2)]'
                                : 'border border-black/5'
                              : 'border-2 border-dashed border-[#FF6A39]/30 bg-white/30 hover:border-[#FF6A39]/60 hover:bg-white/50'
                          }`}
                        >
                          {url ? (
                            <>
                              <img src={url} alt="" className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
                                <button 
                                  type="button" 
                                  onClick={e => { e.stopPropagation(); removePhoto(i); }}
                                  className="bg-red-500 hover:bg-red-600 text-white rounded-full p-2.5 transition-all duration-200 hover:scale-110 shadow-lg"
                                >
                                  <X size={16} />
                                </button>
                              </div>
                              {isMain && (
                                <div className="absolute bottom-3 left-3 bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] text-white text-[9px] font-black px-2.5 py-1 rounded-full shadow-md tracking-wider">
                                  PRIMARY
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="flex flex-col items-center justify-center h-full gap-2 p-3 text-center">
                              <div className="w-10 h-10 rounded-full bg-[#FF6A39]/10 flex items-center justify-center text-[#FF6A39]">
                                <Camera size={18} />
                              </div>
                              <span className="text-[11px] font-bold text-[#1C1917]/50">Add Photo</span>
                              {isMain && <span className="text-[8px] font-bold text-[#FF6A39] tracking-wider uppercase">Cover</span>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <input id="photo-upload" type="file" accept="image/*" multiple onChange={handlePhotoAdd} className="hidden" />
                  <button type="button" onClick={() => document.getElementById('photo-upload')?.click()} className="btn-secondary w-full mt-6 bg-white/60 hover:bg-white border-black/5 hover:border-black/10 py-3.5 rounded-full font-bold transition-all duration-300">
                    + Upload Photos
                  </button>
                </div>
              )}

              {/* Step 14 — Preview */}
              {step === 14 && (
                <div className="flex flex-col gap-6">
                  <div className="text-center">
                    <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-1">Looks Perfect, {form.full_name}!</h2>
                    <p className="text-sm font-medium text-[#1C1917]/60 leading-relaxed max-w-sm mx-auto">
                      Here is a preview of your profile. Click Complete below when you're ready!
                    </p>
                  </div>

                  {/* Profile Card Mockup */}
                  <div className="border border-[#1C1917]/10 rounded-[32px] overflow-hidden bg-[#FCFBF7] shadow-xl max-w-md mx-auto w-full relative max-h-[460px] overflow-y-auto">
                    
                    {/* 1. Main Cover Photo */}
                    <div className="w-full aspect-[4/5] relative">
                      {form.photos[0] ? (
                        <img
                          src={typeof form.photos[0] === 'string' ? form.photos[0] : URL.createObjectURL(form.photos[0])}
                          alt="Cover"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#FF6A39]/10 flex items-center justify-center text-[#FF6A39]/50">No Cover Photo</div>
                      )}
                      {/* Overlay for text */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      
                      {/* Name, Age, Location */}
                      <div className="absolute bottom-6 left-6 right-6 text-white flex flex-col gap-1">
                        <div className="flex items-baseline gap-2">
                          <span className="font-serif text-3xl font-extrabold">{form.full_name}</span>
                          <span className="text-2xl font-medium text-white/95">{form.age}</span>
                        </div>
                        {form.city && (
                          <div className="flex items-center gap-1.5 text-white/80 text-xs font-bold uppercase tracking-wider mt-1">
                            <MapPin size={12} className="text-[#FF6A39]" />
                            {form.city}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 2. Scrollable details inside the mock container */}
                    <div className="p-6 flex flex-col gap-6">
                      
                      {/* Relationship Goal & Bio */}
                      <div className="flex flex-col gap-3">
                        {form.looking_for && (
                          <div className="inline-flex self-start items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FF6A39]/10 border border-[#FF6A39]/20 text-[#FF6A39] text-xs font-black uppercase tracking-wider">
                            <span>{form.looking_for}</span>
                          </div>
                        )}
                        {form.bio && (
                          <p className="text-sm font-medium text-[#1C1917]/85 leading-relaxed bg-white/60 border border-black/5 p-4 rounded-2xl italic">
                            "{form.bio}"
                          </p>
                        )}
                      </div>

                      {/* Prompt 1 */}
                      {form.prompts[0]?.answer.trim() && (
                        <div className="bg-[#FFF5F2] border border-[#FF6A39]/10 rounded-2xl p-5 shadow-sm">
                          <p className="font-serif italic text-xs text-[#FF6A39] font-bold mb-1.5">"{form.prompts[0].question}"</p>
                          <p className="font-serif italic text-base text-[#1C1917] font-medium leading-relaxed">
                            {form.prompts[0].answer}
                          </p>
                        </div>
                      )}

                      {/* Interests Badges */}
                      {form.interests.length > 0 && (
                        <div className="flex flex-col gap-2.5">
                          <h4 className="text-[10px] font-black text-[#1C1917]/40 uppercase tracking-widest">My Interests</h4>
                          <div className="flex flex-wrap gap-1.5">
                            {form.interests.map(i => (
                              <div key={i} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-black/5 shadow-sm text-xs font-bold text-[#1C1917]/85">
                                <span>{i}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Basic Vitals Badge list */}
                      <div className="flex flex-col gap-2.5">
                        <h4 className="text-[10px] font-black text-[#1C1917]/40 uppercase tracking-widest">About Me</h4>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            form.height ? `Height: ${form.height}` : null,
                            form.occupation ? `Work: ${form.occupation}` : null,
                            form.education ? `Education: ${form.education}` : null,
                            form.college_name ? `College: ${form.college_name}` : null,
                            form.mother_tongue ? `Tongue: ${form.mother_tongue}` : null,
                            form.zodiac ? `Zodiac: ${form.zodiac}` : null,
                            form.religion ? `Religion: ${form.religion}` : null,
                            form.diet ? `Diet: ${form.diet}` : null,
                            form.drinking ? `Alcohol: ${form.drinking}` : null,
                            form.smoking ? `Smoke: ${form.smoking}` : null,
                            form.pets ? `Pets: ${form.pets}` : null,
                            form.political_views ? `Politics: ${form.political_views}` : null,
                          ].filter(Boolean).map((vital, idx) => (
                            <div key={idx} className="px-3 py-1.5 rounded-full bg-white border border-black/5 shadow-sm text-xs font-bold text-[#1C1917]/75">
                              {vital}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Prompt 2 */}
                      {form.prompts[1]?.answer.trim() && (
                        <div className="bg-[#FFF5F2] border border-[#FF6A39]/10 rounded-2xl p-5 shadow-sm">
                          <p className="font-serif italic text-xs text-[#FF6A39] font-bold mb-1.5">"{form.prompts[1].question}"</p>
                          <p className="font-serif italic text-base text-[#1C1917] font-medium leading-relaxed">
                            {form.prompts[1].answer}
                          </p>
                        </div>
                      )}

                      {/* Remaining Photos Grid */}
                      {form.photos.slice(1).length > 0 && (
                        <div className="flex flex-col gap-2.5">
                          <h4 className="text-[10px] font-black text-[#1C1917]/40 uppercase tracking-widest">More Photos</h4>
                          <div className="grid grid-cols-2 gap-3">
                            {form.photos.slice(1).map((photo, idx) => {
                              const url = typeof photo === 'string' ? photo : URL.createObjectURL(photo);
                              return (
                                <div key={idx} className="aspect-[3/4] rounded-2xl overflow-hidden border border-black/5 shadow-sm">
                                  <img src={url} alt="" className="w-full h-full object-cover" />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Prompt 3 */}
                      {form.prompts[2]?.answer.trim() && (
                        <div className="bg-[#FFF5F2] border border-[#FF6A39]/10 rounded-2xl p-5 shadow-sm">
                          <p className="font-serif italic text-xs text-[#FF6A39] font-bold mb-1.5">"{form.prompts[2].question}"</p>
                          <p className="font-serif italic text-base text-[#1C1917] font-medium leading-relaxed">
                            {form.prompts[2].answer}
                          </p>
                        </div>
                      )}

                    </div>
                  </div>
                </div>
              )}

            </motion.div>
          </AnimatePresence>

          {/* Navigation Controls */}
          <div className="flex justify-between items-center mt-6 gap-4 border-t border-black/5 pt-6 w-full">
            {step > 0 ? (
              <button type="button" onClick={handleBackStep} className="btn-secondary flex items-center gap-1.5 px-6 py-3 rounded-full text-sm font-bold border border-black/5 hover:border-black/10 transition-all duration-300">
                <ArrowLeft size={16} /> Back
              </button>
            ) : (
              <Link href="/login" className="text-xs font-black text-[#FF6A39] hover:text-[#E05325] transition-colors py-3">
                Have an account? Login
              </Link>
            )}
            {step < STEPS.length - 1 ? (
              <button 
                type="button" 
                onClick={handleNextStep} 
                disabled={!canNext() || loading} 
                className="btn-primary flex items-center gap-1.5 bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] hover:from-[#FF8E66] hover:to-[#FF6B3B] text-white px-7 py-3 rounded-full font-bold shadow-[0_10px_20px_rgba(255,106,57,0.25)] transition-all duration-300 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
              >
                {loading ? 'Validating...' : <>Continue <ArrowRight size={16} /></>}
              </button>
            ) : (
              <button 
                type="button" 
                onClick={handleSubmit} 
                disabled={loading} 
                className="btn-primary flex items-center gap-1.5 bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] hover:from-[#FF8E66] hover:to-[#FF6B3B] text-white px-7 py-3 rounded-full font-bold shadow-[0_10px_20px_rgba(255,106,57,0.25)] transition-all duration-300 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
              >
                {loading ? 'Creating...' : <><Check size={16} /> Complete Profile</>}
              </button>
            )}
          </div>

        </div>

        <p className="text-center text-xs font-bold text-[#1C1917]/35 mt-5">
          By signing up you agree to our Terms of Service
        </p>
      </div>

      {cropImageSrc && currentCropFile && (
        <ImageCropper
          imageSrc={cropImageSrc}
          fileName={currentCropFile.name}
          onCrop={handleCropComplete}
          onCancel={handleCropCancel}
        />
      )}
    </div>
  );
}
