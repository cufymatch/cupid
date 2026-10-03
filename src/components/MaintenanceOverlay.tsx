'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Sparkles, ShieldCheck, Clock, Layers } from 'lucide-react';

export default function MaintenanceOverlay() {
  const pathname = usePathname();
  const isMaintenanceMode = process.env.NEXT_PUBLIC_MAINTENANCE_MODE !== 'false';

  // Do not block admin pages or when maintenance mode is explicitly turned off
  if (!isMaintenanceMode || pathname?.startsWith('/admin')) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-[#0d0614]/95 backdrop-blur-xl text-white px-4 py-8 overflow-y-auto font-sans selection:bg-rose-500 selection:text-white">
      {/* Background Animated Gradients */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] sm:w-[550px] h-[350px] sm:h-[550px] bg-gradient-to-tr from-rose-600/30 via-orange-500/20 to-purple-600/30 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-72 h-72 bg-rose-500/10 rounded-full blur-[90px] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="relative max-w-lg w-full bg-white/[0.04] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-rose-950/40 text-center backdrop-blur-2xl overflow-hidden"
      >
        {/* Top Glow Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 via-rose-500 to-purple-600" />

        {/* Icon & Badge */}
        <div className="flex justify-center mb-5">
          <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-tr from-rose-500/20 to-orange-500/20 border border-rose-500/30 text-rose-400 shadow-inner">
            <Sparkles className="w-10 h-10 animate-pulse text-rose-400" />
            <motion.div 
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 15, ease: "linear" }}
              className="absolute inset-0 rounded-2xl border border-dashed border-rose-400/40 pointer-events-none"
            />
          </div>
        </div>

        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-semibold tracking-wide uppercase mb-4">
          <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
          System Upgrade In Progress
        </div>

        {/* Main Title */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug mb-3">
          Enhancing Your <span className="bg-gradient-to-r from-orange-400 via-rose-400 to-pink-400 bg-clip-text text-transparent">Cupid</span> Experience
        </h1>

        {/* Message Description */}
        <p className="text-gray-300 text-sm sm:text-base leading-relaxed mb-6">
          We are currently upgrading our UI design, matchmaking algorithms, and high-speed infrastructure to deliver a significantly richer & faster dating experience.
        </p>

        {/* Timeline Banner */}
        <div className="bg-gradient-to-r from-rose-950/40 via-purple-950/40 to-rose-950/40 border border-white/10 rounded-2xl p-4 mb-6 text-left flex items-start gap-3.5 shadow-inner">
          <Clock className="w-6 h-6 text-orange-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Target Return Date</div>
            <div className="text-lg font-bold text-white flex items-center gap-2 mt-0.5">
              20th October, 2026
              <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Scheduled</span>
            </div>
          </div>
        </div>

        {/* Subscription Pause Notice Card */}
        <div className="bg-white/[0.03] border border-rose-500/20 rounded-2xl p-4 text-left relative overflow-hidden mb-6">
          <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center gap-2.5 text-rose-300 font-semibold text-sm mb-1.5">
            <ShieldCheck className="w-5 h-5 text-rose-400 shrink-0" />
            <span>Active Subscriptions On Hold</span>
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            All active plan validities are <strong className="text-white font-semibold">temporarily paused</strong> during this maintenance window. If your account had remaining days (e.g. 3 or 4 days left), they will <strong className="text-rose-300 font-semibold">resume automatically from 20th October</strong> onwards without any loss.
          </p>
        </div>

        {/* Footer Note */}
        <div className="flex items-center justify-between text-xs text-gray-400 pt-2 border-t border-white/10">
          <span className="flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-gray-400" /> Cupid V2 Engine Upgrade
          </span>
          <span className="text-gray-400 font-mono">Status: Upgrading</span>
        </div>
      </motion.div>
    </div>
  );
}
