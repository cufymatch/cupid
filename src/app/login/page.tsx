'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase, isProfileComplete, isMaleGender, isPlanExpired, clearClientSessionCache, invalidateUserDataCaches } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Mail, Lock, Eye, EyeOff, ArrowRight, ArrowLeft } from 'lucide-react';
import ThemeColor from '@/components/ThemeColor';
import { isImageDecoded, preloadDecodedImage } from '@/components/SmoothImage';

function GoogleIcon({ size = 20 }: { size?: number }) {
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

export default function LoginPage() {
  const router = useRouter();
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [logoClicks, setLogoClicks] = useState(0);
  const [lockedBgHeight, setLockedBgHeight] = useState<number | null>(null);
  const [bgReady, setBgReady] = useState<boolean>(() => isImageDecoded('/photos/back2_opt.jpg'));
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const lastWidthRef = useRef<number>(0);

  // Lock background height so Android keyboard open/close (adjustResize) never rescales or wobbles the background photo
  useEffect(() => {
    if (typeof window === 'undefined') return;
    lastWidthRef.current = window.innerWidth;
    setLockedBgHeight(window.innerHeight);

    const handleResize = () => {
      const currentWidth = window.innerWidth;
      const currentHeight = window.innerHeight;
      if (currentWidth !== lastWidthRef.current) {
        lastWidthRef.current = currentWidth;
        setLockedBgHeight(currentHeight);
      } else {
        setLockedBgHeight((prev) => (prev === null || currentHeight > prev ? currentHeight : prev));
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  // Pre-decode login images off-thread before reveal so slow connections never tear
  useEffect(() => {
    let active = true;
    preloadDecodedImage('/photos/back2_opt.jpg').then(() => {
      if (active) setBgReady(true);
    });
    preloadDecodedImage('/photos/logo.png');
    return () => {
      active = false;
    };
  }, []);

  const handleLogoClick = () => {
    setLogoClicks(prev => {
      const next = prev + 1;
      if (next === 3) {
        router.push('/agent/login');
        return 0;
      }
      return next;
    });
  };

  useEffect(() => {
    if (logoClicks > 0) {
      const timer = setTimeout(() => {
        if (logoClicks === 1) {
          router.push('/');
        }
        setLogoClicks(0);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [logoClicks, router]);

  // If already logged in, redirect straight to browse feed
  useEffect(() => {
    let mounted = true;
    const checkAuth = async () => {
      try {
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const oauthErr = params.get('error');
          if (oauthErr === 'deleted') {
            toast.error('This account has been deleted.');
            window.history.replaceState({}, '', '/login');
          } else if (oauthErr === 'oauth_exchange' || oauthErr === 'missing_code') {
            toast.error('Google sign-in could not complete. Please try again.');
            window.history.replaceState({}, '', '/login');
          }
        }
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && mounted) {
          if (session.user.email === process.env.NEXT_PUBLIC_ADMIN_EMAIL) {
            router.replace('/admin/dashboard');
            return;
          }
          const { data: existingProf } = await supabase
            .from('profiles')
            .select('status, gender, age, photos, payment_screenshot, expires_at')
            .eq('id', session.user.id)
            .maybeSingle();
          if (!mounted) return;
          // Only auto-redirect away from /login if user ALREADY finished creating their profile;
          // incomplete OAuth users must be allowed to stay on /login to switch emails or log in cleanly.
          if (existingProf && isProfileComplete(existingProf)) {
            if (isPlanExpired(existingProf)) {
              invalidateUserDataCaches();
              router.replace('/payment');
            } else if (existingProf.status === 'approved') {
              router.replace('/browse');
            } else if (existingProf.status === 'pending' || existingProf.status === 'rejected') {
              router.replace(existingProf.status === 'pending' && isMaleGender(existingProf.gender) && !existingProf.payment_screenshot ? '/payment' : '/pending');
            }
          }
        }
      } catch (e) { }
    };
    checkAuth();
    const onPageShow = () => setGoogleLoading(false);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      mounted = false;
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOrPhone.trim()) {
      toast.error('Please enter your email or phone number');
      return;
    }
    if (!password) {
      toast.error('Please enter your password');
      return;
    }

    setLoading(true);
    try {
      const trimmed = emailOrPhone.trim();
      let targetEmail = trimmed;
      if (!trimmed.includes('@')) {
        const digits = trimmed.replace(/\D/g, '');
        targetEmail = digits.length >= 10 ? `${digits}@cupid.phone` : trimmed;
      }

      let { data, error } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password
      });

      // Fallback try raw trimmed if domain conversion failed
      if (error && targetEmail !== trimmed) {
        const fallback = await supabase.auth.signInWithPassword({
          email: trimmed,
          password
        });
        if (!fallback.error) {
          data = fallback.data;
          error = null;
        }
      }

      if (error) throw error;
      if (!data?.user) throw new Error('Login failed. Please check your credentials.');

      if (data.user.email === process.env.NEXT_PUBLIC_ADMIN_EMAIL) {
        router.push('/admin/dashboard');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('status, gender, age, photos, payment_screenshot, expires_at')
        .eq('id', data.user.id)
        .maybeSingle();

      if (!profile || !isProfileComplete(profile)) {
        router.push('/signup');
        return;
      }
      if (profile.status === 'archived') {
        await supabase.auth.signOut();
        toast.error('This account has been deleted.');
        return;
      }
      if (isPlanExpired(profile)) {
        invalidateUserDataCaches();
        router.push('/payment');
        return;
      }
      if (profile.status === 'pending') {
        // Females are 100% free lifetime; only males pay
        if (isMaleGender(profile.gender) && !profile.payment_screenshot) {
          router.push('/payment');
          return;
        }
        router.push('/pending');
        return;
      }
      if (profile.status === 'rejected') {
        router.push('/pending');
        return;
      }
      router.push('/browse');
    } catch (err: any) {
      toast.error(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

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
          redirectTo: `${redirectOrigin}/auth/callback`,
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

  const handleForgotPassword = async () => {
    const trimmed = emailOrPhone.trim();
    if (!trimmed || !trimmed.includes('@')) {
      toast.error('Please enter your registered email address first');
      return;
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${window.location.origin}/login`
      });
      if (error) throw error;
      toast.success('Password reset link sent to your email!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to send reset link');
    }
  };

  const handleLoginFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      setTimeout(() => {
        try {
          (e.target as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {}
      }, 260);
    }
  };

  return (
    <div
      onFocusCapture={handleLoginFocusCapture}
      className="fixed inset-0 w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain select-none bg-[#FCFAF6]"
    >
      <ThemeColor color="#FAF5EE" />

      {/* Height-locked, GPU-composited blurred background artwork (immune to keyboard resize wobble) */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0 overflow-hidden">
        <div
          className="absolute top-0 left-0 w-full overflow-hidden"
          style={{
            height: lockedBgHeight ? `${lockedBgHeight}px` : '100%',
            transform: 'translate3d(0,0,0)',
          }}
        >
          <img
            ref={bgImgRef}
            src="/photos/back2_opt.jpg"
            alt=""
            loading="eager"
            decoding="async"
            onLoad={(e) => {
              const el = e.currentTarget;
              const mark = () => setBgReady(true);
              if (typeof el.decode === 'function') {
                el.decode().then(mark).catch(mark);
              } else {
                mark();
              }
            }}
            className={`w-full h-full object-cover object-center transition-opacity duration-300 ease-out ${bgReady ? 'opacity-80' : 'opacity-0'
              }`}
            style={{
              filter: 'blur(5px)',
              transform: 'translate3d(0,0,0) scale(1.06)',
              willChange: 'opacity',
              backfaceVisibility: 'hidden',
            }}
          />
          {/* Soft frosted warm overlay for pristine contrast without extra GPU backdrop-blur flicker */}
          <div className="absolute inset-0 bg-[#FCFAF6]/50" />
        </div>
      </div>

      {/* Screen container: keeps full pre-keyboard height so opening keyboard scrolls cleanly without crushing footer */}
      <div
        className="w-full flex flex-col relative z-10"
        style={{ minHeight: lockedBgHeight ? `${lockedBgHeight}px` : '100%' }}
      >
        <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between px-6 py-6 sm:px-8 sm:py-8">
          {/* Top Header with Back button and Centered Transparent Logo */}
          <div>
            <div className="relative flex items-center justify-center w-full pt-1 pb-4">
              <button
                onClick={() => router.push('/')}
                className="absolute left-0 top-1 p-2 rounded-full text-[#1C1917] hover:bg-black/5 active:scale-90 transition-all cursor-pointer"
                aria-label="Back"
              >
                <ArrowLeft size={24} className="stroke-[2.8]" />
              </button>

              <div onClick={handleLogoClick} className="cursor-pointer">
                <img
                  src="/photos/logo.png"
                  alt="Cupid"
                  width={64}
                  height={64}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  className="w-16 h-16 object-contain active:scale-95 transition-transform drop-shadow-sm"
                />
              </div>
            </div>

            {/* Dating App Heavy Bold Headline & Subhead */}
            <div className="text-center mt-3 mb-6">
              <h1 className="text-[38px] sm:text-[42px] font-black text-[#1C1917] tracking-[-0.03em] leading-[1.08]">
                Welcome back
              </h1>
              <p className="text-sm sm:text-base font-semibold text-[#6B7280] mt-1.5 tracking-[-0.01em]">
                Good to see you again.
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleLogin} className="space-y-3.5 w-full">
              {/* Email or phone number */}
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none">
                  <Mail size={19} className="stroke-[2.2]" />
                </div>
                <input
                  type="text"
                  value={emailOrPhone}
                  onChange={e => setEmailOrPhone(e.target.value)}
                  placeholder="Email or phone number"
                  required
                  className="w-full h-[54px] pl-12 pr-4 bg-white/90 border border-black/10 rounded-2xl text-base font-semibold text-[#1C1917] placeholder:text-[#9CA3AF] placeholder:font-medium focus:outline-none focus:bg-white focus:border-[#FF5A26] focus:ring-2 focus:ring-[#FF5A26]/20 transition-colors shadow-xs"
                />
              </div>

              {/* Password */}
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none">
                  <Lock size={19} className="stroke-[2.2]" />
                </div>
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Password"
                  required
                  className="w-full h-[54px] pl-12 pr-12 bg-white/90 border border-black/10 rounded-2xl text-base font-semibold text-[#1C1917] placeholder:text-[#9CA3AF] placeholder:font-medium focus:outline-none focus:bg-white focus:border-[#FF5A26] focus:ring-2 focus:ring-[#FF5A26]/20 transition-colors shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1C1917] p-1"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff size={19} className="stroke-[2.2]" /> : <Eye size={19} className="stroke-[2.2]" />}
                </button>
              </div>

              {/* Forgot Password */}
              <div className="text-right pt-0.5">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs sm:text-sm font-bold text-[#FF5A26] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              {/* Log In Button (Heavy Bold Pill) */}
              <button
                type="submit"
                disabled={loading}
                className="w-full h-[54px] rounded-full text-white font-extrabold text-base tracking-wide flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-[0_10px_28px_rgba(255,90,38,0.4)] mt-5 disabled:opacity-60 cursor-pointer"
                style={{
                  background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)'
                }}
              >
                {loading ? (
                  <div className="cupid-btn-spinner" />
                ) : (
                  <>
                    <span>Log In</span>
                    <ArrowRight size={21} className="stroke-[2.8]" />
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-5 flex items-center justify-center">
              <div className="border-t border-black/10 w-full" />
              <span className="bg-transparent px-3 text-xs font-bold text-[#9CA3AF] tracking-widest uppercase">
                OR
              </span>
              <div className="border-t border-black/10 w-full" />
            </div>

            {/* Google Sign In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="w-full h-[54px] rounded-full bg-white/95 border border-black/10 shadow-xs flex items-center justify-center gap-3 text-sm font-bold text-[#1C1917] active:scale-95 hover:bg-white transition-all cursor-pointer disabled:opacity-60"
            >
              <GoogleIcon size={20} />
              <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
            </button>
          </div>

          {/* Footer */}
          <div className="text-center pt-6 pb-2">
            <p className="text-xs sm:text-sm font-semibold text-[#4B5563]">
              Don't have an account?{' '}
              <Link href="/signup" className="text-[#FF5A26] font-extrabold hover:underline">
                Sign Up
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
