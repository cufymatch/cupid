'use client';
import React from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { ScreenScroll } from '@/components/AppShell';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PrivacyPolicyModal({ isOpen, onClose }: PrivacyPolicyModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden overscroll-contain">
      <div className="bg-white rounded-3xl max-w-xl w-full max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl relative text-[#1C1917]">
        <div className="flex items-center justify-between p-6 sm:p-8 pb-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FFF2ED] text-[#FF5722]">
              <ShieldCheck size={22} />
            </div>
            <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">Privacy Policy</h2>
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
            <strong>Effective Date:</strong> October 2026 • Cupid Dating App
          </p>

          <p>
            At <strong>Cupid</strong>, your privacy and peace of mind are foundational. We are built on verified, intentional connections, transparent principles, and zero tolerance for data brokers or spam.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            1. Information We Collect
          </h3>
          <p>
            We only collect information necessary to curate authentic connections:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Account Credentials:</strong> Email, phone number, and encrypted passwords.</li>
            <li><strong>Profile Details:</strong> First name, age (18+ strictly enforced), city, bio, occupation, education, and lifestyle habits.</li>
            <li><strong>Media:</strong> Photos uploaded for your profile card and manual admin verification.</li>
            <li><strong>Verification &amp; Safety:</strong> Payment verification proofs reviewed by administrators to prevent bots and malicious networks.</li>
          </ul>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            2. 100% Zero Data Sale Policy
          </h3>
          <p>
            Cupid <strong>never</strong> sells, licenses, trades, or rents your personal profile information, photos, or private chat messages to third-party advertisers, data miners, or external marketing platforms.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            3. Security &amp; Encryption
          </h3>
          <p>
            All network communication with Cupid servers is strictly encrypted using TLS 1.3/HTTPS. Profile photos and payment screenshots are secured via Supabase Storage policies with strict Row Level Security (RLS) ensuring unauthorized accounts cannot access private assets.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            4. Realtime Messages &amp; Chat Privacy
          </h3>
          <p>
            Chat conversations are strictly confined to mutual, approved matches. Once either member chooses to unmatch, conversation access is instantly revoked for both participants.
          </p>

          <h3 className="font-bold text-gray-900 text-sm sm:text-base pt-2">
            5. Complete Account Deletion
          </h3>
          <p>
            You hold total ownership of your digital identity. You may permanently delete your account, profile data, match history, and photos at any time directly in <em>My Profile &gt; Delete Account</em>.
          </p>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] text-white text-xs font-bold shadow-md hover:opacity-95"
            >
              I Understand
            </button>
          </div>
        </ScreenScroll>
      </div>
    </div>
  );
}
