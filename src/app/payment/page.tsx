'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Heart, Upload, Copy, CheckCircle, ArrowRight } from 'lucide-react';

const UPI_ID = 'aditya.378@superyes';

const PLANS = [
  { id: '1day', name: '1 Day Access', price: 49, desc: 'Perfect for a quick match' },
  { id: '7days', name: '7 Days (1 Week)', price: 99, desc: 'Most popular for testing' },
  { id: '15days', name: '15 Days Access', price: 149, desc: 'Great value plan' },
  { id: '30days', name: '30 Days (1 Month)', price: 249, desc: 'Best for serious dating' }
];

export default function PaymentPage() {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [userId, setUserId] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const [selectedPlan, setSelectedPlan] = useState<string>('');
  const [isRenewal, setIsRenewal] = useState(false);
  const [myPrice, setMyPrice] = useState<number | null>(null);

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      setUserId(user.id);

      const { data: profile } = await supabase.from('profiles').select('gender, status, payment_screenshot, expires_at').eq('id', user.id).maybeSingle();
      if (profile) {
        const isMale = (g: string) => {
          if (!g) return false;
          const lower = g.toLowerCase();
          return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
        };
        
        const isUserMale = isMale(profile.gender);
        const isFree = !isUserMale;

        if (isFree) {
          if (profile.status === 'approved') {
            router.replace('/browse');
          } else {
            router.replace('/pending');
          }
          return;
        }

        const isExpired = profile.status === 'expired' || (profile.status === 'approved' && profile.expires_at && new Date(profile.expires_at) < new Date());

        if (isExpired) {
          setIsRenewal(true);
        } else if (profile.status === 'approved') {
          router.replace('/browse');
          return;
        } else if (profile.status === 'archived') {
          router.replace('/pending');
          return;
        } else if (profile.status === 'pending') {
          if (profile.payment_screenshot) {
            router.replace('/pending');
            return;
          }
        } else if (profile.status === 'rejected') {
          setIsRenewal(false);
        }
      }
    };
    init();
  }, [router]);

  const copyUPI = () => {
    navigator.clipboard.writeText(UPI_ID);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async () => {
    if (!screenshotFile || !userId || !selectedPlan) return;
    setUploading(true);
    try {
      const ext = screenshotFile.name.split('.').pop();
      const path = `payments/${userId}_${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('payment-screenshots').upload(path, screenshotFile);
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('payment-screenshots').getPublicUrl(path);

      // Fetch user's current prompts to add plan details metadata
      const { data: profile } = await supabase.from('profiles').select('prompts').eq('id', userId).single();
      const currentPrompts = profile?.prompts || [];

      // Filter out any existing selected plan or plan amount keys to avoid duplicates
      const updatedPrompts = currentPrompts.filter(
        (p: any) => p.question !== '_metadata_selected_plan' && p.question !== '_metadata_plan_amount'
      );
      
      // Push the chosen plan
      const planInfo = PLANS.find(p => p.id === selectedPlan);
      updatedPrompts.push({ question: '_metadata_selected_plan', answer: selectedPlan });
      updatedPrompts.push({ question: '_metadata_plan_amount', answer: String(planInfo?.price || 249) });

      const { error } = await supabase.from('profiles').update({ 
        payment_screenshot: urlData.publicUrl, 
        status: 'pending',
        prompts: updatedPrompts
      }).eq('id', userId);

      if (error) throw error;
      setUploaded(true);
      toast.success('Payment submitted! We\'ll review within 24 hours.');
      setTimeout(() => router.push('/pending'), 2000);
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen mesh-gradient-bg flex items-center justify-center p-6 relative overflow-hidden">
      
      {/* Floating blurred orbs in the background */}
      <div className="absolute top-[15%] left-[10%] orb-purple pointer-events-none" />
      <div className="absolute bottom-[15%] right-[10%] orb-orange pointer-events-none" />

      <div className="w-full max-w-[480px] relative z-10">
        
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-3 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
              </svg>
            </div>
            <span className="font-serif text-2xl font-extrabold tracking-tight text-[#1C1917]">Cupid</span>
          </Link>
          <h1 className="font-serif text-3xl font-extrabold text-[#1C1917] mb-2">
            {isRenewal ? 'Renew Your Plan' : 'Complete Payment'}
          </h1>
          <p className="text-sm font-medium text-[#1C1917]/50 leading-relaxed max-w-[340px] mx-auto">
            {isRenewal ? 'Your subscription has expired. Renew to continue swiping!' : 'One last step — choose a plan and pay to get started!'}
          </p>
        </div>

        {/* Panel Container */}
        <div className="glass p-8 md:p-10">
          {!selectedPlan ? (
            <div>
              <h2 className="text-xs font-bold text-[#1C1917]/60 uppercase tracking-widest mb-6 text-center">
                Select Subscription Plan
              </h2>
              <div className="flex flex-col gap-4">
                {PLANS.map((plan) => (
                  <div
                    key={plan.id}
                    onClick={() => {
                      setSelectedPlan(plan.id);
                      setMyPrice(plan.price);
                    }}
                    className="border-2 border-[#FF6A39]/10 hover:border-[#FF6A39]/60 hover:bg-white/40 cursor-pointer rounded-2xl p-5 flex items-center justify-between transition-all duration-200 group bg-white/20"
                  >
                    <div>
                      <h3 className="font-serif text-base font-extrabold text-[#1C1917] group-hover:text-[#FF6A39] transition-colors">
                        {plan.name}
                      </h3>
                      <p className="text-xs font-semibold text-[#1C1917]/40 mt-1">
                        {plan.desc}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="font-serif text-2xl font-black text-[#FF6A39]">
                        ₹{plan.price}
                      </div>
                      <span className="text-[10px] font-bold text-[#1C1917]/40 uppercase tracking-widest block mt-0.5">
                        Select
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              {/* Amount Box */}
              <div className="text-center mb-6 p-6 bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] rounded-3xl shadow-xl border border-white/20 text-white relative overflow-hidden">
                <p className="text-xs font-bold text-white/70 uppercase tracking-widest mb-1">Amount to Pay</p>
                <div className="font-serif text-5xl font-black">₹{myPrice}</div>
                <p className="text-[11px] font-bold text-white/50 uppercase tracking-wider mt-2">
                  Plan: {PLANS.find(p => p.id === selectedPlan)?.name}
                </p>
              </div>

              {/* Quick Pay Button for Mobile */}
              <div className="mb-6 text-center">
                <a
                  href={`upi://pay?pa=${UPI_ID}&pn=Cupid%20App&am=${myPrice}&cu=INR`}
                  className="w-full bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] hover:brightness-110 text-white rounded-2xl py-4 px-6 font-bold text-sm shadow-lg transition-all duration-200 flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <span className="text-lg">⚡</span>
                  <span>Pay Instantly via UPI App</span>
                </a>
                <p className="text-[10px] font-bold text-[#1C1917]/40 uppercase tracking-wider mt-2">
                  (Launches PhonePe, Paytm, GPay, etc.)
                </p>
              </div>

              {/* Or manual entry separator */}
              <div className="flex items-center gap-3 mb-6">
                <div className="flex-1 h-[1px] bg-[#1C1917]/10" />
                <span className="text-[10px] font-bold text-[#1C1917]/30 uppercase tracking-widest">OR PAY MANUALLY</span>
                <div className="flex-1 h-[1px] bg-[#1C1917]/10" />
              </div>

              {/* UPI Destination */}
              <div className="mb-6">
                <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2.5">Pay via UPI ID to:</label>
                <div className="flex items-center gap-3 bg-white/40 border border-[#FF6A39]/20 rounded-2xl p-4 shadow-sm">
                  <span className="flex-1 font-mono text-sm font-bold text-[#1C1917] select-all">{UPI_ID}</span>
                  <button
                    onClick={copyUPI}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${copied ? 'bg-emerald-100 text-emerald-700' : 'bg-[#FF6A39]/10 text-[#FF6A39] hover:bg-[#FF6A39]/20'}`}
                  >
                    {copied ? <><CheckCircle size={14} /><span>Copied</span></> : <><Copy size={14} /><span>Copy</span></>}
                  </button>
                </div>
              </div>

              {/* Guidelines Banner */}
              <div className="mb-6 p-4 bg-[#FF6A39]/5 border border-[#FF6A39]/15 rounded-2xl flex flex-col gap-2">
                <p className="text-xs font-bold text-[#E05325] flex items-center gap-1.5">
                  <span>📋</span> Instructions
                </p>
                {[
                  'Open any UPI app (GPay, PhonePe, Paytm)',
                  `Pay ₹${myPrice} to ${UPI_ID}`,
                  'Take a screenshot of the success screen',
                  'Upload the screenshot below'
                ].map((s, i) => (
                  <p key={i} className="text-xs font-bold text-[#1C1917]/60">
                    {i + 1}. {s}
                  </p>
                ))}
              </div>

              {/* File Dropzone */}
              <div className="mb-6">
                <p className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-3">Upload Payment Screenshot</p>
                {screenshotPreview ? (
                  <div className="relative rounded-2xl overflow-hidden border-2 border-[#FF6A39]/30 shadow-md">
                    <img src={screenshotPreview} alt="Payment screenshot" className="w-full max-h-[280px] object-contain bg-white/50" />
                    <button
                      onClick={() => { setScreenshotFile(null); setScreenshotPreview(''); }}
                      className="absolute top-3 right-3 bg-[#1C1917]/85 hover:bg-[#1C1917] text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold shadow-lg transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileRef.current?.click()}
                    className="border-2 border-dashed border-[#FF6A39]/20 hover:border-[#FF6A39]/50 rounded-2xl p-8 text-center cursor-pointer bg-white/20 hover:bg-white/30 transition-all group"
                  >
                    <Upload size={32} className="text-[#FF6A39]/50 group-hover:text-[#FF6A39] mx-auto mb-3 transition-colors" />
                    <p className="text-sm font-bold text-[#1C1917]/70">Click to upload screenshot</p>
                    <p className="text-[11px] font-semibold text-[#1C1917]/40 mt-1">JPG, PNG, WEBP</p>
                  </div>
                )}
                <input ref={fileRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={handleSubmit}
                  disabled={!screenshotFile || uploading || uploaded}
                  className="btn-primary w-full flex items-center justify-center gap-2 text-base py-3.5 shadow-lg"
                >
                  {uploaded ? <><CheckCircle size={18} /><span>Submitted!</span></> : uploading ? 'Submitting...' : <><span>Submit Payment</span><ArrowRight size={18} /></>}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlan('');
                    setMyPrice(null);
                    setScreenshotFile(null);
                    setScreenshotPreview('');
                  }}
                  className="text-xs font-bold text-[#1C1917]/40 hover:text-[#FF6A39] transition-colors py-2"
                >
                  ← Back to Plans Selection
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
