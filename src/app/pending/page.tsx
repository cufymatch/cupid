'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import { Heart, Clock, CheckCircle, Mail, AlertOctagon } from 'lucide-react';

export default function PendingPage() {
  const router = useRouter();
  const [isFree, setIsFree] = useState(false);
  const [status, setStatus] = useState<string>('pending');

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const config = await fetchAppConfig();
        const { data: profile } = await supabase.from('profiles').select('gender, status, expires_at, payment_screenshot').eq('id', user.id).maybeSingle();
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
              <div className="w-20 h-20 rounded-[28px] bg-red-100 border border-red-200 flex items-center justify-center shadow-xl">
                <AlertOctagon size={36} className="text-red-500" />
              </div>
            </div>

            <h1 className="font-serif text-4xl font-extrabold text-[#1C1917] mb-3">
              Account Suspended 🚫
            </h1>
            
            <p className="text-sm font-semibold text-[#1C1917]/60 leading-relaxed mb-8 max-w-[380px] mx-auto">
              Your profile has been suspended or rejected by the administrator for violating our community guidelines.
            </p>

            <div className="glass p-8 text-left mb-8 border border-red-100 bg-red-50/20">
              <h3 className="text-base font-extrabold text-red-700 mb-2">Access Restricted</h3>
              <p className="text-xs font-semibold text-red-600/70 leading-relaxed">
                If you believe this is a mistake or would like to submit an appeal, please contact our support team.
              </p>
            </div>

            <Link href="/" className="inline-block text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors">
              ← Back to Home
            </Link>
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
