'use client';

import { useEffect } from 'react';

interface ThemeColorProps {
  color: string;
}

export default function ThemeColor({ color }: ThemeColorProps) {
  useEffect(() => {
    if (!color) return;

    // Dynamically update all meta[name="theme-color"] tags
    const metaTags = document.querySelectorAll('meta[name="theme-color"]');
    if (metaTags.length === 0) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.content = color;
      document.head.appendChild(meta);
    } else {
      metaTags.forEach(meta => meta.setAttribute('content', color));
    }
  }, [color]);

  return null;
}
