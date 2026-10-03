'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Calendar, PauseCircle, CheckCircle2 } from 'lucide-react';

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
    <div className="fixed inset-0 z-[9999999] flex flex-col justify-between bg-[#E97A42] font-sans selection:bg-[#E36833] selection:text-white overflow-hidden">
      {/* Fullscreen Hero Image Background */}
      <div className="absolute inset-0 z-0">
        <img 
          src="/signup.png" 
          alt="Cupid Upgrade" 
          className="w-full h-full object-cover object-top filter brightness-[0.98]"
        />
        {/* Soft top gradient to ensure text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/20 pointer-events-none" />
      </div>

      {/* Top Header Text Overlay */}
      <div className="relative z-10 pt-10 sm:pt-14 px-6 sm:px-10 max-w-md">
        <motion.div
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        >
          <h1 className="text-4xl sm:text-5xl font-black text-white leading-[1.08] tracking-tight drop-shadow-md">
            We’re<br />
            Upgrading<br />
            <span className="text-[#FFDF7D] inline-flex items-center gap-1.5">
              Soon
              <span className="text-2xl sm:text-3xl animate-pulse">⚡</span>
            </span>
          </h1>

          <p className="text-white/95 text-base sm:text-lg font-medium mt-3.5 drop-shadow-sm flex items-center gap-1">
            A better experience is on the way <span className="text-rose-200">♡</span>
          </p>
        </motion.div>
      </div>

      {/* Bottom Sheet Modal with Smooth Spring Slide Up */}
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 220 }}
        className="relative z-20 w-full max-w-lg mx-auto bg-white rounded-t-[36px] sm:rounded-t-[40px] px-6 sm:px-8 pt-3.5 pb-8 shadow-[0_-12px_40px_rgba(0,0,0,0.25)] flex flex-col gap-4 max-h-[78vh] overflow-y-auto"
      >
        {/* Top Handle Bar */}
        <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto my-1 shrink-0" />

        {/* Notice Description */}
        <p className="text-gray-700 text-sm sm:text-base leading-relaxed font-normal mt-1">
          We are updating our app design and system logic to make your experience faster and better. A new version will launch on <strong className="text-[#E36833] font-bold">20th October</strong>.
        </p>

        {/* 3 Highlight Cards */}
        <div className="space-y-3.5 mt-1">
          {/* Card 1: New Launch Date */}
          <div className="bg-[#FFF5F0] border border-[#FFE4D6] rounded-2xl p-4 flex items-center gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#FFEAE0] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-[#E36833]" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#E36833] tracking-wide">New Launch Date</div>
              <div className="text-base sm:text-lg font-extrabold text-gray-900 mt-0.5">20th October 2026</div>
            </div>
          </div>

          {/* Card 2: Active Accounts on Hold */}
          <div className="bg-[#FFF0F0] border border-[#FFE0E0] rounded-2xl p-4 flex items-start gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#FFE0E0] flex items-center justify-center shrink-0 mt-0.5">
              <PauseCircle className="w-5 h-5 text-[#E54848]" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#E54848] tracking-wide">Active Accounts on Hold</div>
              <p className="text-xs sm:text-sm text-gray-600 font-medium leading-snug mt-0.5">
                All active subscriptions are temporarily on hold. Your remaining active days will resume automatically from 20th October.
              </p>
            </div>
          </div>

          {/* Card 3: No Additional Fees */}
          <div className="bg-[#EBF7EE] border border-[#DCFCE7] rounded-2xl p-4 flex items-start gap-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#DCFCE7] flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#15803D] tracking-wide">No Additional Fees</div>
              <p className="text-xs sm:text-sm text-gray-600 font-medium leading-snug mt-0.5">
                You do <strong className="font-bold text-gray-900">NOT</strong> need to pay any extra fees. Your plan will continue seamlessly after launch.
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
