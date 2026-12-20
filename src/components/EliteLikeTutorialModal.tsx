'use client';
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MOTION_DURATION, MOTION_EASE } from '@/lib/motion';
import { X, Check, Flame } from 'lucide-react';
import { ScreenScroll } from '@/components/AppShell';

interface EliteLikeTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
}

export default function EliteLikeTutorialModal({
  isOpen,
  onClose,
  userId,
}: EliteLikeTutorialModalProps) {
  const handleGotIt = () => {
    try {
      if (userId) {
        localStorage.setItem(`cupid_elite_like_intro_${userId}`, 'seen');
      }
      localStorage.setItem('cupid_elite_like_intro', 'seen');
    } catch {}
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000020,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            padding: 20,
            overflow: 'hidden',
            overscrollBehavior: 'contain',
          }}
          onClick={handleGotIt}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
            onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 360,
            maxHeight: '90dvh',
            background: '#FFFFFF',
            borderRadius: 32,
            boxShadow: '0 24px 70px rgba(0, 0, 0, 0.22)',
            border: '1px solid rgba(0, 0, 0, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            textAlign: 'center',
            fontFamily: 'Plus Jakarta Sans, sans-serif',
            overflow: 'hidden',
          }}
        >
          <ScreenScroll style={{ padding: '28px 24px 24px' }}>
          {/* Close button */}
          <button
            onClick={handleGotIt}
            aria-label="Close"
            style={{
              position: 'absolute',
              top: 18,
              right: 18,
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: '#F3F4F6',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#6B7280',
              transition: 'background 0.15s ease',
            }}
          >
            <X size={16} />
          </button>

          {/* Cupid Elite Logo (without the two dots) */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 72,
            height: 72,
            borderRadius: 24,
            background: '#FFF4EF',
            marginBottom: 16,
            boxShadow: '0 8px 24px rgba(255, 106, 57, 0.15)',
          }}>
            <img 
              src="/cupid-elite-logo.png" 
              alt="Elite Like" 
              style={{ width: 44, height: 44, objectFit: 'contain' }}
            />
          </div>

          {/* Heading & Badge */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 6 }}>
            <h3 style={{
              fontSize: 22,
              fontWeight: 800,
              color: '#111827',
              margin: 0,
              letterSpacing: '-0.02em',
            }}>
              Elite Like
            </h3>
            <span style={{
              fontSize: 10,
              fontWeight: 800,
              color: '#FF6A39',
              background: '#FFF0EA',
              padding: '3px 8px',
              borderRadius: 999,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}>
              1 Free / Day
            </span>
          </div>

          <p style={{
            fontSize: 13,
            color: '#6B7280',
            lineHeight: 1.5,
            margin: '0 0 20px',
            fontWeight: 500,
          }}>
            Express your exact level of interest with a personalized score from 1% to 100%.
          </p>

          {/* 3 Simple Value Rows */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            textAlign: 'left',
            marginBottom: 24,
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 16,
              background: '#F9FAFB',
              border: '1px solid #F3F4F6',
            }}>
              <div style={{
                width: 28,
                height: 28,
                borderRadius: 10,
                background: '#FFF0EA',
                color: '#FF6A39',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 12,
                flexShrink: 0,
              }}>
                1
              </div>
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: 0 }}>
                  Press & Hold the Button
                </h4>
                <p style={{ fontSize: 12, color: '#6B7280', margin: '2px 0 0', lineHeight: 1.4 }}>
                  The border around the button charges from 1% to 100%.
                </p>
              </div>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 16,
              background: '#F9FAFB',
              border: '1px solid #F3F4F6',
            }}>
              <div style={{
                width: 28,
                height: 28,
                borderRadius: 10,
                background: '#FFF0EA',
                color: '#FF6A39',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 12,
                flexShrink: 0,
              }}>
                2
              </div>
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: 0 }}>
                  Release to Send Score
                </h4>
                <p style={{ fontSize: 12, color: '#6B7280', margin: '2px 0 0', lineHeight: 1.4 }}>
                  Wherever you lift your finger, that exact score is delivered.
                </p>
              </div>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 16,
              background: '#F9FAFB',
              border: '1px solid #F3F4F6',
            }}>
              <div style={{
                width: 28,
                height: 28,
                borderRadius: 10,
                background: '#FFF0EA',
                color: '#FF6A39',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 12,
                flexShrink: 0,
              }}>
                3
              </div>
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: 0 }}>
                  Top of Their Deck
                </h4>
                <p style={{ fontSize: 12, color: '#6B7280', margin: '2px 0 0', lineHeight: 1.4 }}>
                  Higher scores rank at the very top of their matches and likes feed.
                </p>
              </div>
            </div>
          </div>

          {/* Daily Limit Footnote */}
          <p style={{
            fontSize: 11,
            color: '#9CA3AF',
            fontWeight: 600,
            margin: '0 0 16px',
          }}>
            Limited to 1 Elite Like every 24 hours. Resets at midnight.
          </p>

          {/* Action button */}
          <button
            onClick={handleGotIt}
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: 999,
              background: '#111827',
              color: '#FFFFFF',
              border: 'none',
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'transform 0.15s ease, background 0.15s ease',
              boxShadow: '0 6px 20px rgba(0, 0, 0, 0.18)',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = '#000000')}
            onMouseLeave={(e) => (e.currentTarget.style.background = '#111827')}
          >
            Got it, let's go
          </button>
          </ScreenScroll>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
