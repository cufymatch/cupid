'use client';
import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Play, Pause, RotateCcw, Trash2, Upload, AlertCircle, Check } from 'lucide-react';

export const VOICE_PROMPT_OPTIONS = [
  "Say it in your own voice...",
  "Best way to ask me out is...",
  "A rant I'll never shut up about...",
  "My most controversial opinion...",
  "How to pronounce my name...",
  "The secret to winning my heart...",
  "Give me your best pick-up line..."
];

interface VoicePromptRecorderProps {
  value?: {
    blob: Blob | File | null;
    question: string;
    duration: string;
    url?: string;
  };
  onChange: (data: { blob: Blob | File | null; question: string; duration: string; url?: string } | null) => void;
}

export default function VoicePromptRecorder({ value, onChange }: VoicePromptRecorderProps) {
  const [selectedPrompt, setSelectedPrompt] = useState<string>(
    value?.question || VOICE_PROMPT_OPTIONS[0]
  );
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(value?.url || null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);
  const [playCurrentTime, setPlayCurrentTime] = useState('0:00');
  const [audioDurationStr, setAudioDurationStr] = useState<string>(value?.duration || '0:00');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync if value prop changes
  useEffect(() => {
    if (value?.url && value.url !== audioUrl) {
      setAudioUrl(value.url);
      setAudioDurationStr(value.duration || '0:15');
      if (value.question) setSelectedPrompt(value.question);
    }
  }, [value]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const formatSecs = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  const startRecording = async () => {
    setErrorMsg(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microphone recording is not supported in this browser. Please upload an audio file instead.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      let mimeType = 'audio/webm';
      if (typeof MediaRecorder !== 'undefined') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
          mimeType = 'audio/ogg';
        }
      }

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);

        const durationFormatted = formatSecs(recordDuration || 1);
        setAudioDurationStr(durationFormatted);

        onChange({
          blob: audioBlob,
          question: selectedPrompt,
          duration: durationFormatted,
          url
        });

        // Stop all audio tracks
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start(100);
      setIsRecording(true);
      setRecordDuration(0);

      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        setRecordDuration(elapsed);

        // Cap at 30 seconds
        if (elapsed >= 30) {
          stopRecording();
        }
      }, 250);
    } catch (err: any) {
      console.error('Mic access error:', err);
      setErrorMsg(err.message || 'Could not access microphone. Check browser permissions.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleRetake = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
    setIsPlaying(false);
    setAudioUrl(null);
    setPlayProgress(0);
    setRecordDuration(0);
    onChange(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/')) {
      setErrorMsg('Please select an audio file (e.g. mp3, m4a, wav).');
      return;
    }

    const url = URL.createObjectURL(file);
    setAudioUrl(url);

    // Approximate duration or load via audio element
    const tempAudio = new Audio(url);
    tempAudio.addEventListener('loadedmetadata', () => {
      const dur = isFinite(tempAudio.duration) ? formatSecs(tempAudio.duration) : '0:15';
      setAudioDurationStr(dur);
      onChange({
        blob: file,
        question: selectedPrompt,
        duration: dur,
        url
      });
    });

    e.target.value = '';
  };

  const togglePlayback = () => {
    const audio = audioPlayerRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(console.error);
    }
  };

  const handleAudioTimeUpdate = () => {
    const audio = audioPlayerRef.current;
    if (!audio) return;
    if (audio.duration && !isNaN(audio.duration)) {
      setPlayProgress((audio.currentTime / audio.duration) * 100);
      setPlayCurrentTime(formatSecs(audio.currentTime));
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    setPlayProgress(0);
    setPlayCurrentTime('0:00');
  };

  const waveformSim = [20, 35, 60, 85, 45, 30, 75, 90, 65, 40, 55, 80, 50, 95, 70, 30, 65, 45, 80, 60];

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Prompt Selector Dropdown */}
      <div>
        <label className="block text-xs font-bold text-[#1C1917] uppercase tracking-wider mb-2">
          Select Voice Prompt Topic
        </label>
        <select
          value={selectedPrompt}
          onChange={e => {
            const nextPrompt = e.target.value;
            setSelectedPrompt(nextPrompt);
            if (audioUrl && value) {
              onChange({
                ...value,
                question: nextPrompt
              });
            }
          }}
          disabled={isRecording}
          className="w-full h-[54px] px-4 rounded-2xl bg-white/95 border border-black/10 font-bold text-sm text-[#1C1917] focus:border-[#1C1917] outline-none shadow-xs transition-all cursor-pointer"
        >
          {VOICE_PROMPT_OPTIONS.map(opt => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      {/* Recording / Playback Card */}
      <div className="bg-white/90 border border-black/10 rounded-3xl p-5 shadow-xs flex flex-col items-center justify-center min-h-[190px] relative overflow-hidden transition-all">
        {errorMsg && (
          <div className="w-full mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold flex items-center gap-2">
            <AlertCircle size={15} className="flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* State 1: Idle (Not recorded yet) */}
        {!isRecording && !audioUrl && (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <button
              type="button"
              onClick={startRecording}
              className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#FF6A39] to-[#FF8C66] text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer group"
              aria-label="Start recording"
            >
              <Mic size={28} className="group-hover:animate-pulse" />
            </button>
            <div>
              <p className="text-sm font-black text-[#1C1917]">Tap to record voice</p>
              <p className="text-xs font-semibold text-[#1C1917]/50 mt-0.5">Up to 30 seconds · Speak clearly</p>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-bold text-[#1C1917]/60 hover:text-[#FF6A39] flex items-center gap-1.5 mt-1 transition-colors cursor-pointer"
            >
              <Upload size={12} /> Or upload audio file
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        )}

        {/* State 2: Live Recording */}
        {isRecording && (
          <div className="flex flex-col items-center gap-3 w-full py-1">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 text-red-600 border border-red-200 animate-pulse text-xs font-black">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              RECORDING {formatSecs(recordDuration)} / 0:30
            </div>

            {/* Live Waveform Animation */}
            <div className="flex items-center gap-1 h-12 w-full max-w-[260px] justify-center my-1">
              {waveformSim.map((h, i) => (
                <div
                  key={i}
                  className="w-1.5 bg-[#FF6A39] rounded-full transition-all duration-150 animate-pulse"
                  style={{
                    height: `${Math.max(15, (h * ((recordDuration % 3) + 1)) % 100)}%`,
                    animationDelay: `${i * 0.05}s`,
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={stopRecording}
              className="h-11 px-6 rounded-full bg-[#1C1917] hover:bg-black text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-md cursor-pointer transition-transform active:scale-95"
            >
              <Square size={14} fill="currentColor" /> Stop Recording
            </button>
          </div>
        )}

        {/* State 3: Recorded & Ready to Play */}
        {!isRecording && audioUrl && (
          <div className="w-full flex flex-col gap-3">
            <audio
              ref={audioPlayerRef}
              src={audioUrl}
              onTimeUpdate={handleAudioTimeUpdate}
              onEnded={handleAudioEnded}
              preload="metadata"
            />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                <Check size={13} /> Voice Note Recorded
              </div>
              <span className="text-xs font-bold text-[#1C1917]/50">
                {audioDurationStr}
              </span>
            </div>

            {/* Player Bar */}
            <div className="flex items-center gap-3 bg-neutral-50 p-3 rounded-2xl border border-black/5">
              <button
                type="button"
                onClick={togglePlayback}
                className="w-10 h-10 rounded-full bg-[#1C1917] hover:bg-black text-white flex items-center justify-center flex-shrink-0 cursor-pointer shadow-sm transition-transform active:scale-95"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
              </button>

              {/* Waveform track */}
              <div className="flex-1 flex flex-col gap-1">
                <div className="flex items-center gap-1 h-7">
                  {waveformSim.map((h, i) => {
                    const barPct = (i / waveformSim.length) * 100;
                    const isPast = playProgress >= barPct;
                    return (
                      <div
                        key={i}
                        className="flex-1 rounded-full transition-all duration-100"
                        style={{
                          height: `${h}%`,
                          backgroundColor: isPast ? '#FF6A39' : 'rgba(28,25,23,0.18)',
                        }}
                      />
                    );
                  })}
                </div>
                <div className="flex justify-between text-[10px] font-bold text-[#1C1917]/40">
                  <span>{isPlaying ? playCurrentTime : '0:00'}</span>
                  <span>{audioDurationStr}</span>
                </div>
              </div>
            </div>

            {/* Action buttons (Retake / Delete) */}
            <div className="flex justify-end gap-2 mt-1">
              <button
                type="button"
                onClick={handleRetake}
                className="px-3 py-1.5 rounded-xl bg-white border border-black/10 hover:border-black/25 text-[#1C1917] font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              >
                <RotateCcw size={12} /> Re-record
              </button>
              <button
                type="button"
                onClick={handleRetake}
                className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 size={12} /> Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
