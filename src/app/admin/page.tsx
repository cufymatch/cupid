'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import toast from 'react-hot-toast';
import { Shield, Lock, Eye, EyeOff, Heart } from 'lucide-react';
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
      // Sign in dynamically using user-typed credentials
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        throw signInError;
      }

      const adminUser = authData.user;
      if (!adminUser) {
        throw new Error('Failed to retrieve session user.');
      }

      // Ensure profile exists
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

      toast.success('Welcome, Admin!');
      try {
        // check if admin has 2FA enabled and redirect to verify step if so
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
    <div style={{ minHeight: '100vh', background: '#0d0010', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <ThemeColor color="#0d0010" />
      <div style={{ position: 'fixed', top: '20%', left: '10%', width: 350, height: 350, borderRadius: '50%', background: 'radial-gradient(circle, rgba(233,30,99,0.1) 0%, transparent 70%)', pointerEvents: 'none' }} />

      <div style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'linear-gradient(135deg, #e91e63, #880e4f)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 25px rgba(233,30,99,0.5)' }}>
              <Heart size={22} color="white" fill="white" />
            </div>
          </div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, color: 'white', marginBottom: 6 }}>Cupid Admin</h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)' }}>Restricted access — admins only</p>
        </div>

        <div className="glass" style={{ padding: 36 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28, padding: '12px 16px', background: 'rgba(233,30,99,0.08)', borderRadius: 10, border: '1px solid rgba(233,30,99,0.2)' }}>
            <Shield size={16} color="#e91e63" />
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>Secure Admin Area</span>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, color: 'rgba(255,255,255,0.6)', marginBottom: 8 }}>Admin Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@email.com" required className="cupid-input" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, color: 'rgba(255,255,255,0.6)', marginBottom: 8 }}>Password</label>
              <div style={{ position: 'relative' }}>
                <input type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required className="cupid-input" style={{ paddingRight: 44 }} />
                <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.4)' }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8 }}>
              <Lock size={16} /> {loading ? 'Verifying...' : 'Access Dashboard'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
