'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import { Heart, Clock, CheckCircle, Mail, AlertOctagon, RefreshCw } from 'lucide-react';

export default function PendingPage() {
  const router = useRouter();
  const [isFree, setIsFree] = useState(false);
  const [status, setStatus] = useState<string>('pending');
  const [isSuspended, setIsSuspended] = useState(false);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const config = await fetchAppConfig();
        const { data: profile } = await supabase.from('profiles').select('gender, status, expires_at, payment_screenshot, prompts').eq('id', user.id).maybeSingle();
        if (profile) {
          if (profile.status === 'approved') {
            const isMale = (g: string) => {
              if (!g) return false;
              const lower = g.toLowerCase();
              return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
            };
            const isExpired = profile.expires_at && new Date(profile.expires_at) < new Date();
            if (isExpired) {
              router.push('/payment');
              return;
            }
            router.push('/browse');
            return;
          }
          setStatus(profile.status);
          if (profile.status === 'rejected') {
            const suspended = profile.prompts?.find((p: any) => p.question === '_metadata_suspended')?.answer === 'true';
            setIsSuspended(suspended);
          }
          const isMale = (g: string) => {
            if (!g) return false;
            const lower = g.toLowerCase();
            return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
          };
          const price = isMale(profile.gender) ? config.malePrice : config.femalePrice;
          
          if (profile.status === 'pending' && price > 0 && !profile.payment_screenshot) {
            router.push('/payment');
            return;
          }
          setIsFree(price === 0);
        }
      }
    };
    checkUser();
  }, []);

  return (
    <div className="min-h-screen mesh-gradient-bg flex items-center justify-center p-6 relative overflow-hidden">
      
      {/* Floating blurred orbs in the background */}
      <div className="absolute top-[15%] left-[10%] orb-purple pointer-events-none" />
      <div className="absolute bottom-[15%] right-[10%] orb-orange pointer-events-none" />

      <div className="w-full max-w-[480px] relative z-10 text-center">
        
        {status === 'rejected' ? (
          <>
            <div className="relative inline-flex items-center justify-center mb-8">
              <div className={`w-20 h-20 rounded-[28px] flex items-center justify-center shadow-xl ${isSuspended ? 'bg-red-100 border border-red-200' : 'bg-orange-100 border border-orange-200'}`}>
                {isSuspended ? <AlertOctagon size={36} className="text-red-500" /> : <RefreshCw size={36} className="text-orange-500" />}
              </div>
            </div>

            {isSuspended ? (
              <>
                <h1 className="font-serif text-4xl font-extrabold text-[#1C1917] mb-3">Account Suspended 🚫</h1>
                <p className="text-sm font-semibold text-[#1C1917]/60 leading-relaxed mb-8 max-w-[380px] mx-auto">
                  Your account has been permanently suspended by the administrator for violating our community guidelines.
                </p>
                <div className="glass p-8 text-left mb-8 border border-red-100 bg-red-50/20">
                  <h3 className="text-base font-extrabold text-red-700 mb-2">Access Restricted</h3>
                  <p className="text-xs font-semibold text-red-600/70 leading-relaxed">
                    If you believe this is a mistake, please contact our support team with valid identity proof.
                  </p>
                </div>
                <Link href="/" className="inline-block text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors">← Back to Home</Link>
              </>
            ) : (
              <>
                <h1 className="font-serif text-3xl font-extrabold text-[#1C1917] mb-3">Profile Rejected ❌</h1>
                <p className="text-sm font-semibold text-[#1C1917]/60 leading-relaxed mb-6 max-w-[380px] mx-auto">
                  Your profile was not approved. Please update your details, photos, or payment proof and resubmit. You can log back in and make changes at any time.
                </p>
                <div className="glass p-6 text-left mb-6 border border-orange-100 bg-orange-50/20">
                  <h3 className="text-sm font-extrabold text-orange-700 mb-3">Common rejection reasons:</h3>
                  <ul className="text-xs font-semibold text-orange-600/70 leading-relaxed space-y-1.5 list-disc pl-4">
                    <li>Fake, blurry, or random photos (not your real photo)</li>
                    <li>Missing or invalid payment proof / screenshot</li>
                    <li>Incomplete profile details (bio, city, etc.)</li>
                    <li>Suspicious or misleading information</li>
                  </ul>
                  <p className="text-xs font-bold text-orange-600 mt-3">✏️ You can log back in and fix the issues — your account is not permanently deleted!</p>
                </div>
                <div className="flex flex-col gap-3 w-full mb-6">
                  <Link href="/signup" className="btn-primary w-full py-3 text-center block text-sm font-extrabold">
                    ✍️ Edit Profile &amp; Resubmit
                  </Link>
                  <Link href="/payment" className="btn-secondary w-full py-3 text-center block text-sm font-extrabold">
                    💳 Re-upload Payment Proof
                  </Link>
                </div>
                <Link href="/" className="inline-block text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors">← Back to Home</Link>
              </>
            )}
          </>
        ) : (
          <>
            {/* Animated clock header icon */}
            <div className="relative inline-flex items-center justify-center mb-8">
              <div className="w-20 h-20 rounded-[28px] bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-2xl animate-pulse">
                <Clock size={36} className="text-white" />
              </div>
            </div>

            <h1 className="font-serif text-4xl font-extrabold text-[#1C1917] mb-3">
              Under Review 💕
            </h1>
            
            <p className="text-sm font-semibold text-[#1C1917]/60 leading-relaxed mb-8 max-w-[380px] mx-auto">
              {isFree ? (
                <>We've received your profile details! Our team will review everything within <strong className="text-[#FF6A39]">24 hours</strong> and your profile will go live.</>
              ) : (
                <>We've received your profile and payment! Our team will review everything within <strong className="text-[#FF6A39]">24 hours</strong> and your profile will go live.</>
              )}
            </p>

            {/* What Happens Next Card */}
            <div className="glass p-8 text-left mb-6">
              <h3 className="text-base font-extrabold text-[#1C1917] mb-6">What happens next?</h3>
              {[
                { icon: CheckCircle, title: 'Profile Submitted', desc: 'We received your info and photos.', done: true },
                { icon: CheckCircle, title: isFree ? 'Profile verification' : 'Payment Under Review', desc: isFree ? 'Admin will verify your profile details.' : 'Admin will verify your UPI payment.', done: true },
                { icon: Clock, title: 'Profile Goes Live', desc: 'Once approved, you can start browsing.', done: false },
                { icon: Heart, title: 'Find Your Person', desc: 'Like, match, and chat with amazing people!', done: false },
              ].map((item, i) => (
                <div key={i} className="flex gap-4 items-start mb-6 last:mb-0">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm ${item.done ? 'bg-[#FF6A39]/10 text-[#FF6A39]' : 'bg-[#1C1917]/5 text-[#1C1917]/30'}`}>
                    <item.icon size={16} />
                  </div>
                  <div>
                    <p className={`text-sm font-extrabold ${item.done ? 'text-[#1C1917]' : 'text-[#1C1917]/40'}`}>
                      {item.title}
                    </p>
                    <p className="text-xs font-semibold text-[#1C1917]/40 mt-1">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Notification Banner */}
            <div className="flex items-center gap-3 justify-center mb-8 p-4 bg-white/40 border border-[#FF6A39]/10 rounded-2xl">
              <Mail size={16} className="text-[#1C1917]/40" />
              <span className="text-xs font-bold text-[#1C1917]/50">We'll notify you by email once approved</span>
            </div>

            <Link href="/" className="inline-block text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors">
              ← Back to Home
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
