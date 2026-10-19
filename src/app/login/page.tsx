'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Mail, Lock, Eye, EyeOff, ArrowRight, ArrowLeft } from 'lucide-react';
import ThemeColor from '@/components/ThemeColor';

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

export default function LoginPage() {
  const router = useRouter();
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [logoClicks, setLogoClicks] = useState(0);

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
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && mounted) {
          router.replace('/browse');
        }
      } catch (e) {}
    };
    checkAuth();
    return () => { mounted = false; };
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
        .select('status, gender, payment_screenshot')
        .eq('id', data.user.id)
        .single();

      if (!profile) {
        router.push('/signup');
        return;
      }
      if (profile.status === 'archived') {
        await supabase.auth.signOut();
        toast.error('This account has been deleted.');
        return;
      }
      if (profile.status === 'pending') {
        const isMale = (g: string) => {
          if (!g) return false;
          const lower = g.toLowerCase();
          return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
        };
        const config = await fetchAppConfig();
        const price = isMale(profile.gender) ? config.malePrice : config.femalePrice;
        if (price > 0 && !profile.payment_screenshot) {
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
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/browse`
        }
      });
      if (error) throw error;
    } catch (err: any) {
      toast.error(err.message || 'Google sign-in failed');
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

  return (
    <div
      className="fixed inset-0 w-full h-full h-[100dvh] overflow-y-auto select-none flex items-center justify-center bg-[#FCFAF6]"
      style={{
        backgroundImage: 'url(/photos/back2_opt.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      <ThemeColor color="#FAF5EE" />

      {/* Screen container */}
      <div className="w-full max-w-md min-h-[100dvh] flex flex-col justify-between px-6 py-6 sm:px-8 sm:py-8 relative z-10">
        {/* Top Header with Back button and Centered Logo */}
        <div>
          <div className="relative flex items-center justify-center w-full pt-1 pb-4">
            <button
              onClick={() => router.push('/')}
              className="absolute left-0 top-1 p-2 rounded-full text-[#1C1917] hover:bg-black/5 active:scale-90 transition-all"
              aria-label="Back"
            >
              <ArrowLeft size={22} className="stroke-[2.5]" />
            </button>

            <div onClick={handleLogoClick} className="cursor-pointer">
              <img
                src="/photos/logo.png"
                alt="Cupid"
                className="w-14 h-14 object-contain active:scale-95 transition-transform"
              />
            </div>
          </div>

          {/* Headline & Subhead */}
          <div className="text-center mt-3 mb-6">
            <h1 className="text-[34px] sm:text-[38px] font-black text-[#1C1917] tracking-tight leading-[1.15]">
              Welcome back
            </h1>
            <p className="text-sm sm:text-base font-medium text-[#6B7280] mt-1.5">
              Good to see you again.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-3.5 w-full">
            {/* Email or phone number */}
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none">
                <Mail size={19} />
              </div>
              <input
                type="text"
                value={emailOrPhone}
                onChange={e => setEmailOrPhone(e.target.value)}
                placeholder="Email or phone number"
                required
                className="w-full h-[52px] pl-12 pr-4 bg-white/70 backdrop-blur-sm border border-black/10 rounded-2xl text-sm font-medium text-[#1C1917] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#FF5A26] focus:ring-2 focus:ring-[#FF5A26]/15 transition-all shadow-xs"
              />
            </div>

            {/* Password */}
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none">
                <Lock size={19} />
              </div>
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Password"
                required
                className="w-full h-[52px] pl-12 pr-12 bg-white/70 backdrop-blur-sm border border-black/10 rounded-2xl text-sm font-medium text-[#1C1917] placeholder:text-[#9CA3AF] focus:outline-none focus:bg-white focus:border-[#FF5A26] focus:ring-2 focus:ring-[#FF5A26]/15 transition-all shadow-xs"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1C1917] p-1"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            {/* Forgot Password */}
            <div className="text-right pt-0.5">
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-xs sm:text-sm font-medium text-[#FF5A26] hover:underline"
              >
                Forgot password?
              </button>
            </div>

            {/* Log In Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-[54px] rounded-full text-white font-bold text-base flex items-center justify-center gap-2 active:scale-95 transition-all shadow-[0_8px_24px_rgba(255,90,38,0.35)] mt-5 disabled:opacity-60 cursor-pointer"
              style={{
                background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)'
              }}
            >
              {loading ? (
                <span>Logging in...</span>
              ) : (
                <>
                  <span>Log In</span>
                  <ArrowRight size={20} className="stroke-[2.5]" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-5 flex items-center justify-center">
            <div className="border-t border-black/10 w-full" />
            <span className="bg-transparent px-3 text-xs font-semibold text-[#9CA3AF] tracking-wider">
              OR
            </span>
            <div className="border-t border-black/10 w-full" />
          </div>

          {/* Google Sign In */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="w-full h-[52px] rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-xs flex items-center justify-center gap-3 text-sm font-semibold text-[#1C1917] active:scale-95 hover:bg-white transition-all cursor-pointer"
          >
            <GoogleIcon size={19} />
            <span>Continue with Google</span>
          </button>
        </div>

        {/* Footer */}
        <div className="text-center pt-6 pb-2">
          <p className="text-xs sm:text-sm font-medium text-[#4B5563]">
            Don't have an account?{' '}
            <Link href="/signup" className="text-[#FF5A26] font-bold hover:underline">
              Sign Up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
