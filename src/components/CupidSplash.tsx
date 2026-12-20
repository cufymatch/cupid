'use client';

import React from 'react';
import ThemeColor from '@/components/ThemeColor';

interface CupidSplashProps {
  message?: string;
  exiting?: boolean;
}

export default function CupidSplash({ message, exiting = false }: CupidSplashProps) {
  return (
    <div
      className={exiting ? 'cupid-splash-exit' : undefined}
      style={{
        ...(exiting
          ? { position: 'fixed', inset: 0, zIndex: 1000000, pointerEvents: 'none' }
          : { position: 'relative', height: '100dvh', minHeight: '100%' }),
        width: '100%',
        background: '#FCFBF7',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        padding: 24,
      }}
    >
      <ThemeColor color="#FCFBF7" />

      {/* Subtle warm editorial radial glow */}
      <div
        className="cupid-splash-glow"
        style={{
          position: 'absolute',
          width: 360,
          height: 360,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,106,57,0.14) 0%, rgba(255,106,57,0) 70%)',
          pointerEvents: 'none',
        }}
      />

      <div
        className="cupid-splash-logo"
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 20,
            overflow: 'hidden',
            boxShadow: '0 10px 28px rgba(255,106,57,0.22)',
            background: '#FFFFFF',
            padding: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            src="/logo.png"
            alt="Cupid"
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          />
        </div>

        <span
          style={{
            fontFamily: 'Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, sans-serif',
            fontSize: 28,
            fontWeight: 900,
            letterSpacing: '-0.03em',
            color: '#1C1917',
            lineHeight: 1,
          }}
        >
          Cupid
        </span>

        {message ? (
          <p
            style={{
              margin: '2px 0 0',
              fontSize: 13.5,
              fontWeight: 600,
              color: '#8C786E',
            }}
          >
            {message}
          </p>
        ) : (
          <div className="cupid-spinner" style={{ marginTop: 4 }} />
        )}
      </div>
    </div>
  );
}
