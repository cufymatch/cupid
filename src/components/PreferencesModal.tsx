'use client';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MapPin, Check } from 'lucide-react';

export interface PreferencesFilters {
  gender: string;
  city: string;
  looking_for: string;
  minAge: string;
  maxAge: string;
  distance?: string;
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
  const [minAge, setMinAge] = useState(parseInt(filters.minAge) || 21);
  const [maxAge, setMaxAge] = useState(parseInt(filters.maxAge) || 35);
  const [distance, setDistance] = useState(parseInt(filters.distance || '25') || 25);
  const [gender, setGender] = useState(filters.gender || '');
  const [city, setCity] = useState(filters.city || '');
  const [lookingFor, setLookingFor] = useState(filters.looking_for || '');

  // Sync internal state when opened or filters prop change
  useEffect(() => {
    if (isOpen) {
      setMinAge(parseInt(filters.minAge) || 21);
      setMaxAge(parseInt(filters.maxAge) || 35);
      setDistance(parseInt(filters.distance || '25') || 25);
      setGender(filters.gender || '');
      setCity(filters.city || '');
      setLookingFor(filters.looking_for || '');
    }
  }, [isOpen, filters]);

  if (!isOpen) return null;

  // Percentage calculations for dual age slider
  const minAgePct = Math.max(0, Math.min(100, ((minAge - 18) / (60 - 18)) * 100));
  const maxAgePct = Math.max(0, Math.min(100, ((maxAge - 18) / (60 - 18)) * 100));

  // Percentage for distance slider (1km - 50km)
  const distPct = Math.max(0, Math.min(100, ((distance - 1) / (50 - 1)) * 100));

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
    });
    onClose();
  };

  const handleClear = () => {
    setMinAge(18);
    setMaxAge(60);
    setDistance(40);
    setGender('');
    setCity('');
    setLookingFor('');
    onReset();
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 60 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-lg bg-[#FCFBF7] rounded-t-[36px] sm:rounded-[36px] border border-black/10 shadow-[0_24px_70px_rgba(28,25,23,0.3)] max-h-[90vh] overflow-y-auto px-6 py-6 sm:px-8 sm:py-8 font-sans flex flex-col justify-between"
        >
          {/* Mobile Top Drag Indicator */}
          <div className="w-12 h-1.5 rounded-full bg-black/15 mx-auto mb-3 sm:hidden" />

          {/* Header Bar */}
          <div className="flex items-center justify-between pb-3 border-b border-black/5">
            <button
              type="button"
              onClick={handleClear}
              className="text-xs font-bold text-[#1C1917]/50 hover:text-[#FF6A39] transition-colors cursor-pointer"
            >
              Clear all
            </button>
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#1C1917]/40">
              Preferences
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center text-[#1C1917] transition-all cursor-pointer"
              aria-label="Close preferences"
            >
              <X size={16} className="stroke-[2.5]" />
            </button>
          </div>

          <div className="flex flex-col gap-8 my-5">
            {/* ───────────────────────────────────────────────────────────── */}
            {/* 1. Who would you like to meet? (Age Range Dual Slider) */}
            {/* ───────────────────────────────────────────────────────────── */}
            <div>
              <h3 className="text-2xl sm:text-[28px] font-extrabold text-[#1C1917] tracking-tight leading-tight">
                Who would you like to meet?
              </h3>
              <p className="text-xs sm:text-sm text-[#1C1917]/55 font-medium mt-1 mb-5">
                Choose an age range that feels right for you.
              </p>

              {/* Age Value Labels */}
              <div className="relative w-full h-8 mb-2">
                <span
                  style={{ left: `${minAgePct}%`, transform: 'translateX(-50%)' }}
                  className="absolute bottom-0 text-2xl font-black text-[#1C1917] tracking-tight transition-all"
                >
                  {minAge}
                </span>
                <span
                  style={{ left: `${maxAgePct}%`, transform: 'translateX(-50%)' }}
                  className="absolute bottom-0 text-2xl font-black text-[#1C1917] tracking-tight transition-all"
                >
                  {maxAge}
                </span>
              </div>

              {/* Slider Track Container */}
              <div className="relative w-full h-10 flex items-center select-none">
                {/* Background Segmented Ruler Ticks */}
                <div className="ruler-tick-track h-3.5 w-full rounded-sm opacity-55" />

                {/* Active Range Pill Bar */}
                <div
                  style={{
                    left: `${minAgePct}%`,
                    width: `${maxAgePct - minAgePct}%`,
                  }}
                  className="absolute h-5 rounded-full bg-[#1C1917] pointer-events-none transition-all duration-75"
                />

                {/* Left Handle (Double Ring) */}
                <div
                  style={{ left: `${minAgePct}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#1C1917] border-2 border-white shadow-md flex items-center justify-center pointer-events-none transition-all duration-75 z-10"
                >
                  <div className="w-2 h-2 rounded-full bg-white" />
                </div>

                {/* Right Handle (Double Ring) */}
                <div
                  style={{ left: `${maxAgePct}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#1C1917] border-2 border-white shadow-md flex items-center justify-center pointer-events-none transition-all duration-75 z-10"
                >
                  <div className="w-2 h-2 rounded-full bg-white" />
                </div>

                {/* Dual Interactive HTML Range Sliders */}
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

              {/* Gender Preference Chips */}
              <div className="mt-4 flex flex-wrap gap-2">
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
                    className={`px-4 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      gender === opt.value
                        ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-xs'
                        : 'bg-white text-[#1C1917]/70 border-black/10 hover:border-black/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ───────────────────────────────────────────────────────────── */}
            {/* 2. How close should they be? (Distance Slider) */}
            {/* ───────────────────────────────────────────────────────────── */}
            <div>
              <h3 className="text-2xl sm:text-[28px] font-extrabold text-[#1C1917] tracking-tight leading-tight">
                How close should they be?
              </h3>
              <p className="text-xs sm:text-sm text-[#1C1917]/55 font-medium mt-1 mb-5">
                Set the maximum distance for your discoveries.
              </p>

              {/* Distance Value Display */}
              <div className="flex items-baseline justify-center mb-2">
                <span className="text-2xl font-black text-[#1C1917] tracking-tight">
                  +{distance}
                </span>
                <span className="text-sm font-bold text-[#1C1917]/40 ml-1">
                  km
                </span>
              </div>

              {/* Slider Track Container */}
              <div className="relative w-full h-10 flex items-center select-none">
                {/* Background Segmented Ruler Ticks */}
                <div className="ruler-tick-track h-3.5 w-full rounded-sm opacity-55" />

                {/* Active Pill Bar */}
                <div
                  style={{
                    left: 0,
                    width: `${distPct}%`,
                  }}
                  className="absolute h-5 rounded-full bg-[#1C1917] pointer-events-none transition-all duration-75"
                />

                {/* End Handle (Double Ring) */}
                <div
                  style={{ left: `${distPct}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#1C1917] border-2 border-white shadow-md flex items-center justify-center pointer-events-none transition-all duration-75 z-10"
                >
                  <div className="w-2 h-2 rounded-full bg-white" />
                </div>

                {/* Interactive HTML Range Slider */}
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={distance}
                  onChange={(e) => setDistance(Number(e.target.value))}
                  className="range-slider-thumb absolute inset-0 w-full h-full z-20"
                />
              </div>

              {/* Min & Max Labels */}
              <div className="flex justify-between items-center text-xs font-bold text-[#1C1917]/40 mt-1 px-1">
                <span>1 km</span>
                <span>50 km</span>
              </div>
            </div>

            {/* ───────────────────────────────────────────────────────────── */}
            {/* 3. Additional Filters (City & Relationship Goals) */}
            {/* ───────────────────────────────────────────────────────────── */}
            <div className="flex flex-col gap-4 pt-2 border-t border-black/5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1917]/60 mb-2">
                  City
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Delhi, Mumbai, Bengaluru..."
                    className="w-full h-[50px] pl-11 pr-4 rounded-2xl bg-white border border-black/10 text-sm font-bold text-[#1C1917] placeholder:text-[#1C1917]/30 focus:border-[#1C1917] outline-none shadow-xs"
                  />
                  <MapPin size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#1C1917]/40" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1917]/60 mb-2">
                  Looking For
                </label>
                <div className="flex flex-wrap gap-2">
                  {['', 'Something Serious', 'Open to Dating', 'Life Partner', 'Marriage'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setLookingFor(opt)}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        lookingFor === opt
                          ? 'bg-[#1C1917] text-white border-[#1C1917]'
                          : 'bg-white text-[#1C1917]/70 border-black/10 hover:border-black/25'
                      }`}
                    >
                      {opt || 'Any'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ───────────────────────────────────────────────────────────── */}
          {/* Apply Preferences Button (Matching Screenshot in Existing Theme) */}
          {/* ───────────────────────────────────────────────────────────── */}
          <div className="pt-3">
            <button
              type="button"
              onClick={handleApply}
              className="w-full h-[54px] sm:h-[56px] rounded-full text-white font-extrabold text-base tracking-wide flex items-center justify-center shadow-[0_10px_28px_rgba(255,90,38,0.36)] transition-all active:scale-[0.98] hover:brightness-105 cursor-pointer"
              style={{
                background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)',
              }}
            >
              Apply Preferences
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
