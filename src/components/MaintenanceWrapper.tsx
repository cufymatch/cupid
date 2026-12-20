'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Calendar, PauseCircle, CheckCircle2 } from 'lucide-react';
import { ScreenScroll } from '@/components/AppShell';

export default function MaintenanceWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Allow admin routes through so admin can login and manage dashboard
  if (pathname?.startsWith('/admin')) {
    return <>{children}</>;
  }

  // Halt removed - Cupid app is LIVE by default (only active if explicitly set to 'true')
  const isMaintenanceMode = process.env.NEXT_PUBLIC_MAINTENANCE_MODE === 'true';

  if (!isMaintenanceMode) {
    return <>{children}</>;
  }

  // Stagger variants for sequential log entry
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20, scale: 0.97 },
    visible: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: {
        type: 'spring' as const,
        damping: 22,
        stiffness: 280,
      }
    },
  };

  return (
    <div className="fixed inset-0 z-[9999999] flex flex-col justify-end bg-[#E97A42] font-sans selection:bg-[#E36833] selection:text-white overflow-hidden">
      {/* Fullscreen Hero Image Background (Shows title & girl at top) */}
      <div className="absolute inset-0 z-0">
        <img 
          src="/hold.jpeg" 
          alt="Cupid Upgrade" 
          className="w-full h-full object-cover object-top"
        />
      </div>

      {/* Bottom Sheet Modal Anchored strictly below half screen */}
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 220 }}
        className="relative z-20 w-full max-w-lg mx-auto bg-white rounded-t-[32px] sm:rounded-t-[36px] pt-2.5 shadow-[0_-16px_50px_rgba(0,0,0,0.3)] flex flex-col max-h-[52dvh] sm:max-h-[55dvh] overflow-hidden mb-0"
      >
        {/* Top Handle Bar */}
        <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto my-0.5 shrink-0" />

        <ScreenScroll className="px-5 sm:px-7 pb-6 flex flex-col gap-2.5">

        {/* Notice Description */}
        <motion.p 
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.15 }}
          className="text-gray-700 text-xs sm:text-sm leading-relaxed font-normal mt-0.5"
        >
          We are updating our app design and system logic to make your experience faster and better. A new version will launch on <strong className="text-[#E36833] font-bold">20th October</strong>.
        </motion.p>

        {/* 3 Highlight Cards - Sequential Staggered Entrance */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-2.5 mt-0.5"
        >
          {/* Card 1: New Launch Date */}
          <motion.div 
            variants={itemVariants}
            className="bg-[#FFF5F0] border border-[#FFE4D6] rounded-xl p-3 flex items-center gap-3 shadow-sm"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FFEAE0] flex items-center justify-center shrink-0">
              <Calendar className="w-4.5 h-4.5 text-[#E36833]" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#E36833] tracking-wide">New Launch Date</div>
              <div className="text-xs sm:text-sm font-extrabold text-gray-900 mt-0.5">20th October 2026</div>
            </div>
          </motion.div>

          {/* Card 2: Active Accounts on Hold */}
          <motion.div 
            variants={itemVariants}
            className="bg-[#FFF0F0] border border-[#FFE0E0] rounded-xl p-3 flex items-start gap-3 shadow-sm"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FFE0E0] flex items-center justify-center shrink-0 mt-0.5">
              <PauseCircle className="w-4.5 h-4.5 text-[#E54848]" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#E54848] tracking-wide">Active Accounts on Hold</div>
              <p className="text-[11px] sm:text-xs text-gray-600 font-medium leading-snug mt-0.5">
                All active subscriptions are temporarily on hold. Your remaining active days will resume automatically from 20th October.
              </p>
            </div>
          </motion.div>

          {/* Card 3: No Additional Fees */}
          <motion.div 
            variants={itemVariants}
            className="bg-[#EBF7EE] border border-[#DCFCE7] rounded-xl p-3 flex items-start gap-3 shadow-sm"
          >
            <div className="w-9 h-9 rounded-lg bg-[#DCFCE7] flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-4.5 h-4.5 text-[#16A34A]" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#15803D] tracking-wide">No Additional Fees</div>
              <p className="text-[11px] sm:text-xs text-gray-600 font-medium leading-snug mt-0.5">
                You do <strong className="font-bold text-gray-900">NOT</strong> need to pay any extra fees. Your plan will continue seamlessly after launch.
              </p>
            </div>
          </motion.div>
        </motion.div>
        </ScreenScroll>
      </motion.div>
    </div>
  );
}
