'use client';
import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';

interface VoicePromptPlayerProps {
  audioUrl: string;
  promptQuestion?: string;
  duration?: string;
  theme?: 'dark' | 'light' | 'cufy';
  className?: string;
}

export default function VoicePromptPlayer({
  audioUrl,
  promptQuestion = 'Voice prompt',
  duration,
  theme = 'cufy',
  className = '',
}: VoicePromptPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState('0:00');
  const [totalDuration, setTotalDuration] = useState(duration || '0:15');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        const pct = (audio.currentTime / audio.duration) * 100;
        setProgress(pct);
        const mins = Math.floor(audio.currentTime / 60);
        const secs = Math.floor(audio.currentTime % 60);
        setCurrentTime(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
      }
    };

    const handleLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)) {
        const mins = Math.floor(audio.duration / 60);
        const secs = Math.floor(audio.duration % 60);
        setTotalDuration(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime('0:00');
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [audioUrl]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => {
        setIsPlaying(true);
      }).catch(err => {
        console.error('Audio play error:', err);
      });
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const pct = Math.max(0, Math.min(1, clickX / width));
    audio.currentTime = pct * audio.duration;
    setProgress(pct * 100);
  };

  // Fixed bars height simulation for waveform
  const barHeights = [28, 45, 70, 85, 55, 35, 65, 95, 75, 40, 60, 80, 50, 90, 65, 35, 70, 55, 40, 80, 60, 45];

  return (
    <div
      className={`relative w-full rounded-2xl p-4 transition-all ${
        theme === 'dark'
          ? 'bg-[#1C1917] text-white border border-white/10 shadow-lg'
          : 'bg-white/95 text-[#1C1917] border border-black/10 shadow-sm'
      } ${className}`}
    >
      <audio ref={audioRef} src={audioUrl} preload="metadata" />

      {/* Header prompt question */}
      <div className="flex items-center gap-2 mb-2.5">
        <div className="w-5 h-5 rounded-full bg-[#FF6A39]/15 text-[#FF6A39] flex items-center justify-center flex-shrink-0">
          <Volume2 size={12} />
        </div>
        <span className="text-[11px] font-black uppercase tracking-wider text-[#FF6A39] truncate">
          {promptQuestion}
        </span>
      </div>

      {/* Controls & Waveform */}
      <div className="flex items-center gap-3">
        {/* Play/Pause Button */}
        <button
          type="button"
          onClick={togglePlay}
          className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 transition-transform active:scale-95 cursor-pointer shadow-md ${
            theme === 'dark'
              ? 'bg-[#FF6A39] hover:bg-[#FF5A26] text-white'
              : 'bg-[#1C1917] hover:bg-black text-white'
          }`}
          aria-label={isPlaying ? 'Pause voice prompt' : 'Play voice prompt'}
        >
          {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
        </button>

        {/* Waveform & Scrubber */}
        <div className="flex-1 flex flex-col justify-center gap-1.5 cursor-pointer select-none" onClick={handleSeek}>
          <div className="flex items-center gap-1 h-8 w-full">
            {barHeights.map((h, i) => {
              const barPct = (i / barHeights.length) * 100;
              const isPast = progress >= barPct;
              return (
                <div
                  key={i}
                  className="flex-1 rounded-full transition-all duration-150"
                  style={{
                    height: `${h}%`,
                    backgroundColor: isPast
                      ? '#FF6A39'
                      : theme === 'dark'
                      ? 'rgba(255,255,255,0.2)'
                      : 'rgba(28,25,23,0.18)',
                    transform: isPlaying && isPast ? 'scaleY(1.08)' : 'scaleY(1)',
                  }}
                />
              );
            })}
          </div>

          {/* Time display */}
          <div className="flex justify-between items-center text-[10px] font-bold text-[#1C1917]/50">
            <span>{isPlaying ? currentTime : '0:00'}</span>
            <span>{totalDuration}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
