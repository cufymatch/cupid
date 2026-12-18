'use client';

import React, { useEffect, useRef, useState } from 'react';

const decodedImageCache = new Set<string>();

/** Preloads and decodes an image off-thread so subsequent renders appear cleanly with zero tearing. */
export function preloadDecodedImage(src?: string | null): Promise<void> {
  if (typeof window === 'undefined' || !src) return Promise.resolve();
  if (decodedImageCache.has(src)) return Promise.resolve();

  return new Promise((resolve) => {
    const img = new window.Image();
    img.decoding = 'async';
    const done = () => {
      decodedImageCache.add(src);
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(done).catch(done);
      } else {
        done();
      }
    };
    img.onerror = () => resolve();
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode().then(done).catch(done);
      } else {
        done();
      }
    }
  });
}

export function isImageDecoded(src?: string | null): boolean {
  return Boolean(src && decodedImageCache.has(src));
}

interface SmoothImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  placeholderColor?: string;
  /** When true, holds image at opacity 0 until img.decode() finishes (ideal for fullscreen backgrounds). Default false so grids/cards render immediately without grey blank delays. */
  waitForDecode?: boolean;
}

export default function SmoothImage({
  src,
  alt = '',
  style,
  className,
  onLoad,
  onError,
  placeholderColor,
  waitForDecode = true,
  ...rest
}: SmoothImageProps) {
  const [ready, setReady] = useState<boolean>(() => decodedImageCache.has(src));
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!src) return;
    if (decodedImageCache.has(src)) {
      setReady(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      if (!waitForDecode) {
        decodedImageCache.add(src);
        setReady(true);
        return;
      }
      const finish = () => {
        decodedImageCache.add(src);
        setReady(true);
      };
      if (typeof el.decode === 'function') {
        el.decode().then(finish).catch(finish);
      } else {
        finish();
      }
      return;
    }
    setReady(false);
  }, [src, waitForDecode]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    // Detect broken/1px invalid payloads and invoke fallback if provided
    if (el.naturalWidth > 0 && el.naturalWidth < 8 && el.naturalHeight < 8) {
      onError?.(e);
      setReady(true);
      return;
    }
    if (!waitForDecode) {
      if (src) decodedImageCache.add(src);
      setReady(true);
      onLoad?.(e);
      return;
    }
    const markReady = () => {
      if (src) decodedImageCache.add(src);
      setReady(true);
    };
    if (typeof el.decode === 'function') {
      el.decode().then(markReady).catch(markReady);
    } else {
      markReady();
    }
    onLoad?.(e);
  };

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      decoding="async"
      onLoad={handleLoad}
      onError={(e) => {
        setReady(true);
        onError?.(e);
      }}
      className={className}
      style={{
        backgroundColor: ready ? undefined : (placeholderColor ?? '#F1ECE6'),
        ...style,
        opacity: ready ? (style?.opacity ?? 1) : 0,
        transition: style?.transition || 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
      }}
      {...rest}
    />
  );
}
