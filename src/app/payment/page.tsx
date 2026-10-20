'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import { 
  Heart, Copy, CheckCircle, ArrowRight, ShieldCheck, 
  Clock, Smartphone, AlertCircle, RefreshCw, Upload, Check,
  Camera, Lock, CheckCircle2
} from 'lucide-react';

const ADMIN_UPI_ID = process.env.NEXT_PUBLIC_UPI_ID || 'aditya.378@superyes';

const PLANS = [
  { id: '1day', name: '1 Day Access', price: 49, desc: 'Quick trial to test matches', badge: 'Trial' },
  { id: '7days', name: '7 Days (1 Week)', price: 99, desc: 'Popular for finding dates fast', badge: 'Popular' },
  { id: '15days', name: '15 Days Access', price: 149, desc: 'Great value with unlimited likes', badge: 'Great Value' },
  { id: '30days', name: '30 Days (1 Month)', price: 249, desc: 'Best for serious relationships', badge: 'Best Choice' }
];

export default function PaymentPage() {
  const router = useRouter();
  const [userId, setUserId] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<string>('30days');
  const [isRenewal, setIsRenewal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [orderId, setOrderId] = useState<string>('');
  const [sessionSeconds, setSessionSeconds] = useState(300); // 5 min countdown
  
  // YouPI-PG Check State
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [autoApproved, setAutoApproved] = useState(false);
  const [showProcessingModal, setShowProcessingModal] = useState(false);
  const [utrInput, setUtrInput] = useState('');
  const [highlightUtr, setHighlightUtr] = useState(false);

  // Screenshot Upload State
  const [showScreenshotForm, setShowScreenshotForm] = useState(false);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [uploadingManual, setUploadingManual] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activePlan = PLANS.find(p => p.id === selectedPlan) || PLANS[3];

  useEffect(() => {
    const initUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      setUserId(user.id);
      
      const genOrderId = `CUP-${user.id.slice(0, 5).toUpperCase()}-${Date.now().toString().slice(-6)}`;
      setOrderId(genOrderId);

      const { data: profile } = await supabase
        .from('profiles')
        .select('gender, status, phone, prompts, expires_at')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        setUserPhone(profile.phone || '');

        const isMale = (g: string) => {
          if (!g) return false;
          const lower = g.toLowerCase();
          return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
        };

        if (!isMale(profile.gender)) {
          if (profile.status === 'approved') router.replace('/browse');
          else router.replace('/pending');
          return;
        }

        const isExpired = profile.status === 'expired' || (profile.status === 'approved' && profile.expires_at && new Date(profile.expires_at) < new Date());
        if (isExpired) {
          setIsRenewal(true);
        } else if (profile.status === 'approved') {
          router.replace('/browse');
          return;
        }
      }
    };

    initUser();
  }, [router]);

  // Real-time listener: if profile gets approved by admin or bank observer, auto-redirect!
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`profile-status-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${userId}`,
        },
        (payload) => {
          if (payload.new && (payload.new as any).status === 'approved') {
            setAutoApproved(true);
            setShowProcessingModal(false);
            toast.success('Payment Verified! Account Approved!', { duration: 4000 });
            setTimeout(() => {
              router.push('/browse');
            }, 1200);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, router]);

  // Generate dynamic vector QR code
  useEffect(() => {
    if (!orderId || !activePlan) return;

    const upiUri = `upi://pay?pa=${ADMIN_UPI_ID}&pn=Cupid%20App&am=${activePlan.price}&tr=${orderId}&tn=Cupid%20${activePlan.name}&cu=INR`;

    QRCode.toDataURL(upiUri, {
      width: 340,
      margin: 1.5,
      color: {
        dark: '#2A0B1E',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'H',
    })
      .then((url) => setQrCodeDataUrl(url))
      .catch((err) => console.error('QR code generation failed:', err));
  }, [orderId, activePlan]);

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSessionSeconds((prev) => {
        if (prev <= 1) {
          setOrderId(`CUP-${userId.slice(0, 5).toUpperCase()}-${Date.now().toString().slice(-6)}`);
          return 300;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [userId]);

  // Register checkout presence for collision detection when viewing plan
  useEffect(() => {
    if (!userId || !activePlan?.price) return;
    fetch('/api/payment/checkout-presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, amount: activePlan.price }),
    }).catch(() => {});
  }, [userId, activePlan?.price]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const copyUPI = () => {
    navigator.clipboard.writeText(ADMIN_UPI_ID);
    setCopied(true);
    toast.success('UPI ID copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  // ⚡ YOUPI-PG PAYMENT DONE CHECK: Automated Bank Verification (Smart Progressive Verification)
  const handlePaymentDoneCheck = async () => {
    const cleanDigits = utrInput.replace(/\D/g, '');
    if (cleanDigits && cleanDigits.length !== 12) {
      toast.error('If providing UPI Ref ID / UTR, it must be exactly 12 digits.');
      return;
    }

    setCheckingPayment(true);
    setShowProcessingModal(true);
    setVerificationError(null);
    setHighlightUtr(false);

    try {
      const res = await fetch('/api/payment/verify-upi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          phone: userPhone,
          planId: activePlan.id,
          amount: activePlan.price,
          orderId,
          utr: cleanDigits || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.verified) {
        setTimeout(() => {
          setShowProcessingModal(false);
          setVerificationError(
            data.message || 'Payment has not been confirmed by the bank yet. Please upload your payment screenshot below so the admin can verify and approve your account.'
          );

          if (data.fallbackToScreenshot) {
            // UTR failed or not found in bank SMS -> Open screenshot form immediately
            setShowScreenshotForm(true);
            setTimeout(() => {
              document.getElementById('screenshot-section')?.scrollIntoView({ behavior: 'smooth' });
            }, 100);
          } else if (data.requiresUtr) {
            // Collision or UTR needed
            setHighlightUtr(true);
            setTimeout(() => {
              document.getElementById('utr-input-box')?.scrollIntoView({ behavior: 'smooth' });
            }, 100);
          } else {
            setShowScreenshotForm(true);
            setTimeout(() => {
              document.getElementById('screenshot-section')?.scrollIntoView({ behavior: 'smooth' });
            }, 100);
          }
        }, 1200);
        return;
      }

      // Bank payment confirmed!
      setTimeout(() => {
        setShowProcessingModal(false);
        setAutoApproved(true);
        toast.success('Bank Payment Verified by YouPI-PG! Profile Activated!', { duration: 4000 });
        setTimeout(() => {
          router.push(data.redirectUrl || '/browse');
        }, 1200);
      }, 1000);

    } catch (err: any) {
      setTimeout(() => {
        setShowProcessingModal(false);
        setVerificationError('Could not verify bank credit automatically. Please upload your payment screenshot below.');
        setShowScreenshotForm(true);
        setTimeout(() => {
          document.getElementById('screenshot-section')?.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }, 1200);
    } finally {
      setCheckingPayment(false);
    }
  };

  // 📸 SCREENSHOT SUBMISSION: For Admin Backend Review
  const handleScreenshotSubmit = async () => {
    if (!screenshotFile || !userId) {
      toast.error('Please select your payment screenshot first.');
      return;
    }
    setUploadingManual(true);
    try {
      let publicScreenshotUrl = screenshotPreview;

      // Upload file to Supabase storage
      try {
        const ext = screenshotFile.name.split('.').pop();
        const path = `payments/${userId}_${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from('payment-screenshots').upload(path, screenshotFile);
        if (!upErr) {
          const { data: urlData } = supabase.storage.from('payment-screenshots').getPublicUrl(path);
          if (urlData?.publicUrl) publicScreenshotUrl = urlData.publicUrl;
        }
      } catch (storageErr) {
        console.warn('Storage upload fallback to preview URL:', storageErr);
      }

      // Update prompts with plan metadata
      const { data: profile } = await supabase.from('profiles').select('prompts').eq('id', userId).maybeSingle();
      const currentPrompts = (profile?.prompts || []).filter(
        (p: any) => p.question !== '_metadata_selected_plan' && p.question !== '_metadata_plan_amount'
      );
      currentPrompts.push({ question: '_metadata_selected_plan', answer: activePlan.id });
      currentPrompts.push({ question: '_metadata_plan_amount', answer: String(activePlan.price) });

      const { error } = await supabase.from('profiles').update({
        payment_screenshot: publicScreenshotUrl,
        status: 'pending',
        prompts: currentPrompts,
      }).eq('id', userId);

      if (error) throw error;
      toast.success('Screenshot submitted! Admin will verify and activate your account.');
      setTimeout(() => router.push('/pending'), 1500);

    } catch (err: any) {
      toast.error(err.message || 'Submission failed. Please try again.');
    } finally {
      setUploadingManual(false);
    }
  };

  const rawUpiUri = `upi://pay?pa=${ADMIN_UPI_ID}&pn=Cupid%20App&am=${activePlan.price}&tr=${orderId}&cu=INR`;

  return (
    <div className="min-h-screen mesh-gradient-bg flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Background orbs */}
      <div className="absolute top-[10%] left-[8%] orb-purple pointer-events-none opacity-60" />
      <div className="absolute bottom-[10%] right-[8%] orb-orange pointer-events-none opacity-60" />

      {/* Processing Modal Sheet (YouPI-PG Authentic Modal) */}
      {showProcessingModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl border border-gray-100">
            <div className="w-16 h-16 rounded-full bg-orange-100 text-[#FF6A39] flex items-center justify-center mx-auto mb-4 animate-pulse">
              <RefreshCw size={30} className="animate-spin text-[#FF6A39]" />
            </div>
            <h3 className="font-serif text-xl font-extrabold text-[#1C1917] mb-2">
              Processing Payment...
            </h3>
            <p className="text-xs text-[#1C1917]/60 leading-relaxed">
              Checking your payment with bank credit records. This will only take a few seconds.
            </p>
          </div>
        </div>
      )}

      <div className="w-full max-w-[540px] relative z-10 py-6">
        {/* Header */}
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center gap-2 mb-2 group">
            <img src="/logo.png" alt="Cupid Logo" className="w-10 h-10 rounded-2xl object-contain shadow-md group-hover:scale-105 transition-transform duration-300" />
            <span className="font-serif text-2xl font-black tracking-tight text-[#1C1917]">Cupid</span>
          </Link>

          <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-[#1C1917]">
            {isRenewal ? 'Renew Your Membership' : 'Complete Payment'}
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#1C1917]/60 mt-1 max-w-[400px] mx-auto">
            Choose a plan, scan QR or tap your UPI app to pay, and verify your account.
          </p>
        </div>

        {/* YouPI Gateway Container */}
        <div className="glass p-6 sm:p-8 rounded-[32px] border border-white/60 shadow-2xl backdrop-blur-xl">
          {/* Success Screen */}
          {autoApproved ? (
            <div className="text-center py-10">
              <div className="w-20 h-20 rounded-full bg-emerald-100 border-2 border-emerald-400 text-emerald-600 flex items-center justify-center mx-auto mb-4 animate-bounce">
                <Check size={40} className="stroke-[3]" />
              </div>
              <h2 className="font-serif text-3xl font-extrabold text-[#1C1917] mb-2">
                Payment Verified!
              </h2>
              <p className="text-sm font-semibold text-emerald-700 mb-6">
                Your profile is active for {activePlan.name}.
              </p>
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#1C1917]/50">
                <RefreshCw size={14} className="animate-spin" />
                <span>Redirecting directly to matches...</span>
              </div>
            </div>
          ) : (
            <>
              {/* Step 1: Select Plan */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#1C1917]/50">
                    Step 1: Choose Your Plan
                  </span>
                  <span className="text-[11px] font-bold text-[#FF6A39]">
                    Selected: ₹{activePlan.price}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {PLANS.map((plan) => {
                    const isSelected = selectedPlan === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setSelectedPlan(plan.id)}
                        className={`relative rounded-2xl p-3 text-left transition-all duration-200 border-2 ${
                          isSelected
                            ? 'bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] text-white border-transparent shadow-lg scale-[1.02]'
                            : 'bg-white/50 hover:bg-white/80 border-[#FF6A39]/15 text-[#1C1917]'
                        }`}
                      >
                        {plan.badge && (
                          <span
                            className={`absolute -top-2 right-2 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              isSelected
                                ? 'bg-white text-[#581C3F] shadow-sm'
                                : 'bg-[#FF6A39] text-white'
                            }`}
                          >
                            {plan.badge}
                          </span>
                        )}
                        <div className="font-bold text-xs truncate">{plan.name}</div>
                        <div className="font-serif text-xl font-black mt-1">₹{plan.price}</div>
                        <div
                          className={`text-[10px] mt-1 leading-tight line-clamp-1 ${
                            isSelected ? 'text-white/80' : 'text-[#1C1917]/50'
                          }`}
                        >
                          {plan.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: YouPI Gateway Card */}
              <div className="mb-6 bg-gradient-to-b from-white/90 to-white/50 border border-[#FF6A39]/20 rounded-3xl p-5 sm:p-6 shadow-inner text-center">
                <div className="flex items-center justify-between mb-4 px-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]/70">
                    <ShieldCheck size={16} className="text-emerald-600" />
                    <span>YouPI-PG Sovereign Gateway</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-100 text-[#FF6A39] text-xs font-bold">
                    <Clock size={13} />
                    <span>Expires in: {formatTimer(sessionSeconds)}</span>
                  </div>
                </div>

                {/* QR Code Container */}
                <div className="inline-block relative p-3 rounded-2xl bg-white shadow-xl border border-black/5 mx-auto mb-4">
                  {qrCodeDataUrl ? (
                    <img
                      src={qrCodeDataUrl}
                      alt="UPI QR Code"
                      className="w-[190px] h-[190px] sm:w-[210px] sm:h-[210px] object-contain rounded-xl mx-auto"
                    />
                  ) : (
                    <div className="w-[190px] h-[190px] flex items-center justify-center bg-gray-100 rounded-xl">
                      <RefreshCw size={24} className="animate-spin text-gray-400" />
                    </div>
                  )}

                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-10 h-10 rounded-full bg-[#581C3F] text-white flex items-center justify-center font-serif text-lg font-black shadow-lg border-2 border-white">
                      ₹
                    </div>
                  </div>
                </div>

                {/* Amount to pay */}
                <div className="mb-3">
                  <div className="text-xs font-bold text-[#1C1917]/50 uppercase tracking-wider">Exact Amount to Pay</div>
                  <div className="font-serif text-3xl font-black text-[#581C3F]">₹{activePlan.price}</div>
                </div>

                {/* UPI ID Box */}
                <div className="flex items-center justify-between gap-2 max-w-sm mx-auto bg-white/80 border border-[#FF6A39]/20 rounded-2xl px-4 py-2.5 mb-4 shadow-sm">
                  <div className="text-left overflow-hidden">
                    <div className="text-[10px] font-bold text-[#1C1917]/40 uppercase tracking-wider">UPI ID / VPA</div>
                    <div className="font-mono text-sm font-bold text-[#1C1917] truncate select-all">
                      {ADMIN_UPI_ID}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={copyUPI}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      copied
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-[#FF6A39]/10 text-[#FF6A39] hover:bg-[#FF6A39]/20'
                    }`}
                  >
                    {copied ? (
                      <>
                        <CheckCircle size={14} />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 1-Tap Mobile UPI Launchers */}
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1C1917]/50 mb-2 flex items-center justify-center gap-1.5">
                    <Smartphone size={13} />
                    <span>Pay with your UPI App</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <a
                      href={`phonepe://pay?pa=${ADMIN_UPI_ID}&pn=Cupid%20App&am=${activePlan.price}&tr=${orderId}&cu=INR`}
                      className="py-2.5 px-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow transition-all flex items-center justify-center gap-1.5 active:scale-95"
                    >
                      <span>PhonePe</span>
                    </a>
                    <a
                      href={`tez://upi/pay?pa=${ADMIN_UPI_ID}&pn=Cupid%20App&am=${activePlan.price}&tr=${orderId}&cu=INR`}
                      className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow transition-all flex items-center justify-center gap-1.5 active:scale-95"
                    >
                      <span>Google Pay</span>
                    </a>
                    <a
                      href={`paytmmp://pay?pa=${ADMIN_UPI_ID}&pn=Cupid%20App&am=${activePlan.price}&tr=${orderId}&cu=INR`}
                      className="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow transition-all flex items-center justify-center gap-1.5 active:scale-95"
                    >
                      <span>Paytm</span>
                    </a>
                    <a
                      href={rawUpiUri}
                      className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#581C3F] to-[#FF6A39] text-white font-bold text-xs shadow transition-all flex items-center justify-center gap-1.5 active:scale-95"
                    >
                      <span>Other UPI</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Step 3: Payment Verification & Resolution */}
              <div className="space-y-4">
                {/* 12-Digit UTR Input Box */}
                <div
                  id="utr-input-box"
                  className={`bg-white/90 border-2 rounded-2xl p-4 shadow-sm text-left transition-all duration-300 ${
                    highlightUtr
                      ? 'border-[#FF6A39] ring-4 ring-[#FF6A39]/20 bg-orange-50/70'
                      : 'border-[#FF6A39]/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-black uppercase tracking-wider text-[#1C1917]/80">
                      Step 3: Auto-Verify Payment
                    </label>
                    <span className="text-[10px] font-bold text-[#FF6A39] bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                      {utrInput ? 'Direct UTR Match' : '1-Tap Auto-Match'}
                    </span>
                  </div>

                  {highlightUtr && (
                    <div className="mb-2.5 p-2.5 rounded-xl bg-orange-100 border border-orange-300 text-orange-950 text-xs font-bold flex items-center gap-1.5 animate-pulse">
                      <AlertCircle size={15} className="text-[#FF6A39] flex-shrink-0" />
                      <span>Payment confirm karne ke liye apni PhonePe/GPay receipt se 12-digit UTR enter karein.</span>
                    </div>
                  )}

                  <div className="relative">
                    <input
                      type="text"
                      maxLength={12}
                      value={utrInput}
                      onChange={(e) => {
                        setUtrInput(e.target.value.replace(/\D/g, ''));
                        if (highlightUtr) setHighlightUtr(false);
                      }}
                      placeholder="e.g. 429381928391 (Optional - single payment me direct tap karein)"
                      className="w-full bg-white border border-[#FF6A39]/30 focus:border-[#FF6A39] rounded-xl px-4 py-3 text-sm font-mono font-bold text-[#1C1917] tracking-wider placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-gray-400 outline-none transition-all shadow-inner"
                    />
                    {utrInput.length === 12 && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600 flex items-center gap-1 text-xs font-bold bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                        <CheckCircle size={14} />
                        <span>12 digits</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-[#1C1917]/60 mt-1.5 leading-relaxed">
                    Aap direct <strong>Payment Done</strong> button daba sakte hain! Agar exact ₹{activePlan.price} ki payment aayi hogi to bina UTR type kare account turant live ho jaega.
                  </p>
                </div>

                {/* Primary Button 1: YouPI-PG Payment Done */}
                <button
                  type="button"
                  disabled={checkingPayment}
                  onClick={handlePaymentDoneCheck}
                  className="w-full bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] hover:brightness-110 disabled:opacity-50 text-white rounded-2xl py-4 px-6 font-bold text-sm shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  {checkingPayment ? (
                    <>
                      <RefreshCw size={18} className="animate-spin" />
                      <span>Checking with Bank Records...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={18} />
                      <span>{utrInput ? 'Verify UTR & Activate Account' : 'Payment Done — Check Payment Status'}</span>
                    </>
                  )}
                </button>

                {/* Error Banner when YouPI-PG cannot verify automatically */}
                {verificationError && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-start gap-2.5 text-left">
                    <AlertCircle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>{verificationError}</div>
                  </div>
                )}

                {/* Screenshot Upload Card (Always available / Auto-expanded on check failure) */}
                <div
                  id="screenshot-section"
                  className={`p-5 rounded-3xl bg-white/80 border-2 text-left shadow-md transition-all duration-300 ${
                    verificationError ? 'border-amber-400 ring-4 ring-amber-100 bg-amber-50/30' : 'border-[#FF6A39]/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Camera size={16} className="text-[#FF6A39]" />
                      <h3 className="font-serif text-sm font-extrabold text-[#1C1917]">
                        Upload Payment Screenshot (Fallback / Admin Approval)
                      </h3>
                    </div>
                    {!showScreenshotForm && (
                      <button
                        type="button"
                        onClick={() => setShowScreenshotForm(true)}
                        className="text-xs font-bold text-[#FF6A39] hover:underline"
                      >
                        Upload Now
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#1C1917]/60 mb-3">
                    Agar bank SMS aane me delay ho ya UTR match na ho paye, to payment receipt ka screenshot upload karein. Admin 5 minute me verify karke approve kardega.
                  </p>

                  {(showScreenshotForm || verificationError) && (
                    <div className="space-y-3 pt-2 border-t border-[#FF6A39]/15">
                      {screenshotPreview ? (
                        <div className="relative rounded-2xl overflow-hidden border-2 border-[#FF6A39]/30 shadow-md bg-white">
                          <img
                            src={screenshotPreview}
                            alt="Receipt"
                            className="w-full max-h-56 object-contain mx-auto"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setScreenshotFile(null);
                              setScreenshotPreview('');
                            }}
                            className="absolute top-2 right-2 bg-black/75 hover:bg-black text-white text-xs px-3 py-1 rounded-full font-bold shadow"
                          >
                            ✕ Change
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => fileInputRef.current?.click()}
                          className="border-2 border-dashed border-[#FF6A39]/30 hover:border-[#FF6A39] rounded-2xl p-5 text-center cursor-pointer bg-white/50 hover:bg-white/80 transition-all"
                        >
                          <Upload size={28} className="mx-auto text-[#FF6A39] mb-1.5" />
                          <span className="text-xs font-bold text-[#1C1917]">
                            Click to select payment screenshot
                          </span>
                          <p className="text-[10px] text-[#1C1917]/40 mt-0.5">
                            Receipt from GPay, PhonePe, Paytm, or Mobile Banking
                          </p>
                        </div>
                      )}

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setScreenshotFile(file);
                            setScreenshotPreview(URL.createObjectURL(file));
                          }
                        }}
                        className="hidden"
                      />

                      <button
                        type="button"
                        disabled={!screenshotFile || uploadingManual}
                        onClick={handleScreenshotSubmit}
                        className="w-full bg-[#1C1917] hover:bg-black disabled:opacity-50 text-white rounded-xl py-3 px-4 font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {uploadingManual ? (
                          <>
                            <RefreshCw size={14} className="animate-spin" />
                            <span>Submitting Screenshot for Review...</span>
                          </>
                        ) : (
                          <>
                            <span>Submit Screenshot for Admin Approval</span>
                            <ArrowRight size={14} />
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Back Link */}
        <div className="text-center mt-6">
          <Link
            href="/"
            className="text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors"
          >
            ← Back to Cupid Home
          </Link>
        </div>
      </div>
    </div>
  );
}
