'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Heart, Clock, CheckCircle, Mail, AlertOctagon, RefreshCw, Upload, Eye } from 'lucide-react';

export default function PendingPage() {
  const router = useRouter();
  const [userId, setUserId] = useState('');
  const [isFree, setIsFree] = useState(false);
  const [status, setStatus] = useState<string>('pending');
  const [isSuspended, setIsSuspended] = useState(false);
  const [paymentScreenshot, setPaymentScreenshot] = useState<string | null>(null);

  useEffect(() => {
    let subChannel: any = null;

    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      setUserId(user.id);

      const config = await fetchAppConfig();
      const { data: profile } = await supabase
        .from('profiles')
        .select('gender, status, expires_at, payment_screenshot, prompts, phone')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        setPaymentScreenshot(profile.payment_screenshot || null);

        if (profile.status === 'approved') {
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
        
        // If male and no payment proof submitted, send to payment page
        if (profile.status === 'pending' && price > 0 && !profile.payment_screenshot) {
          router.push('/payment');
          return;
        }
        setIsFree(price === 0);

        // Real-time listener: The moment Admin approves from Admin Dashboard, redirect user!
        subChannel = supabase
          .channel(`pending-status-${user.id}`)
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'profiles',
              filter: `id=eq.${user.id}`,
            },
            (payload) => {
              if (payload.new && (payload.new as any).status === 'approved') {
                toast.success('🎉 Profile Approved by Admin! Welcome to Cupid!', { duration: 4000 });
                setTimeout(() => router.push('/browse'), 1000);
              }
            }
          )
          .subscribe();
      }
    };

    checkUser();

    return () => {
      if (subChannel) supabase.removeChannel(subChannel);
    };
  }, [router]);

  return (
    <div className="min-h-screen mesh-gradient-bg flex items-center justify-center p-6 relative overflow-hidden">
      {/* Floating blurred orbs in the background */}
      <div className="absolute top-[15%] left-[10%] orb-purple pointer-events-none" />
      <div className="absolute bottom-[15%] right-[10%] orb-orange pointer-events-none" />

      <div className="w-full max-w-[500px] relative z-10 text-center">
        {status === 'rejected' ? (
          <>
            <div className="relative inline-flex items-center justify-center mb-8">
              <div
                className={`w-20 h-20 rounded-[28px] flex items-center justify-center shadow-xl ${
                  isSuspended
                    ? 'bg-red-100 border border-red-200'
                    : 'bg-orange-100 border border-orange-200'
                }`}
              >
                {isSuspended ? (
                  <AlertOctagon size={36} className="text-red-500" />
                ) : (
                  <RefreshCw size={36} className="text-orange-500" />
                )}
              </div>
            </div>

            {isSuspended ? (
              <>
                <h1 className="font-serif text-4xl font-extrabold text-[#1C1917] mb-3">
                  Account Suspended 🚫
                </h1>
                <p className="text-sm font-semibold text-[#1C1917]/60 leading-relaxed mb-8 max-w-[380px] mx-auto">
                  Your account has been suspended by the administrator for violating community guidelines.
                </p>
                <div className="glass p-8 text-left mb-8 border border-red-100 bg-red-50/20">
                  <h3 className="text-base font-extrabold text-red-700 mb-2">Access Restricted</h3>
                  <p className="text-xs font-semibold text-red-600/70 leading-relaxed">
                    If you believe this is a mistake, please contact our support team.
                  </p>
                </div>
                <Link
                  href="/"
                  className="inline-block text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors"
                >
                  ← Back to Home
                </Link>
              </>
            ) : (
              <>
                <h1 className="font-serif text-3xl font-extrabold text-[#1C1917] mb-3">
                  Profile Needs Attention ❌
                </h1>
                <p className="text-sm font-semibold text-[#1C1917]/60 leading-relaxed mb-6 max-w-[380px] mx-auto">
                  Your profile was not approved. Please update your details or re-upload your payment proof.
                </p>
                <div className="flex flex-col gap-3 w-full mb-6">
                  <Link
                    href="/signup"
                    className="btn-primary w-full py-3 text-center block text-sm font-extrabold"
                  >
                    ✍️ Edit Profile & Resubmit
                  </Link>
                  <Link
                    href="/payment"
                    className="btn-secondary w-full py-3 text-center block text-sm font-extrabold"
                  >
                    💳 Re-upload Payment Proof
                  </Link>
                </div>
                <Link
                  href="/"
                  className="inline-block text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors"
                >
                  ← Back to Home
                </Link>
              </>
            )}
          </>
        ) : (
          <>
            {/* Animated clock header icon */}
            <div className="relative inline-flex items-center justify-center mb-6">
              <div className="w-20 h-20 rounded-[28px] bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-2xl animate-pulse">
                <Clock size={36} className="text-white" />
              </div>
            </div>

            <h1 className="font-serif text-4xl font-extrabold text-[#1C1917] mb-2">
              Payment Under Review 💕
            </h1>

            <p className="text-sm font-semibold text-[#1C1917]/60 leading-relaxed mb-6 max-w-[380px] mx-auto">
              {isFree
                ? 'We received your profile details! Verification is typically completed within 24 hours.'
                : 'We have received your payment proof! The administrator is reviewing it and your profile will be approved shortly.'}
            </p>

            {/* Receipt Submitted Banner */}
            {paymentScreenshot && (
              <div className="mb-6 p-4 rounded-2xl bg-white/60 border border-[#FF6A39]/20 flex items-center justify-between text-left shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#1C1917]">Payment Screenshot Submitted</h4>
                    <p className="text-[11px] text-[#1C1917]/50">Waiting for admin backend confirmation</p>
                  </div>
                </div>
                <Link
                  href="/payment"
                  className="text-xs font-bold text-[#FF6A39] hover:underline"
                >
                  Change Screenshot
                </Link>
              </div>
            )}

            {/* What Happens Next Card */}
            <div className="glass p-6 sm:p-8 text-left mb-6">
              <h3 className="text-base font-extrabold text-[#1C1917] mb-5">What happens next?</h3>
              {[
                {
                  icon: CheckCircle,
                  title: 'Profile & Payment Submitted',
                  desc: 'Your details and payment proof have been securely recorded.',
                  done: true,
                },
                {
                  icon: Clock,
                  title: 'Admin Verification',
                  desc: 'Admin verifies the transaction against bank records in the backend.',
                  done: false,
                },
                {
                  icon: Heart,
                  title: 'Profile Goes Live',
                  desc: 'Once approved, you will be redirected directly to matches!',
                  done: false,
                },
              ].map((item, i) => (
                <div key={i} className="flex gap-4 items-start mb-5 last:mb-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm ${
                      item.done
                        ? 'bg-emerald-100 text-emerald-600'
                        : 'bg-[#FF6A39]/10 text-[#FF6A39]'
                    }`}
                  >
                    <item.icon size={16} />
                  </div>
                  <div>
                    <p
                      className={`text-sm font-extrabold ${
                        item.done ? 'text-[#1C1917]' : 'text-[#1C1917]/70'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs font-semibold text-[#1C1917]/40 mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Notification Banner */}
            <div className="flex items-center gap-3 justify-center mb-6 p-4 bg-white/40 border border-[#FF6A39]/10 rounded-2xl">
              <Mail size={16} className="text-[#1C1917]/40" />
              <span className="text-xs font-bold text-[#1C1917]/50">
                You will also receive an email notification as soon as your account is approved
              </span>
            </div>

            <div className="flex items-center justify-center gap-4">
              <Link
                href="/payment"
                className="text-xs font-bold text-[#FF6A39] hover:underline"
              >
                💳 Payment Page
              </Link>
              <span className="text-[#1C1917]/20">·</span>
              <Link
                href="/"
                className="text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors"
              >
                ← Back to Home
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
