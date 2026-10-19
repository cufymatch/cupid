'use client';
import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Download, X, Sparkles, CheckCircle2 } from 'lucide-react';
import { isNativeApp } from '@/lib/isNativeApp';

export default function InstallPwaBanner() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [inNativeApp, setInNativeApp] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window === 'undefined') return;

    if (isNativeApp()) {
      setInNativeApp(true);
      return;
    }

    // Check if user dismissed this session
    if (sessionStorage.getItem('cupid_apk_banner_dismissed')) {
      setIsDismissed(true);
      return;
    }

    // Check if currently running in PWA standalone mode
    const inStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    setIsStandalone(inStandalone);
  }, []);

  // Never render during SSR or in native app or on signup, login, or admin routes
  if (
    !mounted ||
    inNativeApp ||
    isNativeApp() ||
    isDismissed ||
    pathname?.startsWith('/signup') ||
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/admin')
  ) {
    return null;
  }

  const handleDownloadClick = () => {
    setDownloadStarted(true);
    setTimeout(() => {
      setDownloadStarted(false);
    }, 4000);
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('cupid_apk_banner_dismissed', 'true');
    }
  };

  return (
    <>
      {/* Direct Android APK Download Notification Banner */}
      <div className="fixed bottom-4 left-4 right-4 z-40 max-w-[440px] mx-auto bg-neutral-950/95 backdrop-blur-md rounded-2xl p-3.5 flex items-center justify-between gap-3 text-white border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.45)] animate-in fade-in slide-in-from-bottom-3 duration-300">
        <div className="flex items-center gap-3 min-w-0">
          {/* Android Robot & Cupid Brand Icon */}
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(255,106,57,0.35)]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="text-white">
              <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.551 0 .9993.4482.9993.9993s-.4483.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993s-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5838 8.4116 13.854 8 12 8s-3.5838.4116-5.1368 1.1396L4.8409 5.6366a.416.416 0 00-.5676-.1521.416.416 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3432-4.1021-2.6889-7.5743-6.1185-9.4396"/>
            </svg>
          </div>

          <div className="min-w-0">
            <div className="text-[13px] font-extrabold truncate flex items-center gap-1.5">
              <span>{isStandalone ? 'Upgrade to Cupid Native App' : 'Get the Official Cupid App'}</span>
              <span className="px-1.5 py-0.5 rounded-md bg-[#FF6A39]/20 text-[#FF6A39] text-[9px] font-black uppercase tracking-wider">
                APK
              </span>
            </div>
            <div className="text-[11px] text-gray-300 truncate font-medium">
              {downloadStarted
                ? 'Downloading Cupid.apk...'
                : isStandalone
                ? 'Switch from web shortcut to real Android APK'
                : 'Direct download · 120Hz smooth · Instant alerts'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/cupid.apk"
            download="Cupid.apk"
            onClick={handleDownloadClick}
            className="px-3.5 py-2 rounded-full bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] hover:from-[#FF8E66] hover:to-[#FF6B3B] text-white text-xs font-black flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
          >
            {downloadStarted ? (
              <>
                <CheckCircle2 size={13} className="text-white animate-spin" />
                <span>Downloading</span>
              </>
            ) : (
              <>
                <Download size={13} />
                <span>Download</span>
              </>
            )}
          </a>

          <button
            onClick={handleDismiss}
            className="p-1.5 text-gray-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Dismiss banner"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </>
  );
}
