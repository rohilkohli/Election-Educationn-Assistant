import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Star, Zap } from 'lucide-react';

// ─── Confetti ────────────────────────────────────────────────────────────────
interface Piece {
  id: number; x: number; color: string;
  size: number; duration: number; delay: number;
  shape: 'circle' | 'rect' | 'star';
}
const COLORS = ['#00a884','#dcf8c6','#075E54','#FFD700','#FF6B6B','#4ECDC4','#45B7D1','#FFA07A'];

export function Confetti({ active, onDone }: { active: boolean; onDone: () => void }) {
  const [pieces, setPieces] = useState<Piece[]>([]);

  useEffect(() => {
    if (!active) return;
    setPieces(Array.from({ length: 72 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: 5 + Math.random() * 11,
      duration: 1.6 + Math.random() * 1.8,
      delay: Math.random() * 0.8,
      shape: (['circle', 'rect', 'star'] as const)[Math.floor(Math.random() * 3)],
    })));
    const t = setTimeout(() => { setPieces([]); onDone(); }, 4000);
    return () => clearTimeout(t);
  }, [active, onDone]);

  if (!pieces.length) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[100] overflow-hidden">
      {pieces.map(p => (
        <div
          key={p.id}
          className="confetti-piece absolute top-0"
          style={{
            left: `${p.x}%`,
            width: p.size,
            height: p.shape === 'rect' ? p.size * 0.45 : p.size,
            borderRadius: p.shape === 'circle' ? '50%' : p.shape === 'rect' ? '2px' : '0',
            background: p.color,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            opacity: 0,
            clipPath: p.shape === 'star'
              ? 'polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)'
              : undefined,
          }}
        />
      ))}
    </div>
  );
}

// ─── XP Bar ──────────────────────────────────────────────────────────────────
export function XPBar({ xp, quizStreak }: { xp: number; quizStreak: number }) {
  const level = Math.floor(xp / 100) + 1;
  const progress = xp % 100;
  const [flash, setFlash] = useState(false);
  const prevXp = React.useRef(xp);

  useEffect(() => {
    if (xp > prevXp.current) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 700);
      prevXp.current = xp;
      return () => clearTimeout(t);
    }
    prevXp.current = xp;
  }, [xp]);

  return (
    <div className={`px-4 py-1.5 flex items-center gap-3 shrink-0 transition-all duration-300 ${flash ? 'bg-[#00a884]/20' : 'bg-[#064e46] dark:bg-[#0d1f27]'}`}>
      {/* Level badge */}
      <div className="flex items-center gap-1 shrink-0">
        <Star size={11} className="text-amber-300 fill-amber-300" />
        <span className="text-[11px] font-bold text-white/90 tabular-nums">Lvl {level}</span>
      </div>

      {/* Bar */}
      <div className="flex-1 relative h-1.5 bg-white/15 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-[#00a884] to-[#dcf8c6] rounded-full"
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </div>

      {/* XP label */}
      <span className="text-[10px] text-white/50 font-medium tabular-nums shrink-0">{xp} XP</span>

      {/* Streak badge */}
      <AnimatePresence>
        {quizStreak >= 2 && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="flex items-center gap-1 shrink-0 bg-amber-400/25 rounded-full px-2 py-0.5 border border-amber-400/30"
          >
            <Zap size={10} className="text-amber-300 fill-amber-300" />
            <span className="text-[10px] font-bold text-amber-300">{quizStreak}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Stage Toast ─────────────────────────────────────────────────────────────
const STAGE_META: Record<string, { emoji: string; label: string; color: string }> = {
  intro:        { emoji: '🧭', label: 'Orientation',       color: '#5A5A40' },
  registration: { emoji: '📋', label: 'Voter Registration', color: '#2563eb' },
  methods:      { emoji: '📬', label: 'Ways to Vote',       color: '#7c3aed' },
  candidacy:    { emoji: '🎙️', label: 'Candidacy',         color: '#db2777' },
  campaign:     { emoji: '📣', label: 'The Campaign',       color: '#d97706' },
  voting:       { emoji: '🗳️', label: 'Election Day',      color: '#059669' },
  counting:     { emoji: '🔢', label: 'The Count',          color: '#0891b2' },
  results:      { emoji: '🏆', label: 'The Results',        color: '#ca8a04' },
};

export function StageToast({ stage, visible }: { stage: string; visible: boolean }) {
  const meta = STAGE_META[stage];
  return (
    <AnimatePresence>
      {visible && meta && (
        <motion.div
          initial={{ opacity: 0, y: -60, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -40, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 350, damping: 25 }}
          className="fixed top-[72px] left-1/2 -translate-x-1/2 z-[90]"
        >
          <div
            className="flex items-center gap-3 px-5 py-3 rounded-2xl shadow-2xl border border-white/20 text-white backdrop-blur-sm"
            style={{ background: `linear-gradient(135deg, ${meta.color}ee, ${meta.color}bb)` }}
          >
            <span className="text-2xl leading-none">{meta.emoji}</span>
            <div className="leading-tight">
              <p className="text-[10px] font-bold uppercase tracking-widest opacity-80">Stage Unlocked</p>
              <p className="text-sm font-bold">{meta.label}</p>
            </div>
            <div className="ml-2 flex items-center gap-1 bg-white/20 rounded-full px-2 py-0.5">
              <Star size={10} className="text-amber-200 fill-amber-200" />
              <span className="text-[10px] font-bold text-amber-100">+XP</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
