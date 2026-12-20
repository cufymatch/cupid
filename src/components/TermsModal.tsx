'use client';
import React from 'react';
import { X, FileText } from 'lucide-react';
import { ScreenScroll } from '@/components/AppShell';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function TermsModal({ isOpen, onClose }: TermsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden overscroll-contain">
      <div className="bg-white rounded-3xl max-w-xl w-full max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl relative text-[#1C1917]">
        <div className="flex items-center justify-between p-6 sm:p-8 pb-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FFF2ED] text-[#FF5722]">
              <FileText size={22} />
            </div>
            <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">Terms &amp; Conditions</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <ScreenScroll className="p-6 sm:p-8 pt-4 space-y-4 text-xs sm:text-sm text-gray-600 leading-relaxed">
          <p className="text-gray-400 text-xs">
            <strong>Last Updated:</strong> October 2026 • Cupid Dating App
          </p>

          <p>
            Welcome to <strong>Cupid</strong>. By creating an account, browsing profiles, or accessing any service provided by Cupid, you agree to comply with and be bound by the following Terms &amp; Conditions.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            1. Strict Age Eligibility (18+)
          </h3>
          <p>
            You must be at least eighteen (18) years of age to register or use Cupid. Registering with false age information constitutes a breach of contract and results in immediate permanent expulsion without refund.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            2. Verified Human Community &amp; Moderation
          </h3>
          <p>
            Every profile submitted to Cupid undergoes manual human administrator verification before gaining access to browse members. We reserve the right to decline or request resubmission for any profile displaying deceptive photos, celebrity impersonations, or inappropriate content.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            3. Zero Tolerance for Harassment &amp; Catfishing
          </h3>
          <p>
            Cupid maintains a zero-tolerance policy towards harassment, abusive speech, blackmail, stalking, non-consensual media sharing, or solicitation. Members reported with verifiable evidence will face instant permanent banning and referral to legal authorities where warranted.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            4. Transparent Fees &amp; Zero Auto-Debits
          </h3>
          <p>
            Cupid operates with upfront, transparent pass fees. We never store credit cards for sneaky hidden recurring charges or unauthorized auto-debits. Membership is explicitly one-time per validity period.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            5. Limitation of Liability
          </h3>
          <p>
            Cupid fosters safe digital introductions, but we urge members to exercise prudent judgment when meeting in person. Always choose public venues, inform friends, and prioritize personal safety.
          </p>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] text-white text-xs font-bold shadow-md hover:opacity-95"
            >
              Accept Terms
            </button>
          </div>
        </ScreenScroll>
      </div>
    </div>
  );
}
