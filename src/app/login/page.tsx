'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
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
    <div className="fixed inset-0 w-full h-full h-[100vh] h-[100dvh] overflow-hidden bg-[#E36833] select-none">
      <ThemeColor color="#E36833" />

      {/* Full-screen signup.png background */}
      <img
        src="/signup.png"
        alt="Cupid"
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
          Sign in to continue your journey and find new connections ♡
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
  );
}
