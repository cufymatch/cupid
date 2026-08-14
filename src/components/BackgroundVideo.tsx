'use client';

import { useState, useEffect, useRef } from 'react';

const VIDEO_URLS = [
  'https://assets.mixkit.co/videos/preview/mixkit-romantic-couple-enjoying-the-sunset-41580-large.mp4',
  'https://assets.mixkit.co/videos/preview/mixkit-couple-in-love-walking-together-in-nature-41584-large.mp4',
  'https://assets.mixkit.co/videos/preview/mixkit-couple-holding-hands-walking-in-a-field-41595-large.mp4',
];

export default function BackgroundVideo() {
  const [videoUrl, setVideoUrl] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // Pick a random couple video from the list so the app feels dynamic!
    const randomUrl = VIDEO_URLS[Math.floor(Math.random() * VIDEO_URLS.length)];
    setVideoUrl(randomUrl);
  }, []);

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0">
      {/* 1. Base light orange-whitish mesh gradient (always visible, matching native theme) */}
      <div className="absolute inset-0 w-full h-full mesh-gradient-bg" />
      
      {/* 2. Soft couple video loop blending into the mesh gradient (set to 35% opacity when loaded) */}
      {videoUrl && !hasError && (
        <video
          ref={videoRef}
          src={videoUrl}
          autoPlay
          loop
          muted
          playsInline
          onCanPlay={() => setIsLoaded(true)}
          onError={() => setHasError(true)}
          className={`w-full h-full object-cover transition-opacity duration-1000 mix-blend-multiply ${
            isLoaded ? 'opacity-35 scale-100' : 'opacity-0 scale-105'
          }`}
        />
      )}

      {/* 3. Soft, warm cream glassmorphic overlay for maximum readability and premium feeling */}
      <div className="absolute inset-0 bg-[#FCFBF7]/35 backdrop-blur-[1px]" />
    </div>
  );
}
