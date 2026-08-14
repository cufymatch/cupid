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

      // Check if admin
      if (email === process.env.NEXT_PUBLIC_ADMIN_EMAIL) {
        router.push('/admin/dashboard');
        return;
      }

      // Get profile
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
    <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden">
      {/* Video Background */}
      <BackgroundVideo />

      <motion.div 
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[420px] relative z-10"
      >
        
        {/* Logo */}
        <div className="text-center mb-8">
          <div onClick={handleLogoClick} className="inline-flex flex-col items-center gap-3 group cursor-pointer">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
              </svg>
            </div>
            <span className="font-serif text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]">Cupid</span>
          </div>
          <p className="text-xs font-bold text-white/70 uppercase tracking-widest mt-3 drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]">Welcome back ✨</p>
        </div>

        {/* Login Panel */}
        <div className="backdrop-blur-xl bg-white/80 border border-white/20 p-8 md:p-10 rounded-[32px] shadow-[0_30px_60px_rgba(0,0,0,0.25)]">
          <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-8 text-center">Sign In</h2>
          
          <form onSubmit={handleLogin} className="flex flex-col gap-5">
            <div>
              <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Email Address</label>
              <div className="relative">
                <Mail size={18} className="text-[#1C1917]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  className="cupid-input pl-12 bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Password</label>
              <div className="relative">
                <Lock size={18} className="text-[#1C1917]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="cupid-input pl-12 pr-12 bg-white/50 border border-black/5 rounded-2xl focus:bg-white focus:border-[#FF6A39] transition-all duration-300"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors"
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full mt-4 flex items-center justify-center gap-2 bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] hover:from-[#FF8E66] hover:to-[#FF6B3B] text-white py-3.5 rounded-full font-bold shadow-[0_10px_20px_rgba(255,106,57,0.25)] hover:shadow-[0_12px_24px_rgba(255,106,57,0.35)] transition-all duration-300 transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? 'Signing in...' : <><span>Sign In</span><ArrowRight size={18} /></>}
            </button>
          </form>

          {/* Divider */}
          <div className="h-[1px] bg-black/10 my-8" />

          <p className="text-center text-sm font-medium text-[#1C1917]/60">
            New to Cupid?{' '}
            <Link href="/signup" className="text-[#FF6A39] font-bold hover:text-[#E05325] transition-colors">
              Create Account
            </Link>
          </p>
        </div>

      </motion.div>
    </div>
  );
}

