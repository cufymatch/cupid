'use client';
import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Smartphone, Download, X, Share, PlusSquare, MoreVertical, CheckCircle2 } from 'lucide-react';

export default function InstallPwaBanner() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [installedSuccess, setInstalledSuccess] = useState(false);

  useEffect(() => {
    // 1. Check if user already dismissed banner this session
    if (typeof window === 'undefined') return;
    if (sessionStorage.getItem('cupid_pwa_banner_dismissed')) {
      setIsDismissed(true);
      return;
    }

    // 2. Check if already running in standalone PWA / Native mode
    const inStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (inStandalone) {
      setIsStandalone(true);
      return;
    }

    // 3. Detect iOS
    const ua = window.navigator.userAgent.toLowerCase();
    const isAppleMobile = /iphone|ipad|ipod/.test(ua);
    setIsIOS(isAppleMobile);

    // 4. Capture beforeinstallprompt for Android Chrome
    const handlePrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleInstalled = () => {
      setInstalledSuccess(true);
      setDeferredPrompt(null);
      setTimeout(() => setIsDismissed(true), 3000);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  // NEVER show banner on signup, login, onboarding, or admin to prevent covering buttons
  if (
    isStandalone ||
    isDismissed ||
    pathname?.startsWith('/signup') ||
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/admin')
  ) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          setInstalledSuccess(true);
          setTimeout(() => setIsDismissed(true), 3000);
          return;
        }
      } catch (err) {
        console.error('Install prompt error:', err);
      }
      setDeferredPrompt(null);
    }
    // If deferredPrompt is not ready or failed, show direct platform instructions modal
    setShowGuide(true);
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('cupid_pwa_banner_dismissed', 'true');
    }
  };

  return (
    <>
      {/* Floating Bottom PWA Install Banner */}
      <div className="fixed bottom-4 left-4 right-4 z-40 max-w-[420px] mx-auto bg-neutral-900/95 backdrop-blur-md rounded-2xl p-3.5 flex items-center justify-between gap-3 text-white border border-white/10 shadow-[0_16px_40px_rgba(0,0,0,0.35)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(255,106,57,0.3)]">
            <Smartphone size={20} className="text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-extrabold truncate">
              {installedSuccess ? 'Cupid Installed!' : 'Get the Cupid App'}
            </div>
            <div className="text-[11px] text-gray-400 truncate">
              {installedSuccess ? 'Added to Home Screen' : 'Install for the full native experience'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!installedSuccess && (
            <button
              onClick={handleInstallClick}
              className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer"
            >
              <Download size={13} />
              <span>Install</span>
            </button>
          )}
          <button
            onClick={handleDismiss}
            className="p-1.5 text-gray-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Dismiss banner"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Clear Platform-Specific Install Guide Modal */}
      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 text-gray-900 shadow-2xl border border-black/5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] text-white flex items-center justify-center font-bold shadow-xs">
                  <Download size={18} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base leading-tight">Install Cupid</h3>
                  <p className="text-[11px] text-gray-500 font-medium">Add to your phone&apos;s home screen</p>
                </div>
              </div>
              <button onClick={() => setShowGuide(false)} className="text-gray-400 hover:text-gray-700 p-1.5 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {isIOS ? (
              // iOS Safari Instructions
              <div className="space-y-3 mb-5">
                <p className="text-xs text-gray-600 leading-relaxed font-medium">
                  Follow these 2 quick steps in Safari:
                </p>
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-2xl border border-gray-100">
                  <div className="p-2.5 bg-white rounded-xl text-[#FF5A26] shadow-xs">
                    <Share size={18} />
                  </div>
                  <div className="text-xs">
                    <div className="font-bold text-gray-900">1. Tap the Share icon</div>
                    <div className="text-gray-500 font-medium">Located at the bottom of Safari</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-2xl border border-gray-100">
                  <div className="p-2.5 bg-white rounded-xl text-[#FF6A39] shadow-xs">
                    <PlusSquare size={18} />
                  </div>
                  <div className="text-xs">
                    <div className="font-bold text-gray-900">2. Tap &ldquo;Add to Home Screen&rdquo;</div>
                    <div className="text-gray-500 font-medium">Scroll down and tap Add</div>
                  </div>
                </div>
              </div>
            ) : (
              // Android Chrome Instructions
              <div className="space-y-3 mb-5">
                <p className="text-xs text-gray-600 leading-relaxed font-medium">
                  Follow these quick steps in Chrome:
                </p>
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-2xl border border-gray-100">
                  <div className="p-2.5 bg-white rounded-xl text-[#FF5A26] shadow-xs">
                    <MoreVertical size={18} />
                  </div>
                  <div className="text-xs">
                    <div className="font-bold text-gray-900">1. Tap 3 dots (⋮) menu</div>
                    <div className="text-gray-500 font-medium">Located at the top-right corner of Chrome</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-2xl border border-gray-100">
                  <div className="p-2.5 bg-white rounded-xl text-[#FF6A39] shadow-xs">
                    <Download size={18} />
                  </div>
                  <div className="text-xs">
                    <div className="font-bold text-gray-900">2. Tap &ldquo;Install app&rdquo;</div>
                    <div className="text-gray-500 font-medium">Or &ldquo;Add to Home screen&rdquo;</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 bg-emerald-50 rounded-2xl border border-emerald-100">
                  <div className="p-2.5 bg-white rounded-xl text-emerald-600 shadow-xs">
                    <CheckCircle2 size={18} />
                  </div>
                  <div className="text-xs">
                    <div className="font-bold text-emerald-950">3. Tap &ldquo;Install&rdquo; to confirm</div>
                    <div className="text-emerald-700 font-medium">Cupid will appear as a native app on your phone!</div>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowGuide(false)}
              className="w-full py-3.5 rounded-full bg-[#1C1917] hover:bg-black text-white text-xs font-black shadow-md active:scale-98 transition-transform cursor-pointer"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </>
  );
}
