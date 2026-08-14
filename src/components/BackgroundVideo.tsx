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
      {/* Background Gradient fallback if video hasn't loaded or failed */}
      <div 
        className={`absolute inset-0 w-full h-full mesh-gradient-bg transition-opacity duration-1000 ${
          isLoaded && !hasError ? 'opacity-0' : 'opacity-100'
        }`}
      />
      
      {/* Loop video of a couple */}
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
          className={`w-full h-full object-cover transition-opacity duration-1000 ${
            isLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
          }`}
        />
      )}

      {/* Warm, premium dark-orange gradient overlay layer to match current orange/cream styling and ensure readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#581C3F]/20 via-[#1C1917]/70 to-[#1C1917]/90 backdrop-blur-[1px]" />
    </div>
  );
}
