import React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText, CheckCircle2, Heart } from 'lucide-react';
import { AppShell, ScreenScroll } from '@/components/AppShell';

export const metadata = {
  title: 'Terms & Conditions — Cupid Dating',
  description: 'Cupid terms of service, membership rules, community guidelines, and verified human dating policies.',
};

export default function TermsPage() {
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
            <FileText size={24} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
              Terms &amp; Conditions
            </h1>
            <p className="text-xs text-gray-500 font-medium">Last Updated: October 2026</p>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-gray-100 shadow-[0_16px_40px_rgba(0,0,0,0.03)] space-y-6 text-sm text-gray-700 leading-relaxed">
          <p className="text-base text-gray-900 font-medium">
            By creating an account or using Cupid, you agree to these Terms &amp; Conditions. Please read them thoroughly.
          </p>

          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-[#FF5722]" />
              1. Minimum Age (18+) Strict Policy
            </h2>
            <p>
              You must be at least 18 years of age to access Cupid. Creating an account if you are underage is strictly prohibited and results in immediate account termination.
            </p>
          </div>

          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              2. Manual Human Verification
            </h2>
            <p>
              To maintain an authentic platform without bots or catfishes, all submissions are manually vetted by human administrators before access is granted. Submissions containing impersonation, celebrity photos, or inappropriate content will be rejected.
            </p>
          </div>

          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              3. Community Standards &amp; Safety
            </h2>
            <p>
              Harassment, hate speech, threats, unsolicited explicit content, or fraudulent activities are grounds for instant permanent expulsion. If you experience inappropriate behavior, use the built-in profile reporting tool immediately.
            </p>
          </div>

          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              4. Upfront Pricing &amp; Zero Hidden Subscriptions
            </h2>
            <p>
              Cupid charges transparent, one-time fees for verification and browsing. We never store credit cards for recurring auto-billing.
            </p>
          </div>

          <div className="border-t border-gray-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-gray-500">
              Need assistance? Email{' '}
              <a href="mailto:cupid.livepro@gmail.com" className="text-[#FF5722] font-semibold underline">
                cupid.livepro@gmail.com
              </a>
            </div>
            <Link
              href="/signup"
              className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] text-white text-xs font-bold shadow-md hover:opacity-95 transition-all"
            >
              Get Started
            </Link>
          </div>
        </div>
      </main>
      </ScreenScroll>
    </AppShell>
  );
}
