'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import toast from 'react-hot-toast';
import { Shield, Lock, Eye, EyeOff, Mail, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import ThemeColor from '@/components/ThemeColor';

const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'cupid.livepro@gmail.com';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    if (email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      toast.error('Invalid credentials');
      setLoading(false);
      return;
    }

    try {
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) throw signInError;

      const adminUser = authData.user;
      if (!adminUser) throw new Error('Failed to retrieve session user.');

      try {
        const { data: existingProfile } = await supabase.from('profiles').select('id').eq('id', adminUser.id).maybeSingle();
        if (!existingProfile) {
          await supabase.from('profiles').insert({
            id: adminUser.id,
            full_name: 'Cupid Admin',
            age: 30,
            gender: 'other',
            status: 'approved',
            email: ADMIN_EMAIL,
            prompts: [
              { question: '_metadata_email', answer: ADMIN_EMAIL },
              { question: '_metadata_app_config', answer: JSON.stringify({ malePrice: 99, femalePrice: 0 }) }
            ]
          });
        }
      } catch (dbErr) {
        console.warn('Admin profile db initialization skipped/failed:', dbErr);
      }

      toast.success('Welcome, Admin');
      try {
        const { data: existingProfile } = await supabase.from('profiles').select('prompts').eq('id', adminUser.id).maybeSingle();
        const meta = existingProfile?.prompts?.find((p: any) => p.question === '_metadata_2fa');
        const parsed = meta ? JSON.parse(meta.answer) : null;
        if (parsed && parsed.enabled) {
          router.push('/admin/2fa/verify');
        } else {
          router.push('/admin/dashboard');
        }
      } catch (e) {
        router.push('/admin/dashboard');
      }
    } catch (err: any) {
      console.error('Admin login error:', err);
      toast.error(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-[100dvh] overflow-y-auto overscroll-contain touch-pan-y flex items-center justify-center p-6 relative overflow-x-hidden bg-[#0D0B12]">
      <ThemeColor color="#0D0B12" />

      {/* Ambient Radial Glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-gradient-to-tr from-[#581C3F]/30 to-[#FF6A39]/20 blur-[140px] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[420px] relative z-10"
      >
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-white/80 uppercase tracking-widest mb-6">
            <Shield size={14} className="text-[#FF6A39]" /> Secure Admin Portal
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white">Cupid Control</h1>
          <p className="text-xs font-medium text-white/50 mt-2">Authorized administration access only</p>
        </div>

        {/* Card */}
        <div className="bg-white/[0.04] backdrop-blur-2xl border border-white/10 rounded-[32px] p-8 sm:p-10 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.5)]">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-[11px] font-bold text-white/60 uppercase tracking-widest mb-2">
                Admin Email
              </label>
              <div className="relative">
                <Mail size={18} className="text-white/30 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="admin@email.com"
                  required
                  className="w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-2xl text-sm font-medium text-white placeholder:text-white/30 focus:outline-none focus:bg-white/10 focus:border-[#FF6A39] focus:ring-4 focus:ring-[#FF6A39]/20 transition-all duration-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-white/60 uppercase tracking-widest mb-2">
                Password
              </label>
              <div className="relative">
                <Lock size={18} className="text-white/30 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-11 pr-12 py-3.5 bg-white/5 border border-white/10 rounded-2xl text-sm font-medium text-white placeholder:text-white/30 focus:outline-none focus:bg-white/10 focus:border-[#FF6A39] focus:ring-4 focus:ring-[#FF6A39]/20 transition-all duration-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors p-1"
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-6 py-4 px-6 rounded-2xl font-bold text-sm text-white bg-gradient-to-r from-[#FF6A39] to-[#E05325] hover:from-[#FF794B] hover:to-[#EB5D2F] active:scale-[0.99] shadow-[0_12px_28px_-6px_rgba(255,106,57,0.4)] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:pointer-events-none"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Authenticating...</span>
                </div>
              ) : (
                <>
                  <span>Access Admin Dashboard</span>
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
