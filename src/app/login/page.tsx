'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import BackgroundVideo from '@/components/BackgroundVideo';
import ThemeColor from '@/components/ThemeColor';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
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
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      if (email === process.env.NEXT_PUBLIC_ADMIN_EMAIL) {
        router.push('/admin/dashboard');
        return;
      }

      const { data: profile } = await supabase.from('profiles').select('status, gender, payment_screenshot').eq('id', data.user.id).single();
      if (!profile) { router.push('/signup'); return; }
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
      if (profile.status === 'rejected') { router.push('/pending'); return; }
      router.push('/browse');
    } catch (err: any) {
      toast.error(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* MOBILE APP VIEW (Visible on mobile screens < 768px) */}
      <div 
        className="block md:hidden fixed inset-0 w-full h-full h-[100vh] h-[100dvh] overflow-hidden select-none"
        style={{
          background: 'radial-gradient(circle at 50% 28%, #FFA066 0%, #FF6A39 42%, #E36833 75%, #B8471D 100%)'
        }}
      >
        <ThemeColor color="#E36833" />

        {/* Full-screen optimized background photo (89KB WebP with instant high-priority decoding) */}
        <img
          src="/signup.webp"
          alt="Cupid"
          fetchPriority="high"
          decoding="sync"
          className="absolute inset-0 w-full h-full object-cover object-top z-0"
        />

        {/* Top Floating Back Button to return home */}
        <button
          onClick={() => router.push('/')}
          className="fixed top-5 left-5 z-40 w-11 h-11 rounded-full bg-white/40 backdrop-blur-md border border-white/50 shadow-lg flex items-center justify-center text-[#581C3F] active:scale-90 transition-all duration-200"
          title="Return Home"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>

        {/* Bottom Sheet Card */}
        <motion.div
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 85, damping: 18, delay: 0.05 }}
          className="absolute bottom-0 left-0 right-0 z-30 bg-white rounded-t-[38px] px-6 pt-3.5 pb-7 flex flex-col items-center max-w-lg mx-auto"
          style={{ boxShadow: '0 -20px 60px rgba(0,0,0,0.22)' }}
        >
          {/* Drag handle */}
          <div className="w-9 h-[4px] rounded-full bg-[#1C1917]/15 mx-auto mb-3" />

          <div onClick={handleLogoClick} className="cursor-pointer">
            <h2 className="text-center text-2xl font-black text-[#581C3F] tracking-tight mb-1" style={{ fontFamily: "'Fredoka Variable', 'Fredoka', sans-serif" }}>
              Welcome <span className="text-[#FF6A39]">Back</span>
            </h2>
          </div>

          <p className="text-center text-xs text-[#581C3F]/70 mb-4 leading-relaxed max-w-[290px]">
            Sign in to continue your journey and find new connections
          </p>

          <form onSubmit={handleLogin} className="w-full space-y-3 max-w-sm">
            <div className="relative w-full">
              <Mail size={18} className="text-[#581C3F]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Email address"
                required
                className="w-full pl-11 pr-4 py-3 bg-[#FAF7F5] border border-[#581C3F]/10 rounded-full text-xs font-semibold text-[#1C1917] placeholder:text-[#1C1917]/40 focus:outline-none focus:bg-white focus:border-[#FF6A39] transition"
              />
            </div>

            <div className="relative w-full">
              <Lock size={18} className="text-[#581C3F]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full pl-11 pr-12 py-3 bg-[#FAF7F5] border border-[#581C3F]/10 rounded-full text-xs font-semibold text-[#1C1917] placeholder:text-[#1C1917]/40 focus:outline-none focus:bg-white focus:border-[#FF6A39] transition"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#581C3F]/40 hover:text-[#FF6A39] transition p-1"
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <div className="text-right w-full pr-2">
              <span className="text-[10px] font-bold text-[#FF6A39] hover:underline cursor-pointer">
                Forgot Password?
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full text-white font-extrabold text-sm flex items-center justify-center gap-3 shadow-[0_10px_25px_rgba(255,106,57,0.35)] active:scale-95 transition-all duration-200"
              style={{
                background: 'linear-gradient(135deg, #FF6A39 0%, #E05325 100%)'
              }}
            >
              <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center shadow-sm text-[#FF6A39]">
                <ArrowRight size={15} strokeWidth={3} />
              </div>
              <span>{loading ? 'Signing In...' : 'Sign In'}</span>
            </button>
          </form>

          <p className="text-center text-xs font-medium text-[#1C1917]/60 mt-3.5">
            Don't have an account?{' '}
            <Link href="/signup" className="font-bold text-[#FF6A39] hover:underline">
              Create Account
            </Link>
          </p>
        </motion.div>
      </div>

      {/* DESKTOP WEBSITE VIEW (Visible on desktop screens >= 768px) */}
      <div className="hidden md:flex min-h-screen items-center justify-center p-6 relative overflow-hidden bg-[#FCFBF7]">
        <ThemeColor color="#FCFBF7" />
        <BackgroundVideo />

        {/* Subtle Background Glow Orbs */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-[#FF6A39]/10 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-[#581C3F]/10 blur-[120px] pointer-events-none" />

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[420px] relative z-10"
        >
          {/* Header / Brand */}
          <div className="text-center mb-8">
            <div onClick={handleLogoClick} className="inline-flex flex-col items-center gap-3 group cursor-pointer">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform duration-300">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                  <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
                </svg>
              </div>
              <span className="font-sans text-3xl font-black tracking-tight text-[#1C1917]">Cupid</span>
            </div>
            <h1 className="text-2xl font-black text-[#1C1917] mt-6 tracking-tight">Welcome Back</h1>
            <p className="text-xs font-semibold text-[#1C1917]/50 mt-1">Sign in with your email and password</p>
          </div>

          {/* Card */}
          <div className="bg-white/80 backdrop-blur-2xl border border-stone-200/80 rounded-[32px] p-8 sm:p-10 shadow-[0_25px_70px_-15px_rgba(28,25,23,0.07)]">
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-widest mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail size={18} className="text-stone-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    required
                    className="w-full pl-11 pr-4 py-3.5 bg-stone-50/80 border border-stone-200 rounded-2xl text-sm font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-[#FF6A39] focus:ring-4 focus:ring-[#FF6A39]/10 transition-all duration-200"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-[11px] font-bold text-stone-500 uppercase tracking-widest">
                    Password
                  </label>
                </div>
                <div className="relative">
                  <Lock size={18} className="text-stone-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full pl-11 pr-12 py-3.5 bg-stone-50/80 border border-stone-200 rounded-2xl text-sm font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-[#FF6A39] focus:ring-4 focus:ring-[#FF6A39]/10 transition-all duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors p-1"
                  >
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-6 py-4 px-6 rounded-2xl font-bold text-sm text-white bg-gradient-to-r from-[#FF6A39] to-[#E05325] hover:from-[#FF794B] hover:to-[#EB5D2F] active:scale-[0.99] shadow-[0_12px_28px_-6px_rgba(255,106,57,0.35)] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:pointer-events-none"
              >
                {loading ? (
                  <div className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    <span>Signing in...</span>
                  </div>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>

            <div className="h-px bg-stone-200/70 my-8" />

            <p className="text-center text-xs font-semibold text-stone-500">
              Don't have an account?{' '}
              <Link href="/signup" className="text-[#FF6A39] font-bold hover:text-[#E05325] transition-colors">
                Create Account
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </>
  );
}
