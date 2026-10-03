'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Sparkles, ShieldCheck, Clock, CheckCircle2 } from 'lucide-react';

export default function MaintenanceWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Allow admin routes through so admin can login and manage dashboard
  if (pathname?.startsWith('/admin')) {
    return <>{children}</>;
  }

  // Active by default unless NEXT_PUBLIC_MAINTENANCE_MODE is explicitly set to 'false'
  const isMaintenanceMode = process.env.NEXT_PUBLIC_MAINTENANCE_MODE !== 'false';

  if (!isMaintenanceMode) {
    return <>{children}</>;
  }

  return (
    <div className="fixed inset-0 z-[9999999] flex items-center justify-center bg-[#0a0512] text-white p-4 sm:p-6 overflow-y-auto font-sans selection:bg-rose-500 selection:text-white">
      {/* Background ambient lighting */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] sm:w-[500px] h-[320px] sm:h-[500px] bg-gradient-to-br from-orange-500/20 via-rose-600/25 to-purple-600/20 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative max-w-md w-full bg-[#160d24]/95 border border-rose-500/20 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-2xl text-center overflow-hidden">
        {/* Top Accent Line */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 via-rose-500 to-purple-600" />

        {/* Header Icon */}
        <div className="flex justify-center mb-6 mt-2">
          <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-tr from-rose-500/20 to-orange-500/20 border border-rose-500/30 text-rose-400 shadow-inner">
            <Sparkles className="w-10 h-10 animate-pulse text-rose-400" />
          </div>
        </div>

        {/* Status Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold uppercase tracking-wider mb-4">
          <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
          System Upgrade Notice
        </div>

        {/* Headline */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-3">
          We Are Upgrading Our UI & System Logic
        </h1>

        {/* Subtitle */}
        <p className="text-gray-300 text-sm leading-relaxed mb-6">
          We are updating our UI design and platform logic to enhance your experience. A brand new version will launch on <strong className="text-rose-400 font-semibold">20th October</strong>.
        </p>

        {/* Feature Cards Container */}
        <div className="space-y-3 mb-6 text-left">
          {/* Timeline Card */}
          <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-4 flex items-start gap-3.5">
            <Clock className="w-5 h-5 text-orange-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide">New Launch Date</div>
              <div className="text-base font-bold text-white mt-0.5">20th October 2026</div>
            </div>
          </div>

          {/* Account Status On Hold Card */}
          <div className="bg-white/[0.04] border border-rose-500/25 rounded-2xl p-4 flex items-start gap-3.5">
            <ShieldCheck className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-rose-300 uppercase tracking-wide">Active Accounts On Hold</div>
              <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                All active subscriptions are temporarily on hold. Your remaining active days will resume automatically from 20th October.
              </p>
            </div>
          </div>

          {/* No Additional Payment Needed Card */}
          <div className="bg-white/[0.04] border border-emerald-500/25 rounded-2xl p-4 flex items-start gap-3.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-emerald-300 uppercase tracking-wide">No Additional Fees</div>
              <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                You do <strong className="text-white font-semibold">NOT</strong> need to pay any extra fees. Your plan continues seamlessly after launch.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-xs text-gray-400 border-t border-white/10 pt-4 flex items-center justify-between">
          <span>Cupid Matchmaking System</span>
          <span className="font-mono text-gray-400">Status: Maintenance</span>
        </div>
      </div>
    </div>
  );
}
