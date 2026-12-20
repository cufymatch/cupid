import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Lock, Heart, CheckCircle2 } from 'lucide-react';
import { AppShell, ScreenScroll } from '@/components/AppShell';

export const metadata = {
  title: 'Privacy Policy — Cupid Dating',
  description: 'Understand how Cupid protects your privacy, profile information, and photos with zero data sales and human audit verification.',
};

export default function PrivacyPage() {
  return (
    <AppShell className="bg-[#FCFBF7] text-[#1C1917] font-sans selection:bg-[#FF5722] selection:text-white">
      {/* Top Header */}
      <header className="flex-shrink-0 z-30 bg-[#FCFBF7]/95 border-b border-gray-200/70 px-4 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs font-bold text-gray-700 hover:text-black transition-colors"
          >
            <ArrowLeft size={16} />
            <span>Back to Cupid</span>
          </Link>
          <div className="flex items-center gap-1.5 font-extrabold text-sm tracking-tight">
            <Heart size={16} className="text-[#FF5722] fill-[#FF5722]" />
            <span>CUPID</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <ScreenScroll>
      <main className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] text-white flex items-center justify-center shadow-md">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
              Privacy Policy
            </h1>
            <p className="text-xs text-gray-500 font-medium">Effective Date: October 2026</p>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-gray-100 shadow-[0_16px_40px_rgba(0,0,0,0.03)] space-y-6 text-sm text-gray-700 leading-relaxed">
          <p className="text-base text-gray-900 font-medium">
            At <strong>Cupid</strong>, we believe authentic love starts with trust. We collect only what is necessary to create verified, intentional matches and never monetize your personal data through advertisements or third-party brokers.
          </p>

          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-[#10B981]" />
              1. Information We Collect &amp; Why
            </h2>
            <p className="mb-3">
              To operate our human-audited dating community, we process:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
              <li><strong>Registration Data:</strong> Email, phone number, and securely hashed passwords.</li>
              <li><strong>Profile Insights:</strong> Name, age, gender, city, occupation, education, bio, and lifestyle habits.</li>
              <li><strong>Photos &amp; Prompts:</strong> Uploaded images to display on your verified profile card.</li>
              <li><strong>Verification Proofs:</strong> Payment confirmation screenshots to verify human intent and prevent bot networks.</li>
            </ul>
          </div>

          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center gap-2">
              <Lock size={18} className="text-[#FF6A39]" />
              2. Absolute Zero Data Sale Commitment
            </h2>
            <p>
              We do <strong>NOT</strong> sell, rent, trade, or share your profile details, pictures, or chat logs with marketing agencies or data brokers. Your profile is strictly shown to other verified members seeking genuine relationships.
            </p>
          </div>

          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              3. Data Security &amp; Storage
            </h2>
            <p>
              Your data is stored within certified cloud datacenters utilizing PostgreSQL Row Level Security (RLS) policies and HTTPS TLS 1.3 encryption. Only authorized administrators possess restricted audit access to approve profiles.
            </p>
          </div>

          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              4. Complete User Deletion Rights
            </h2>
            <p>
              You maintain sovereign ownership of your data. You may delete your profile, media files, and active conversations permanently from the <em>My Profile &gt; Delete Account</em> button at any time.
            </p>
          </div>

          <div className="border-t border-gray-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-gray-500">
              Questions? Contact us at{' '}
              <a href="mailto:cupid.livepro@gmail.com" className="text-[#FF5722] font-semibold underline">
                cupid.livepro@gmail.com
              </a>
            </div>
            <Link
              href="/signup"
              className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] text-white text-xs font-bold shadow-md hover:opacity-95 transition-all"
            >
              Join Cupid Now
            </Link>
          </div>
        </div>
      </main>
      </ScreenScroll>
    </AppShell>
  );
}
