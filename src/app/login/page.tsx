'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Heart, Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';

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
    <div className="min-h-screen mesh-gradient-bg flex items-center justify-center p-6 relative overflow-hidden">
      
      {/* Floating blurred orbs in the background */}
      <div className="absolute top-[15%] left-[10%] orb-purple pointer-events-none" />
      <div className="absolute bottom-[15%] right-[10%] orb-orange pointer-events-none" />

      <div className="w-full max-w-[420px] relative z-10">
        
        {/* Logo */}
        <div className="text-center mb-8">
          <div onClick={handleLogoClick} className="inline-flex flex-col items-center gap-3 group cursor-pointer">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
              </svg>
            </div>
            <span className="font-serif text-3xl font-extrabold tracking-tight text-[#1C1917]">Cupid</span>
          </div>
          <p className="text-sm font-bold text-[#1C1917]/50 uppercase tracking-widest mt-3">Welcome back ✨</p>
        </div>

        {/* Login Panel */}
        <div className="glass p-8 md:p-10">
          <h2 className="font-serif text-2xl font-extrabold text-[#1C1917] mb-8 text-center">Sign In</h2>
          
          <form onSubmit={handleLogin} className="flex flex-col gap-5">
            <div>
              <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Email Address</label>
              <div className="relative">
                <Mail size={18} className="text-[#1C1917]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  className="cupid-input pl-12"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Password</label>
              <div className="relative">
                <Lock size={18} className="text-[#1C1917]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="cupid-input pl-12 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#1C1917]/40 hover:text-[#1C1917]/70 transition-colors"
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full mt-4 flex items-center justify-center gap-2"
            >
              {loading ? 'Signing in...' : <><span>Sign In</span><ArrowRight size={18} /></>}
            </button>
          </form>

          {/* Divider */}
          <div className="h-[1px] bg-[#1C1917]/10 my-8" />

          <p className="text-center text-sm font-medium text-[#1C1917]/60">
            New to Cupid?{' '}
            <Link href="/signup" className="text-[#FF6A39] font-bold hover:text-[#E05325] transition-colors">
              Create Account
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
}

