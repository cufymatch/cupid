'use client';

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    // 1. Android Native Bridge or User Agent set by Cupid Native Android MainActivity
    if (
      (window as any)?.CupidNativeBridge?.isNative?.() ||
      window.navigator?.userAgent?.includes('CupidNativeApp')
    ) {
      return true;
    }

    // 2. Generic Android WebView detection (catches any APK build on Android, including existing installs)
    const ua = window.navigator?.userAgent || '';
    const isAndroidWebView =
      (/\bwv\b/i.test(ua) && /Android/i.test(ua)) ||
      (/Version\/4\.0/i.test(ua) && /Chrome/i.test(ua) && /Android/i.test(ua));
    if (isAndroidWebView) {
      return true;
    }

    // 3. PWA / WebAPK standalone display mode
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any)?.standalone === true;
    if (isStandalone) {
      return true;
    }

    // 4. Query param source=native_app or app=true
    if (
      window.location?.search?.includes('source=native_app') ||
      window.location?.search?.includes('app=true')
    ) {
      try {
        localStorage.setItem('is_cupid_native_app', 'true');
        document.cookie = 'is_cupid_native_app=true; path=/; max-age=31536000';
      } catch (e) {}
      return true;
    }

    // 5. Stored session flag
    if (localStorage.getItem('is_cupid_native_app') === 'true') {
      return true;
    }

    if (document.cookie?.includes('is_cupid_native_app=true')) {
      return true;
    }
  } catch (e) {
    // Fallback safely
  }

  return false;
}

