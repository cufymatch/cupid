'use client';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MOTION_DURATION, MOTION_EASE } from '@/lib/motion';
import { X, ArrowLeft, MapPin, Check, ShieldCheck, Mic, Sparkles } from 'lucide-react';
import { ScreenScroll } from '@/components/AppShell';

export interface PreferencesFilters {
  gender: string;
  city: string;
  looking_for: string;
  minAge: string;
  maxAge: string;
  distance?: string;
  verifiedOnly?: boolean;
  hasVoice?: boolean;
  drinking?: string;
  smoking?: string;
  diet?: string;
  zodiac?: string;
}

interface PreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: PreferencesFilters;
  onApply: (newFilters: PreferencesFilters) => void;
  onReset: () => void;
}

export default function PreferencesModal({
  isOpen,
  onClose,
  filters,
  onApply,
  onReset,
}: PreferencesModalProps) {
  const [mounted, setMounted] = useState(false);
  const [minAge, setMinAge] = useState(parseInt(filters.minAge) || 20);
  const [maxAge, setMaxAge] = useState(parseInt(filters.maxAge) || 35);
  const [distance, setDistance] = useState(parseInt(filters.distance || '30') || 30);
  const [gender, setGender] = useState(filters.gender || '');
  const [city, setCity] = useState(filters.city || '');
  const [lookingFor, setLookingFor] = useState(filters.looking_for || '');
  const [verifiedOnly, setVerifiedOnly] = useState(Boolean(filters.verifiedOnly));
  const [hasVoice, setHasVoice] = useState(Boolean(filters.hasVoice));
  const [drinking, setDrinking] = useState(filters.drinking || '');
  const [smoking, setSmoking] = useState(filters.smoking || '');
  const [diet, setDiet] = useState(filters.diet || '');
  const [zodiac, setZodiac] = useState(filters.zodiac || '');

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync internal state when opened or filters prop change
  useEffect(() => {
    if (isOpen) {
      setMinAge(parseInt(filters.minAge) || 20);
      setMaxAge(parseInt(filters.maxAge) || 35);
      setDistance(parseInt(filters.distance || '30') || 30);
      setGender(filters.gender || '');
      setCity(filters.city || '');
      setLookingFor(filters.looking_for || '');
      setVerifiedOnly(Boolean(filters.verifiedOnly));
      setHasVoice(Boolean(filters.hasVoice));
      setDrinking(filters.drinking || '');
      setSmoking(filters.smoking || '');
      setDiet(filters.diet || '');
      setZodiac(filters.zodiac || '');
    }
  }, [isOpen, filters]);

  // Lock background body scroll while modal is active
  useEffect(() => {
    if (isOpen) {
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = origOverflow;
      };
    }
  }, [isOpen]);

  // Handle ESC key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Percentage calculations for dual age slider (18 - 60)
  const minAgePct = Math.max(0, Math.min(100, ((minAge - 18) / (60 - 18)) * 100));
  const maxAgePct = Math.max(0, Math.min(100, ((maxAge - 18) / (60 - 18)) * 100));

  // Percentage for distance slider (1km - 100km)
  const distPct = Math.max(0, Math.min(100, ((distance - 1) / (100 - 1)) * 100));

  const handleMinAgeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.min(Number(e.target.value), maxAge - 1);
    setMinAge(val);
  };

  const handleMaxAgeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(Number(e.target.value), minAge + 1);
    setMaxAge(val);
  };

  const handleApply = () => {
    onApply({
      gender,
      city,
      looking_for: lookingFor,
      minAge: minAge.toString(),
      maxAge: maxAge.toString(),
      distance: distance.toString(),
      verifiedOnly,
      hasVoice,
      drinking,
      smoking,
      diet,
      zodiac,
    });
    onClose();
  };

  const handleClear = () => {
    setMinAge(18);
    setMaxAge(60);
    setDistance(50);
    setGender('');
    setCity('');
    setLookingFor('');
    setVerifiedOnly(false);
    setHasVoice(false);
    setDrinking('');
    setSmoking('');
    setDiet('');
    setZodiac('');
    onReset();
    onClose();
  };

  const POPULAR_CITIES = ['Delhi NCR', 'Mumbai', 'Bengaluru', 'Jaipur', 'Pune', 'Chandigarh', 'Hyderabad'];

  if (!mounted) return null;

  const modalMarkup = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
          className="fixed inset-0 h-[100dvh] z-[10000005] flex flex-col bg-[#FCFBF7] text-[#1C1917] font-sans overflow-hidden overscroll-none"
        >
          {/* ─── Top Sticky Header Bar with Sleek Back Arrow ─── */}
          <header className="w-full h-16 px-4 sm:px-6 border-b border-black/8 bg-white/95 flex items-center justify-between flex-shrink-0 z-20">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#1C1917] transition-all cursor-pointer active:scale-90"
                aria-label="Back to browse"
              >
                <ArrowLeft size={18} className="stroke-[2.5]" />
              </button>
              
              <div>
                <h2 className="text-base sm:text-lg font-black tracking-tight text-[#1C1917] leading-none">
                  Preferences
                </h2>
                <p className="text-[11px] font-semibold text-[#1C1917]/50 mt-0.5">
                  Refine your Cupid discoveries
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClear}
              className="text-xs font-bold text-[#FF6A39] hover:underline transition-colors px-2.5 py-1.5 rounded-lg hover:bg-[#FF6A39]/10 cursor-pointer"
            >
              Reset all
            </button>
          </header>

        {/* ─── Scrollable Filter Content ─── */}
        <ScreenScroll className="px-5 py-6 sm:px-8 max-w-2xl w-full mx-auto pb-8 space-y-8 scroll-smooth">
          
          {/* 1. Who would you like to meet? (Interested In) */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 border border-black/6 shadow-xs">
            <h3 className="text-lg font-black text-[#1C1917] tracking-tight">
              Interested in
            </h3>
            <p className="text-xs text-[#1C1917]/55 font-medium mt-0.5 mb-4">
              Select who you'd like to discover on Cupid
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { value: '', label: 'Everyone' },
                { value: 'woman', label: 'Women' },
                { value: 'man', label: 'Men' },
                { value: 'non-binary', label: 'Non-binary' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGender(opt.value)}
                  className={`py-3 px-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer text-center ${
                    gender === opt.value
                      ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-sm'
                      : 'bg-[#FCFBF7] text-[#1C1917]/70 border-black/8 hover:border-black/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* 2. Age Range Dual Slider */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 border border-black/6 shadow-xs">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-black text-[#1C1917] tracking-tight">
                Age Range
              </h3>
              <span className="text-sm font-black text-[#FF6A39] bg-[#FF6A39]/10 px-3 py-1 rounded-full">
                {minAge} – {maxAge} years
              </span>
            </div>
            <p className="text-xs text-[#1C1917]/55 font-medium mb-6">
              Find singles within your preferred age group
            </p>

            {/* Slider Track Container */}
            <div className="relative w-full h-10 flex items-center select-none px-2">
              {/* Background Ruler Track */}
              <div className="ruler-tick-track h-3.5 w-full rounded-sm opacity-55" />

              {/* Active Range Pill Bar */}
              <div
                style={{
                  left: `${minAgePct}%`,
                  width: `${maxAgePct - minAgePct}%`,
                }}
                className="absolute h-5 rounded-full bg-[#1C1917] pointer-events-none transition-all duration-75"
              />

              {/* Left Handle */}
              <div
                style={{ left: `${minAgePct}%` }}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#1C1917] border-2 border-white shadow-md flex items-center justify-center pointer-events-none transition-all duration-75 z-10"
              >
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>

              {/* Right Handle */}
              <div
                style={{ left: `${maxAgePct}%` }}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#1C1917] border-2 border-white shadow-md flex items-center justify-center pointer-events-none transition-all duration-75 z-10"
              >
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>

              {/* Dual Interactive Sliders */}
              <input
                type="range"
                min="18"
                max="60"
                value={minAge}
                onChange={handleMinAgeChange}
                className="range-slider-thumb absolute inset-0 w-full h-full z-20"
              />
              <input
                type="range"
                min="18"
                max="60"
                value={maxAge}
                onChange={handleMaxAgeChange}
                className="range-slider-thumb absolute inset-0 w-full h-full z-20"
              />
            </div>
            <div className="flex justify-between items-center text-[11px] font-bold text-[#1C1917]/40 mt-1 px-1">
              <span>18 yrs</span>
              <span>60 yrs</span>
            </div>
          </section>

          {/* 3. Distance Radius Slider */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 border border-black/6 shadow-xs">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-black text-[#1C1917] tracking-tight">
                Maximum Distance
              </h3>
              <span className="text-sm font-black text-[#FF6A39] bg-[#FF6A39]/10 px-3 py-1 rounded-full">
                Within {distance} km
              </span>
            </div>
            <p className="text-xs text-[#1C1917]/55 font-medium mb-6">
              Only see profiles located within this radius
            </p>

            <div className="relative w-full h-10 flex items-center select-none px-2">
              <div className="ruler-tick-track h-3.5 w-full rounded-sm opacity-55" />
              <div
                style={{ left: 0, width: `${distPct}%` }}
                className="absolute h-5 rounded-full bg-[#1C1917] pointer-events-none transition-all duration-75"
              />
              <div
                style={{ left: `${distPct}%` }}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#1C1917] border-2 border-white shadow-md flex items-center justify-center pointer-events-none transition-all duration-75 z-10"
              >
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
              <input
                type="range"
                min="1"
                max="100"
                value={distance}
                onChange={(e) => setDistance(Number(e.target.value))}
                className="range-slider-thumb absolute inset-0 w-full h-full z-20"
              />
            </div>
            <div className="flex justify-between items-center text-[11px] font-bold text-[#1C1917]/40 mt-1 px-1">
              <span>1 km</span>
              <span>100 km</span>
            </div>
          </section>

          {/* 4. Quality & Verification Toggles */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 border border-black/6 shadow-xs space-y-4">
            <h3 className="text-lg font-black text-[#1C1917] tracking-tight mb-2">
              Trust & Media Filters
            </h3>

            {/* Verified Profiles Only Toggle */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FCFBF7] border border-black/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 flex-shrink-0">
                  <ShieldCheck size={22} className="fill-emerald-100 text-emerald-600" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#1C1917]">Verified Profiles Only</h4>
                  <p className="text-[11px] text-[#1C1917]/55 font-medium">Only show members with approved photo verification</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVerifiedOnly(!verifiedOnly)}
                className={`w-13 h-7.5 rounded-full p-1 transition-colors cursor-pointer flex items-center ${
                  verifiedOnly ? 'bg-emerald-500 justify-end' : 'bg-black/15 justify-start'
                }`}
              >
                <motion.div layout className="w-5.5 h-5.5 rounded-full bg-white shadow-sm" />
              </button>
            </div>

            {/* Has Voice Prompt Toggle */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FCFBF7] border border-black/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF5F2] text-[#FF6A39] flex items-center justify-center border border-[#FF6A39]/15 flex-shrink-0">
                  <Mic size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#1C1917]">Has Voice Prompt</h4>
                  <p className="text-[11px] text-[#1C1917]/55 font-medium">Only show singles with a voice note recorded</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHasVoice(!hasVoice)}
                className={`w-13 h-7.5 rounded-full p-1 transition-colors cursor-pointer flex items-center ${
                  hasVoice ? 'bg-[#FF6A39] justify-end' : 'bg-black/15 justify-start'
                }`}
              >
                <motion.div layout className="w-5.5 h-5.5 rounded-full bg-white shadow-sm" />
              </button>
            </div>
          </section>

          {/* 5. City Search & Popular Cities */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 border border-black/6 shadow-xs">
            <h3 className="text-lg font-black text-[#1C1917] tracking-tight">
              City
            </h3>
            <p className="text-xs text-[#1C1917]/55 font-medium mt-0.5 mb-3">
              Search singles in a specific metropolitan city
            </p>

            <div className="relative mb-3">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Search city e.g. Mumbai, Delhi, Jaipur..."
                className="w-full h-[52px] pl-11 pr-4 rounded-2xl bg-[#FCFBF7] border border-black/10 text-sm font-bold text-[#1C1917] placeholder:text-[#1C1917]/35 focus:border-[#FF6A39] outline-none shadow-2xs"
              />
              <MapPin size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#FF6A39]" />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {POPULAR_CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCity(city === c ? '' : c)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    city.toLowerCase() === c.toLowerCase()
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-[#FCFBF7] text-[#1C1917]/70 border-black/8 hover:border-black/20'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </section>

          {/* 6. Looking For / Relationship Intent */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 border border-black/6 shadow-xs">
            <h3 className="text-lg font-black text-[#1C1917] tracking-tight">
              Looking For
            </h3>
            <p className="text-xs text-[#1C1917]/55 font-medium mt-0.5 mb-3">
              Match with people who share the same relationship intent
            </p>
            <div className="flex flex-wrap gap-2">
              {['', 'Something Serious', 'Open to Dating', 'Life Partner', 'Marriage', 'Casual'].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setLookingFor(opt)}
                  className={`px-4 py-2.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                    lookingFor === opt
                      ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-sm'
                      : 'bg-[#FCFBF7] text-[#1C1917]/70 border-black/8 hover:border-black/20'
                  }`}
                >
                  {opt || 'Any Intent'}
                </button>
              ))}
            </div>
          </section>

          {/* 7. Lifestyle & Habits (Drinking, Smoking, Diet) */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 border border-black/6 shadow-xs space-y-5">
            <h3 className="text-lg font-black text-[#1C1917] tracking-tight">
              Lifestyle Habits
            </h3>

            {/* Drinking */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1917]/60 mb-2">
                Drinking
              </label>
              <div className="flex flex-wrap gap-2">
                {['', 'Never', 'Socially', 'Regularly'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDrinking(opt)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      drinking === opt
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-[#FCFBF7] text-[#1C1917]/70 border-black/8 hover:border-black/20'
                    }`}
                  >
                    {opt || 'Any'}
                  </button>
                ))}
              </div>
            </div>

            {/* Smoking */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1917]/60 mb-2">
                Smoking
              </label>
              <div className="flex flex-wrap gap-2">
                {['', 'Never', 'Socially', 'Regularly'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSmoking(opt)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      smoking === opt
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-[#FCFBF7] text-[#1C1917]/70 border-black/8 hover:border-black/20'
                    }`}
                  >
                    {opt || 'Any'}
                  </button>
                ))}
              </div>
            </div>

            {/* Diet */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1917]/60 mb-2">
                Diet
              </label>
              <div className="flex flex-wrap gap-2">
                {['', 'Vegetarian', 'Non-vegetarian', 'Vegan'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDiet(opt)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      diet === opt
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-[#FCFBF7] text-[#1C1917]/70 border-black/8 hover:border-black/20'
                    }`}
                  >
                    {opt || 'Any'}
                  </button>
                ))}
              </div>
            </div>

            {/* Zodiac */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1917]/60 mb-2">
                Zodiac Sign
              </label>
              <div className="flex flex-wrap gap-1.5">
                {['', 'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setZodiac(opt)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      zodiac === opt
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-[#FCFBF7] text-[#1C1917]/70 border-black/8 hover:border-black/20'
                    }`}
                  >
                    {opt || 'Any'}
                  </button>
                ))}
              </div>
            </div>
          </section>

        </ScreenScroll>

        {/* ─── Normal Flex Footer Apply Button Bar (never jumps on keyboard open) ─── */}
        <footer className="shrink-0 bg-white/95 border-t border-black/8 p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] z-20 shadow-[0_-8px_30px_rgba(0,0,0,0.08)]">
          <div className="max-w-2xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={handleClear}
              className="h-13 px-5 rounded-2xl bg-black/5 hover:bg-black/10 text-xs font-extrabold text-[#1C1917] transition-all cursor-pointer flex-shrink-0 active:scale-95"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="flex-1 h-13 rounded-2xl text-white font-extrabold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(255,90,38,0.36)] transition-all active:scale-[0.98] hover:brightness-105 cursor-pointer"
              style={{
                background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)',
              }}
            >
              <span>Apply Changes</span>
            </button>
          </div>
        </footer>

        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalMarkup, document.body);
}
