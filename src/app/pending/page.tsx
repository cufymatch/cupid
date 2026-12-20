'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase, isProfileComplete, isMaleGender, isPlanExpired, invalidateUserDataCaches } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Clock, CheckCircle2, ShieldCheck, Mail, AlertOctagon, RefreshCw, ArrowLeft, ArrowRight, UserCheck } from 'lucide-react';
import ThemeColor from '@/components/ThemeColor';
import QuestionPhotoBackground from '@/components/QuestionPhotoBackground';
import { AppShell, ScreenScroll } from '@/components/AppShell';

export default function PendingPage() {
  const router = useRouter();
  const [userId, setUserId] = useState('');
  const [isFree, setIsFree] = useState(false);
  const [isMaleProfile, setIsMaleProfile] = useState(false);
  const [status, setStatus] = useState<string>('pending');
  const [isSuspended, setIsSuspended] = useState(false);
  const [paymentScreenshot, setPaymentScreenshot] = useState<string | null>(null);
  const [checkingProfile, setCheckingProfile] = useState(true);

  useEffect(() => {
    let subChannel: any = null;

    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      setUserId(user.id);

      const { data: profile, error: profileErr } = await supabase
        .from('profiles')
        .select('gender, age, photos, status, expires_at, payment_screenshot, prompts')
        .eq('id', user.id)
        .maybeSingle();

      if (profileErr) {
        console.error('Pending profile fetch error:', profileErr);
        toast.error('Unable to load status right now. Please refresh.');
        setCheckingProfile(false);
        return;
      }

      if (!profile || !isProfileComplete(profile)) {
        router.replace('/signup');
        return;
      }

      setPaymentScreenshot(profile.payment_screenshot || null);

      const isMaleUser = isMaleGender(profile.gender);
      setIsMaleProfile(isMaleUser);

      if (isPlanExpired(profile)) {
        invalidateUserDataCaches();
        router.replace('/payment');
        return;
      }

      if (profile.status === 'approved') {
        invalidateUserDataCaches();
        router.replace('/browse');
        return;
      }

      setStatus(profile.status);
      if (profile.status === 'rejected') {
        const suspended = profile.prompts?.find((p: any) => p.question === '_metadata_suspended')?.answer === 'true';
        setIsSuspended(suspended);
      }

      // Only males are required to pay; females are 100% free for lifetime
      if (profile.status === 'pending' && isMaleUser && !profile.payment_screenshot) {
        router.replace('/payment');
        return;
      }
      setIsFree(!isMaleUser);
      setCheckingProfile(false);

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
            const updated = payload.new as any;
            if (updated && updated.status === 'approved' && !isPlanExpired(updated)) {
              invalidateUserDataCaches();
              toast.success('Profile Approved by Admin! Welcome to Cupid!', { duration: 4000 });
              setTimeout(() => router.replace('/browse'), 1000);
            }
          }
        )
        .subscribe();
    };

    checkUser();

    return () => {
      if (subChannel) supabase.removeChannel(subChannel);
    };
  }, [router]);

  if (checkingProfile) {
    return <div className="h-[100dvh] bg-[#FCFAF6]" />;
  }

  return (
    <AppShell className="relative select-none bg-[#FCFAF6] font-sans">
      <ThemeColor color="#FAF5EE" />

      {/* Unified warm linen and ambient glow background */}
      <QuestionPhotoBackground currentStep={0} />

      <ScreenScroll>
      {/* Main Container */}
      <div className="relative z-10 w-full max-w-md mx-auto min-h-full flex flex-col justify-between px-6 py-8 sm:px-8 sm:py-10">
        
        {/* Top Brand Header */}
        <div className="w-full flex items-center justify-between mb-6">
          <Link href="/" className="inline-flex items-center gap-2 group cursor-pointer">
            <img
              src="/photos/logo.png"
              alt="Cupid Logo"
              className="w-8 h-8 rounded-xl object-contain shadow-xs group-hover:scale-105 transition-transform"
            />
            <span className="font-sans text-xl font-extrabold tracking-tight text-[#1C1917]">
              Cupid
            </span>
          </Link>
          <div className="text-[11px] font-bold text-[#1C1917]/50 uppercase tracking-widest bg-white/70 px-3 py-1.5 rounded-full border border-black/5 shadow-2xs">
            Status: {status === 'rejected' ? (isSuspended ? 'Suspended' : 'Attention') : 'Under Review'}
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 flex flex-col items-center justify-center text-center my-auto">
          {status === 'rejected' ? (
            <>
              {/* Alert Icon Badge */}
              <div className="relative inline-flex items-center justify-center mb-6">
                <div
                  className={`w-20 h-20 rounded-[28px] flex items-center justify-center shadow-lg border ${
                    isSuspended
                      ? 'bg-red-50 border-red-200 text-red-500'
                      : 'bg-amber-50 border-amber-200 text-amber-600'
                  }`}
                >
                  {isSuspended ? (
                    <AlertOctagon size={36} className="stroke-[2.2]" />
                  ) : (
                    <RefreshCw size={36} className="stroke-[2.2]" />
                  )}
                </div>
              </div>

              {isSuspended ? (
                <>
                  <h1 className="font-sans text-3xl sm:text-[34px] font-extrabold text-[#1C1917] tracking-tight leading-tight mb-3">
                    Account Suspended
                  </h1>
                  <p className="text-sm font-medium text-[#1C1917]/70 leading-relaxed mb-6 max-w-[340px] mx-auto">
                    Your account has been suspended by the administrator for violating community guidelines.
                  </p>
                  <div className="w-full p-6 text-left mb-6 rounded-3xl border border-red-200/80 bg-red-50/50 backdrop-blur-sm shadow-xs">
                    <h3 className="text-sm font-bold text-red-700 mb-1">Access Restricted</h3>
                    <p className="text-xs font-medium text-red-600/80 leading-relaxed">
                      If you believe this is a mistake, please reach out to our support team at support@cupid.com.
                    </p>
                  </div>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-xs font-bold text-[#1C1917]/50 hover:text-[#FF6A39] transition-colors"
                  >
                    <ArrowLeft size={14} /> Back to Home
                  </Link>
                </>
              ) : (
                <>
                  <h1 className="font-sans text-3xl sm:text-[34px] font-extrabold text-[#1C1917] tracking-tight leading-tight mb-3">
                    Profile Needs Attention
                  </h1>
                  <p className="text-sm font-medium text-[#1C1917]/70 leading-relaxed mb-6 max-w-[340px] mx-auto">
                    Your profile was not approved. Please update your details or re-upload your payment proof.
                  </p>
                  <div className="flex flex-col gap-3 w-full mb-6">
                    <Link
                      href="/signup"
                      className="w-full h-[52px] rounded-full text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_10px_26px_rgba(255,90,38,0.35)] cursor-pointer"
                      style={{
                        background: 'linear-gradient(90deg, #FF6A39 0%, #FF451A 100%)'
                      }}
                    >
                      <span>Edit Profile & Resubmit</span>
                      <ArrowRight size={16} />
                    </Link>
                    {isMaleProfile && (
                      <Link
                        href="/payment"
                        className="w-full h-[52px] rounded-full bg-white border border-black/10 text-[#1C1917] font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-black/5 transition-all cursor-pointer shadow-xs"
                      >
                        <span>Re-upload Payment Proof</span>
                      </Link>
                    )}
                  </div>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-xs font-bold text-[#1C1917]/50 hover:text-[#FF6A39] transition-colors"
                  >
                    <ArrowLeft size={14} /> Back to Home
                  </Link>
                </>
              )}
            </>
          ) : (
            <>
              {/* Animated Clock / Status Emblem */}
              <div className="relative inline-flex items-center justify-center mb-6">
                <div className="w-20 h-20 rounded-[28px] bg-white/95 border border-black/10 flex items-center justify-center shadow-[0_12px_32px_rgba(255,106,57,0.18)]">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#FF6A39] to-[#FF451A] flex items-center justify-center text-white shadow-md">
                    <Clock size={28} className="stroke-[2.4] animate-pulse" />
                  </div>
                </div>
              </div>

              <h1 className="font-sans text-3xl sm:text-[36px] font-extrabold text-[#1C1917] tracking-tight leading-tight mb-2.5">
                {isFree ? 'Profile Under Review' : 'Payment Under Review'}
              </h1>

              <p className="text-xs sm:text-sm font-medium text-[#1C1917]/70 leading-relaxed mb-6 max-w-[340px] mx-auto">
                {isFree
                  ? 'We received your profile details! Verification is typically completed within 24 hours.'
                  : 'We have received your payment proof! The administrator is reviewing it and your profile will be approved shortly.'}
              </p>

              {/* Receipt / Screenshot Submitted Pill */}
              {paymentScreenshot && (
                <div className="w-full mb-5 p-4 rounded-2xl bg-white/90 border border-black/10 flex items-center justify-between text-left shadow-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black text-sm border border-emerald-100">
                      <CheckCircle2 size={18} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#1C1917]">Payment Proof Submitted</h4>
                      <p className="text-[11px] font-medium text-[#1C1917]/50">Matching against bank records</p>
                    </div>
                  </div>
                  <Link
                    href="/payment"
                    className="text-xs font-bold text-[#FF6A39] hover:underline"
                  >
                    Change
                  </Link>
                </div>
              )}

              {/* What Happens Next Card (Clean, modern stepper, strictly NO stars and NO hearts) */}
              <div className="w-full bg-white/90 border border-black/10 rounded-3xl p-6 sm:p-7 text-left mb-5 shadow-sm">
                <h3 className="text-sm font-extrabold text-[#1C1917] uppercase tracking-wider mb-4">
                  What happens next?
                </h3>
                {[
                  {
                    icon: CheckCircle2,
                    title: isFree ? 'Profile Submitted' : 'Profile & Payment Submitted',
                    desc: 'Your details and payment proof have been securely recorded.',
                    done: true,
                    active: false,
                  },
                  {
                    icon: Clock,
                    title: 'Admin Verification',
                    desc: 'Admin verifies profile identity and authenticity in the backend.',
                    done: false,
                    active: true,
                  },
                  {
                    icon: UserCheck,
                    title: 'Profile Goes Live',
                    desc: 'Once approved, you will be redirected directly to matches!',
                    done: false,
                    active: false,
                  },
                ].map((item, i) => (
                  <div key={i} className="flex gap-3.5 items-start mb-4.5 last:mb-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs border ${
                        item.done
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                          : item.active
                          ? 'bg-[#FF6A39]/10 text-[#FF6A39] border-[#FF6A39]/20'
                          : 'bg-black/5 text-[#1C1917]/40 border-black/5'
                      }`}
                    >
                      <item.icon size={16} className="stroke-[2.2]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-xs sm:text-sm font-extrabold ${
                          item.done || item.active ? 'text-[#1C1917]' : 'text-[#1C1917]/50'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px] font-medium text-[#1C1917]/55 mt-0.5 leading-snug">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Email Notification Note */}
              <div className="w-full flex items-center gap-2.5 justify-center mb-6 p-3.5 bg-white/80 border border-black/5 rounded-2xl shadow-2xs">
                <Mail size={15} className="text-[#1C1917]/45 flex-shrink-0" />
                <span className="text-[11px] font-bold text-[#1C1917]/65 text-left leading-tight">
                  You will also receive a notification as soon as your account is approved
                </span>
              </div>

              {/* Bottom Actions */}
              <div className="flex items-center justify-center gap-4">
                {!isFree && (
                  <>
                    <Link
                      href="/payment"
                      className="text-xs font-bold text-[#FF6A39] hover:underline"
                    >
                      Payment Page
                    </Link>
                    <span className="text-[#1C1917]/20">·</span>
                  </>
                )}
                <Link
                  href="/"
                  className="text-xs font-bold text-[#1C1917]/50 hover:text-[#1C1917] transition-colors inline-flex items-center gap-1"
                >
                  <ArrowLeft size={13} /> Back to Home
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Micro Footer */}
        <div className="w-full pt-4 text-center">
          <p className="text-[11px] font-medium text-[#1C1917]/40">
            Need help? Contact{' '}
            <a href="mailto:support@cupid.com" className="font-bold underline hover:text-[#1C1917]">
              support@cupid.com
            </a>
          </p>
        </div>

      </div>
      </ScreenScroll>
    </AppShell>
  );
}
