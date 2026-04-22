import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play, Pause, Volume2, VolumeX, Volume1,
  SkipBack, ChevronDown, Mic, Radio,
} from 'lucide-react';

// ── Voice options exposed to UI ───────────────────────────────────────────────
export const VOICES = [
  { id: 'Kore',    label: 'Kore',    desc: 'Clear & Calm',   gender: '♀' },
  { id: 'Charon',  label: 'Charon',  desc: 'Deep & Warm',    gender: '♂' },
  { id: 'Fenrir',  label: 'Fenrir',  desc: 'Bold & Strong',  gender: '♂' },
  { id: 'Aoede',   label: 'Aoede',   desc: 'Bright & Lively',gender: '♀' },
  { id: 'Puck',    label: 'Puck',    desc: 'Playful & Crisp', gender: '♂' },
] as const;
export type VoiceName = (typeof VOICES)[number]['id'];

// ── Waveform bars component ───────────────────────────────────────────────────
function Waveform({ playing }: { playing: boolean }) {
  const bars = 28;
  return (
    <div className="flex items-center gap-[2px] h-8">
      {Array.from({ length: bars }, (_, i) => {
        const baseH = 20 + Math.sin(i * 0.7) * 14 + Math.cos(i * 1.3) * 8;
        return (
          <motion.div
            key={i}
            className="rounded-full bg-gradient-to-t from-[#00a884] to-[#dcf8c6] dark:from-[#00a884] dark:to-[#6ee7d0]"
            style={{ width: 3 }}
            animate={playing ? {
              height: [baseH * 0.4, baseH, baseH * 0.6, baseH * 0.9, baseH * 0.3],
              opacity: [0.6, 1, 0.7, 1, 0.5],
            } : { height: 4, opacity: 0.3 }}
            transition={playing ? {
              duration: 0.9 + (i % 5) * 0.12,
              repeat: Infinity,
              repeatType: 'reverse',
              ease: 'easeInOut',
              delay: i * 0.035,
            } : { duration: 0.3 }}
          />
        );
      })}
    </div>
  );
}

// ── Seek bar with buffered + progress ─────────────────────────────────────────
function SeekBar({
  audioRef, isPlaying,
}: { audioRef: React.RefObject<HTMLAudioElement | null>; isPlaying: boolean }) {
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const rafRef = useRef<number | null>(null);

  const tick = useCallback(() => {
    const el = audioRef.current;
    if (el && el.duration) {
      setProgress(el.currentTime);
      setDuration(el.duration);
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [audioRef]);

  useEffect(() => {
    if (isPlaying) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    }
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [isPlaying, tick]);

  // Also update on loadedmetadata
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onMeta = () => setDuration(el.duration);
    el.addEventListener('loadedmetadata', onMeta);
    return () => el.removeEventListener('loadedmetadata', onMeta);
  }, [audioRef]);

  const pct = duration > 0 ? (progress / duration) * 100 : 0;

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    el.currentTime = ratio * duration;
    setProgress(el.currentTime);
  };

  const fmt = (s: number) => {
    if (!isFinite(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  return (
    <div className="w-full space-y-1">
      {/* Bar */}
      <div
        className="relative h-1.5 bg-white/20 rounded-full cursor-pointer group"
        onClick={seek}
        role="slider"
        aria-label="Seek audio"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-gradient-to-r from-[#00a884] to-[#dcf8c6] rounded-full relative transition-none"
          style={{ width: `${pct}%` }}
        >
          {/* Thumb */}
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>
      {/* Times */}
      <div className="flex justify-between text-[10px] text-white/50 tabular-nums select-none">
        <span>{fmt(progress)}</span>
        <span>{fmt(duration)}</span>
      </div>
    </div>
  );
}

// ── Volume control ─────────────────────────────────────────────────────────────
function VolumeControl({ volume, onChange }: { volume: number; onChange: (v: number) => void }) {
  const Icon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => onChange(volume > 0 ? 0 : 0.8)}
        aria-label={volume === 0 ? 'Unmute' : 'Mute'}
        className="text-white/60 hover:text-white transition-colors"
      >
        <Icon size={15} />
      </button>
      <input
        type="range"
        min={0} max={1} step={0.02}
        value={volume}
        onChange={e => onChange(parseFloat(e.target.value))}
        aria-label="Volume"
        className="w-16 h-1 accent-[#00a884] cursor-pointer"
      />
    </div>
  );
}

// ── Main TTSPlayer component ───────────────────────────────────────────────────
interface TTSPlayerProps {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  audioUrl: string | null;
  isPlaying: boolean;
  isGenerating: boolean;
  volume: number;
  speed: number;
  voice: VoiceName;
  isAudioMode: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onVolumeChange: (v: number) => void;
  onSpeedCycle: () => void;
  onVoiceChange: (v: VoiceName) => void;
  onToggleMode: () => void;
}

export function TTSPlayer({
  audioRef, audioUrl, isPlaying, isGenerating,
  volume, speed, voice, isAudioMode,
  onTogglePlay, onRestart, onVolumeChange, onSpeedCycle, onVoiceChange, onToggleMode,
}: TTSPlayerProps) {
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const selectedVoice = VOICES.find(v => v.id === voice) ?? VOICES[0];

  return (
    <AnimatePresence>
      {isAudioMode && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="mx-3 mb-3 rounded-2xl overflow-hidden shadow-2xl"
          style={{
            background: 'linear-gradient(135deg, #064e46 0%, #075E54 50%, #0a7a6a 100%)',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          {/* Top row — waveform + voice info */}
          <div className="px-4 pt-3 pb-2 flex items-center gap-4">
            {/* Waveform */}
            <div className="flex-1 min-w-0">
              <Waveform playing={isPlaying} />
            </div>

            {/* Voice picker */}
            <div className="relative shrink-0">
              <button
                onClick={() => setVoiceMenuOpen(o => !o)}
                aria-label="Select voice"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors text-white text-xs font-semibold"
              >
                <Radio size={12} className="text-[#dcf8c6]" />
                <span>{selectedVoice.label}</span>
                <span className="text-white/50">{selectedVoice.gender}</span>
                <ChevronDown size={11} className={`transition-transform ${voiceMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {voiceMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.96 }}
                    className="absolute right-0 top-full mt-1 w-48 rounded-xl overflow-hidden shadow-2xl z-50"
                    style={{ background: '#064e46', border: '1px solid rgba(255,255,255,0.12)' }}
                  >
                    {VOICES.map(v => (
                      <button
                        key={v.id}
                        onClick={() => { onVoiceChange(v.id); setVoiceMenuOpen(false); }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-white/10 transition-colors ${voice === v.id ? 'bg-white/15' : ''}`}
                      >
                        <span className="text-lg">{v.gender === '♀' ? '👩' : '👨'}</span>
                        <div>
                          <p className="text-white text-xs font-semibold">{v.label}</p>
                          <p className="text-white/50 text-[10px]">{v.desc}</p>
                        </div>
                        {voice === v.id && <span className="ml-auto text-[#00a884] text-xs">✓</span>}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Seek bar */}
          <div className="px-4 pb-2">
            <SeekBar audioRef={audioRef} isPlaying={isPlaying} />
          </div>

          {/* Controls row */}
          <div className="px-4 pb-3 flex items-center gap-3">
            {/* Restart */}
            <button
              onClick={onRestart}
              aria-label="Restart"
              disabled={!audioUrl}
              className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-all disabled:opacity-30"
            >
              <SkipBack size={16} />
            </button>

            {/* Play/Pause */}
            <motion.button
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              disabled={!audioUrl && !isGenerating}
              whileTap={{ scale: 0.9 }}
              className="relative w-10 h-10 rounded-full flex items-center justify-center shadow-lg disabled:opacity-40"
              style={{
                background: 'linear-gradient(145deg, #00c99a, #00897b)',
                boxShadow: isPlaying ? '0 0 0 4px rgba(0,200,154,0.25)' : '0 2px 8px rgba(0,0,0,0.3)',
              }}
            >
              {isGenerating ? (
                <motion.div
                  className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white"
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                />
              ) : isPlaying ? (
                <Pause size={16} fill="white" className="text-white" />
              ) : (
                <Play size={16} fill="white" className="text-white ml-0.5" />
              )}
            </motion.button>

            {/* Volume */}
            <VolumeControl volume={volume} onChange={onVolumeChange} />

            {/* Spacer */}
            <div className="flex-1" />

            {/* Speed badge */}
            <button
              onClick={onSpeedCycle}
              aria-label={`Playback speed ${speed}x`}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-white text-[11px] font-bold font-mono tracking-wide"
            >
              {speed}×
            </button>

            {/* Toggle mode off */}
            <button
              onClick={onToggleMode}
              aria-label="Disable voice mode"
              title="Disable Voice Mode"
              className="p-1.5 rounded-full text-white/40 hover:text-white/80 hover:bg-white/10 transition-all"
            >
              <Mic size={14} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
