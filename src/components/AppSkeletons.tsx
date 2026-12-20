'use client';

import React from 'react';
import QuestionPhotoBackground from '@/components/QuestionPhotoBackground';

export function BrowseSkeleton({ heroHeight = 'clamp(280px, 58svh, 480px)' }: { heroHeight?: number | string }) {
  const resolvedHeroHeight = typeof heroHeight === 'number' ? `${heroHeight}px` : heroHeight;
  return (
    <div style={{ height: '100dvh', overflowY: 'auto', overflowX: 'hidden', overscrollBehaviorY: 'contain', fontFamily: 'Plus Jakarta Sans, sans-serif', position: 'relative', paddingBottom: 140, background: '#FCFAF6' }}>
      <QuestionPhotoBackground currentStep={0} />
      <div style={{ paddingTop: 78, minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', zIndex: 10 }}>
        {/* Header parity */}
        <div style={{ width: '100%', maxWidth: 480, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 16, padding: '0 16px', boxSizing: 'border-box' }}>
          <h2 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 26, fontWeight: 800, color: '#111827', margin: 0, letterSpacing: '-0.03em' }}>
            Discover
          </h2>
          <p style={{ fontSize: 13, color: '#9CA3AF', margin: '3px 0 0', fontWeight: 500 }}>
            Discover new connections
          </p>
        </div>

        {/* Desktop split card skeleton (>= 900px) */}
        <div id="desktop-skel" style={{ display: 'none', width: '100%', maxWidth: 900, height: 620, borderRadius: 32, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 32px 80px rgba(28,25,23,0.12)' }}>
          <style>{`@media(min-width:900px){#desktop-skel{display:flex!important}#mobile-skel{display:none!important}}`}</style>
          <div className="skeleton" style={{ width: '52%', height: '100%', flexShrink: 0 }} />
          <div style={{ flex: 1, padding: '40px 36px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="skeleton" style={{ width: '65%', height: 34, borderRadius: 12 }} />
            <div className="skeleton" style={{ width: '48%', height: 16, borderRadius: 8 }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <div className="skeleton" style={{ width: 84, height: 28, borderRadius: 999 }} />
              <div className="skeleton" style={{ width: 96, height: 28, borderRadius: 999 }} />
            </div>
            <div className="skeleton" style={{ width: '100%', height: 96, borderRadius: 16, marginTop: 8 }} />
            <div className="skeleton" style={{ width: '100%', height: 96, borderRadius: 16 }} />
          </div>
        </div>

        {/* Mobile card skeleton (< 900px) */}
        <div id="mobile-skel" style={{ width: '100%', maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="skeleton" style={{ width: 'calc(100% - 24px)', margin: '0 auto', height: resolvedHeroHeight, borderRadius: 24 }} />
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, background: 'rgba(255,255,255,0.6)', padding: 14, borderRadius: 24 }}>
              <div className="skeleton" style={{ width: 78, height: 30, borderRadius: 20 }} />
              <div className="skeleton" style={{ width: 94, height: 30, borderRadius: 20 }} />
              <div className="skeleton" style={{ width: 72, height: 30, borderRadius: 20 }} />
            </div>
            <div style={{ background: '#FFFFFF', borderRadius: 24, padding: 24 }}>
              <div className="skeleton" style={{ width: '42%', height: 12, borderRadius: 6, marginBottom: 12 }} />
              <div className="skeleton" style={{ width: '88%', height: 22, borderRadius: 8 }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MatchesSkeleton({ mode = 'chats' }: { mode?: 'chats' | 'likes' }) {
  if (mode === 'likes') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="skeleton"
            style={{
              aspectRatio: '1 / 1.28',
              borderRadius: 20,
              border: '1px solid rgba(28, 25, 23, 0.06)',
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '12px 14px',
            borderRadius: 20,
            background: 'rgba(255, 255, 255, 0.94)',
            border: '1px solid rgba(28, 25, 23, 0.06)',
          }}
        >
          <div className="skeleton" style={{ width: 58, height: 58, borderRadius: '50%', flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="skeleton" style={{ width: '46%', height: 16, borderRadius: 8 }} />
              <div className="skeleton" style={{ width: 38, height: 12, borderRadius: 6 }} />
            </div>
            <div className="skeleton" style={{ width: '72%', height: 13, borderRadius: 7 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div style={{ minHeight: '100dvh', fontFamily: 'Plus Jakarta Sans, sans-serif', position: 'relative', background: '#FAF8F5', paddingBottom: 110, overscrollBehaviorY: 'none' }}>
      <QuestionPhotoBackground currentStep={2} />
      <div style={{ maxWidth: 520, margin: '0 auto', padding: 'calc(18px + env(safe-area-inset-top, 0px)) 18px 40px', position: 'relative', zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 48, marginBottom: 12 }}>
          <div className="skeleton" style={{ width: 38, height: 38, borderRadius: 12 }} />
          <div className="skeleton" style={{ width: 140, height: 22, borderRadius: 10 }} />
          <div style={{ width: 38 }} />
        </div>
        <div style={{ display: 'flex', borderBottom: '1.5px solid rgba(0,0,0,0.08)', marginBottom: 20, paddingBottom: 12, justifyContent: 'space-around' }}>
          <div className="skeleton" style={{ width: 48, height: 16, borderRadius: 6 }} />
          <div className="skeleton" style={{ width: 48, height: 16, borderRadius: 6 }} />
        </div>
        <div style={{ background: '#FFFFFF', borderRadius: 24, padding: '18px 20px', border: '1px solid rgba(0,0,0,0.06)', marginBottom: 16 }}>
          <div className="skeleton" style={{ width: '85%', height: 14, borderRadius: 7, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: '58%', height: 14, borderRadius: 7, marginBottom: 14 }} />
          <div className="skeleton" style={{ width: 64, height: 34, borderRadius: 999 }} />
        </div>
        <div className="skeleton" style={{ width: 130, height: 14, borderRadius: 6, marginBottom: 12 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton" style={{ aspectRatio: '4 / 5', borderRadius: 16 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProfileDetailSkeleton() {
  return (
    <div style={{ minHeight: '100dvh', background: '#FAF7F2', padding: '16px 16px 100px', overscrollBehaviorY: 'none' }}>
      <div style={{ maxWidth: 480, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44 }}>
          <div className="skeleton" style={{ width: 38, height: 38, borderRadius: '50%' }} />
          <div className="skeleton" style={{ width: 120, height: 18, borderRadius: 8 }} />
          <div style={{ width: 38 }} />
        </div>
        <div className="skeleton" style={{ width: '100%', aspectRatio: '4 / 5', borderRadius: 26 }} />
        <div style={{ background: '#FFFFFF', borderRadius: 24, padding: 22 }}>
          <div className="skeleton" style={{ width: '40%', height: 12, borderRadius: 6, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: '90%', height: 22, borderRadius: 8 }} />
        </div>
      </div>
    </div>
  );
}
