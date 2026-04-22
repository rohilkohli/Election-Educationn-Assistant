import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, X, Send, Loader2, AlertCircle } from 'lucide-react';

// ── Live mic level bars using Web Audio AnalyserNode ─────────────────────────
function MicVisualizer({ stream }: { stream: MediaStream | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef    = useRef<number | null>(null);
  const ctxRef    = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  useEffect(() => {
    if (!stream) return;

    const audioCtx  = new AudioContext();
    const analyser  = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    const src = audioCtx.createMediaStreamSource(stream);
    src.connect(analyser);
    ctxRef.current    = audioCtx;
    analyserRef.current = analyser;

    const buf = new Uint8Array(analyser.frequencyBinCount);
    const canvas = canvasRef.current!;

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(buf);
      const ctx2d = canvas.getContext('2d')!;
      ctx2d.clearRect(0, 0, canvas.width, canvas.height);

      const barCount = 20;
      const step = Math.floor(buf.length / barCount);
      const barW = canvas.width / barCount - 2;

      for (let i = 0; i < barCount; i++) {
        const val = buf[i * step] / 255;
        const h   = Math.max(4, val * canvas.height);
        const y   = (canvas.height - h) / 2;

        // Gradient: teal → green
        const grad = ctx2d.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0,   'rgba(0,200,154,0.9)');
        grad.addColorStop(0.5, 'rgba(0,168,132,0.8)');
        grad.addColorStop(1,   'rgba(220,248,198,0.6)');

        ctx2d.fillStyle  = grad;
        ctx2d.beginPath();
        ctx2d.roundRect(i * (barW + 2), y, barW, h, barW / 2);
        ctx2d.fill();
      }
    };
    draw();

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      audioCtx.close();
    };
  }, [stream]);

  return (
    <canvas
      ref={canvasRef}
      width={220}
      height={60}
      className="mx-auto"
    />
  );
}

// ── Recording timer ───────────────────────────────────────────────────────────
function RecordTimer({ running }: { running: boolean }) {
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(0);

  useEffect(() => {
    if (!running) { setElapsed(0); return; }
    startRef.current = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - startRef.current), 100);
    return () => clearInterval(id);
  }, [running]);

  const s   = Math.floor(elapsed / 1000);
  const ms  = Math.floor((elapsed % 1000) / 100);
  const min = Math.floor(s / 60);
  const sec = (s % 60).toString().padStart(2, '0');

  return (
    <span className="tabular-nums font-mono text-2xl font-bold text-white tracking-widest">
      {min}:{sec}<span className="text-[#00a884] text-lg">.{ms}</span>
    </span>
  );
}

// ── States ─────────────────────────────────────────────────────────────────────
type STTState = 'idle' | 'recording' | 'transcribing' | 'preview' | 'error';

export interface STTModalProps {
  onTranscribed: (text: string) => void;
  transcribeAudio: (blob: Blob) => Promise<string>;
  children: (open: () => void, isRecording: boolean) => React.ReactNode;
}

export function STTModal({ onTranscribed, transcribeAudio, children }: STTModalProps) {
  const [state, setState]       = useState<STTState>('idle');
  const [transcript, setTranscript] = useState('');
  const [errMsg, setErrMsg]     = useState('');
  const [stream, setStream]     = useState<MediaStream | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef        = useRef<Blob[]>([]);
  const streamRef        = useRef<MediaStream | null>(null);

  const isOpen = state !== 'idle';

  // ── Open / start recording ─────────────────────────────────────────────────
  const open = useCallback(async () => {
    setTranscript('');
    setErrMsg('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = s;
      setStream(s);
      chunksRef.current = [];

      const recorder = new MediaRecorder(s, { mimeType: getSupportedMimeType() });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => { s.getTracks().forEach(t => t.stop()); setStream(null); };
      recorder.start(100); // collect every 100ms
      setState('recording');
    } catch {
      setErrMsg('Microphone access denied. Please allow mic permissions and try again.');
      setState('error');
    }
  }, []);

  // ── Stop & transcribe ──────────────────────────────────────────────────────
  const stopAndTranscribe = useCallback(async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;

    setState('transcribing');
    recorder.stop();

    // Wait for onstop to flush
    await new Promise(r => setTimeout(r, 200));

    const mimeType = getSupportedMimeType();
    const blob = new Blob(chunksRef.current, { type: mimeType });
    chunksRef.current = [];

    try {
      const text = await transcribeAudio(blob);
      if (text) {
        setTranscript(text);
        setState('preview');
      } else {
        setErrMsg('Could not understand the audio. Please try again.');
        setState('error');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      setErrMsg(`Transcription failed: ${msg.slice(0, 100)}`);
      setState('error');
    }
  }, []);

  // ── Cancel ─────────────────────────────────────────────────────────────────
  const cancel = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach(t => t.stop());
    setStream(null);
    setState('idle');
    setTranscript('');
    setErrMsg('');
  }, []);

  // ── Send transcript ─────────────────────────────────────────────────────────
  const send = useCallback(() => {
    if (transcript) {
      onTranscribed(transcript);
      setState('idle');
      setTranscript('');
    }
  }, [transcript, onTranscribed]);

  // ── Edit transcript ─────────────────────────────────────────────────────────
  const edit = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTranscript(e.target.value);
  }, []);

  // ── Retry ──────────────────────────────────────────────────────────────────
  const retry = useCallback(() => {
    setState('idle');
    setTimeout(open, 100);
  }, [open]);

  // ── Escape key ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) cancel();
      if (e.key === 'Enter' && e.ctrlKey && state === 'preview') send();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, state, cancel, send]);

  return (
    <>
      {children(open, state === 'recording')}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center modal-overlay bg-black/60 p-4"
            onClick={e => { if (e.target === e.currentTarget) cancel(); }}
          >
            <motion.div
              initial={{ y: 80, scale: 0.94, opacity: 0 }}
              animate={{ y: 0,  scale: 1,    opacity: 1 }}
              exit={{ y: 60,  scale: 0.96,  opacity: 0 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
              className="w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl"
              style={{
                background: 'linear-gradient(160deg, #064e46 0%, #075E54 60%, #083d36 100%)',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              {/* ── RECORDING state ─────────────────────────────────────── */}
              {state === 'recording' && (
                <div className="p-6 flex flex-col items-center gap-5">
                  {/* Pill header */}
                  <div className="flex items-center gap-2 bg-red-500/20 border border-red-400/30 rounded-full px-4 py-1.5">
                    <motion.span
                      className="w-2 h-2 rounded-full bg-red-400"
                      animate={{ opacity: [1, 0.2, 1] }}
                      transition={{ duration: 1.2, repeat: Infinity }}
                    />
                    <span className="text-red-300 text-xs font-bold uppercase tracking-widest">Recording</span>
                  </div>

                  {/* Timer */}
                  <RecordTimer running={state === 'recording'} />

                  {/* Live mic visualizer */}
                  <div className="w-full px-2">
                    <MicVisualizer stream={stream} />
                  </div>

                  <p className="text-white/50 text-xs text-center">Tap stop when you're done speaking</p>

                  {/* Controls */}
                  <div className="flex items-center gap-4 w-full">
                    <button
                      onClick={cancel}
                      aria-label="Cancel recording"
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-white/10 hover:bg-white/15 transition-colors text-white/70 text-sm font-medium"
                    >
                      <X size={16} /> Cancel
                    </button>
                    <motion.button
                      onClick={stopAndTranscribe}
                      whileTap={{ scale: 0.92 }}
                      aria-label="Stop and transcribe"
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-white text-sm font-bold"
                      style={{ background: 'linear-gradient(145deg,#ef4444,#dc2626)', boxShadow: '0 0 0 4px rgba(239,68,68,0.2)' }}
                    >
                      <MicOff size={16} /> Stop
                    </motion.button>
                  </div>
                </div>
              )}

              {/* ── TRANSCRIBING state ──────────────────────────────────── */}
              {state === 'transcribing' && (
                <div className="p-8 flex flex-col items-center gap-4">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                    className="w-12 h-12 rounded-full border-4 border-white/10 border-t-[#00a884]"
                  />
                  <p className="text-white font-semibold text-base">Transcribing…</p>
                  <p className="text-white/40 text-xs text-center">Gemini AI is processing your audio</p>
                </div>
              )}

              {/* ── PREVIEW state ───────────────────────────────────────── */}
              {state === 'preview' && (
                <div className="p-6 flex flex-col gap-4">
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-[#00a884]/20 flex items-center justify-center">
                        <Mic size={14} className="text-[#00a884]" />
                      </div>
                      <span className="text-white text-sm font-semibold">Transcription</span>
                    </div>
                    <button onClick={cancel} aria-label="Close" className="text-white/40 hover:text-white/80 transition-colors">
                      <X size={18} />
                    </button>
                  </div>

                  {/* Editable transcript */}
                  <div className="relative">
                    <textarea
                      value={transcript}
                      onChange={edit}
                      rows={4}
                      autoFocus
                      aria-label="Transcribed text — edit before sending"
                      className="w-full bg-white/10 border border-white/15 rounded-2xl px-4 py-3 text-white text-[15px] leading-relaxed resize-none focus:outline-none focus:border-[#00a884]/60 placeholder-white/30 transition-colors"
                      placeholder="Transcribed text appears here…"
                    />
                    <span className="absolute bottom-3 right-3 text-[10px] text-white/30 select-none">
                      {transcript.length} chars
                    </span>
                  </div>

                  <p className="text-white/35 text-[11px] text-center -mt-1">You can edit before sending · Ctrl+Enter to send</p>

                  {/* Actions */}
                  <div className="flex gap-3">
                    <button
                      onClick={retry}
                      aria-label="Re-record"
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 transition-colors text-white/70 text-sm font-medium"
                    >
                      <Mic size={14} /> Re-record
                    </button>
                    <motion.button
                      onClick={send}
                      whileTap={{ scale: 0.93 }}
                      disabled={!transcript.trim()}
                      aria-label="Send transcript"
                      className="flex-[2] flex items-center justify-center gap-2 py-2.5 rounded-2xl text-white text-sm font-bold disabled:opacity-40"
                      style={{ background: 'linear-gradient(145deg,#00c99a,#008f6f)', boxShadow: '0 2px 12px rgba(0,168,132,0.3)' }}
                    >
                      <Send size={14} /> Send
                    </motion.button>
                  </div>
                </div>
              )}

              {/* ── ERROR state ─────────────────────────────────────────── */}
              {state === 'error' && (
                <div className="p-6 flex flex-col items-center gap-4 text-center">
                  <div className="w-14 h-14 rounded-full bg-red-500/15 flex items-center justify-center">
                    <AlertCircle size={28} className="text-red-400" />
                  </div>
                  <div>
                    <p className="text-white font-semibold mb-1">Something went wrong</p>
                    <p className="text-white/50 text-xs leading-relaxed">{errMsg}</p>
                  </div>
                  <div className="flex gap-3 w-full">
                    <button
                      onClick={cancel}
                      className="flex-1 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 transition-colors text-white/70 text-sm font-medium"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={retry}
                      className="flex-1 py-2.5 rounded-2xl text-white text-sm font-bold"
                      style={{ background: 'linear-gradient(145deg,#00c99a,#008f6f)' }}
                    >
                      Try Again
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function getSupportedMimeType(): string {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
  return types.find(t => MediaRecorder.isTypeSupported(t)) ?? '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror   = reject;
    reader.readAsDataURL(blob);
  });
}
