'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shield } from 'lucide-react';
import { isNativeApp } from '@/lib/isNativeApp';

export default function CookieBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (pathname?.startsWith('/signup')) return;
    // 1. Don't show inside native app or standalone PWA
    if (isNativeApp()) {
      return;
    }

    const inStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (inStandalone) {
      return;
    }

    // 2. Check if already consented
    const consent = localStorage.getItem('cupid_cookie_consent');
    if (!consent) {
      // Delay presentation slightly so initial page animation finishes smoothly
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem(
      'cupid_cookie_consent',
      JSON.stringify({ essential: true, analytics: true, timestamp: new Date().toISOString() })
    );
    setVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem(
      'cupid_cookie_consent',
      JSON.stringify({ essential: true, analytics: false, timestamp: new Date().toISOString() })
    );
    setVisible(false);
  };

  if (!visible || isNativeApp() || pathname?.startsWith('/signup')) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 z-40 max-w-md mx-auto bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-gray-200 shadow-[0_12px_36px_rgba(0,0,0,0.12)] text-[#1C1917]"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-[#FFF2ED] text-[#FF5722] shrink-0 mt-0.5">
          <Shield size={18} />
        </div>
        <div className="flex-1 text-xs">
          <div className="font-extrabold text-gray-900 mb-1">Privacy &amp; Cookie Preferences</div>
          <p className="text-gray-600 leading-relaxed">
            Cupid uses strictly necessary session cookies to secure your account, protect against bots, and store your matchmaking preferences.{' '}
            <Link href="/privacy" className="text-[#FF5722] font-semibold underline">
              Privacy Policy
            </Link>.
          </p>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              onClick={handleDecline}
              className="px-3 py-1.5 rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50 text-[11px] font-bold transition-all"
            >
              Essential Only
            </button>
            <button
              onClick={handleAccept}
              className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] text-white text-[11px] font-bold shadow-xs hover:opacity-95 transition-all"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
