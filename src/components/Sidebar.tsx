import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X, CheckCircle2, BookOpen, Search, RotateCcw,
  Volume2, VolumeX, Map, Zap, Star, ChevronRight,
  Vote, Trophy,
} from 'lucide-react';
import { ELECTION_STAGES, type ElectionType, type AppTheme } from '../types';
import { InteractiveMap } from './InteractiveMap';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentStageId: string;
  electionType: ElectionType | null;
  learnedTerms: string[];
  xp: number;
  quizStreak: number;
  appTheme: AppTheme;
  isAudioMode: boolean;
  onSelectTerm: (term: string) => void;
  onOpenGlossary: () => void;
  onReset: () => void;
  onToggleAudio: () => void;
  onToggleTheme: () => void;
}

const ELECTION_TYPE_META: Record<string, { label: string; emoji: string; color: string }> = {
  presidential: { label: 'Presidential',  emoji: '🏛️', color: '#2563eb' },
  local:        { label: 'Local',          emoji: '🏙️', color: '#7c3aed' },
  primary:      { label: 'Primary',        emoji: '🗳️', color: '#db2777' },
  general:      { label: 'General',        emoji: '📊', color: '#059669' },
};

export function Sidebar({
  isOpen, onClose,
  currentStageId, electionType, learnedTerms,
  xp, quizStreak, appTheme, isAudioMode,
  onSelectTerm, onOpenGlossary, onReset, onToggleAudio, onToggleTheme,
}: SidebarProps) {
  const currentIdx  = ELECTION_STAGES.findIndex(s => s.id === currentStageId);
  const level       = Math.floor(xp / 100) + 1;
  const progress    = xp % 100;
  const typeMeta    = electionType ? ELECTION_TYPE_META[electionType] : null;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 z-40 backdrop-blur-[2px]"
          />

          {/* Drawer */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="absolute left-0 top-0 bottom-0 w-[88%] max-w-[340px] z-50 flex flex-col shadow-2xl overflow-hidden"
            style={{ background: appTheme === 'dark' ? '#111b21' : '#f8faf9' }}
          >
            {/* ── Header ─────────────────────────────────────────────────── */}
            <div
              className="relative px-4 pt-10 pb-5 shrink-0 overflow-hidden"
              style={{ background: 'linear-gradient(135deg, #064e46 0%, #075E54 60%, #0a7a6a 100%)' }}
            >
              {/* Decorative circles */}
              <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-white/5" />
              <div className="absolute -bottom-6 -left-6 w-24 h-24 rounded-full bg-white/5" />

              {/* Close */}
              <button
                onClick={onClose}
                aria-label="Close menu"
                className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-white/15 text-white/70 hover:text-white transition-all"
              >
                <X size={18} />
              </button>

              {/* Avatar + name */}
              <div className="flex items-center gap-3 mb-4 relative">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center shrink-0 shadow-lg"
                  style={{ background: 'linear-gradient(135deg,#00c99a,#075E54)', border: '2.5px solid rgba(255,255,255,0.25)' }}
                >
                  <Vote size={26} className="text-white" />
                </div>
                <div>
                  <p className="text-white font-bold text-base leading-tight">Civic Guide</p>
                  <p className="text-white/60 text-xs mt-0.5 leading-tight">
                    {typeMeta
                      ? <><span>{typeMeta.emoji}</span> {typeMeta.label} Election</>
                      : 'Choose an election type'}
                  </p>
                </div>
              </div>

              {/* XP / Level strip */}
              <div className="relative bg-white/10 rounded-xl p-3 flex items-center gap-3">
                <div className="flex items-center gap-1.5 shrink-0">
                  <Star size={13} className="text-amber-300 fill-amber-300" />
                  <span className="text-white font-bold text-sm">Lvl {level}</span>
                </div>
                <div className="flex-1">
                  <div className="h-1.5 bg-white/20 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-[#00a884] to-[#dcf8c6]"
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.8, ease: 'easeOut' }}
                    />
                  </div>
                  <p className="text-white/50 text-[10px] mt-0.5">{xp} XP · {progress} to next level</p>
                </div>
                {quizStreak >= 2 && (
                  <div className="flex items-center gap-1 bg-amber-400/20 border border-amber-400/30 rounded-full px-2 py-0.5 shrink-0">
                    <Zap size={10} className="text-amber-300 fill-amber-300" />
                    <span className="text-amber-300 text-[10px] font-bold">{quizStreak}</span>
                  </div>
                )}
              </div>
            </div>

            {/* ── Scrollable body ─────────────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto scrollbar-hide">

              {/* ── ROADMAP ──────────────────────────────────────────────── */}
              <div className="px-4 pt-5 pb-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#008069] dark:text-[#00a884] mb-3 px-1">
                  Election Roadmap
                </p>
                <div className="relative">
                  {/* Vertical connecting line */}
                  <div className="absolute left-[19px] top-5 bottom-5 w-0.5 bg-gray-200 dark:bg-white/10" />

                  <div className="space-y-1">
                    {ELECTION_STAGES.map((stage, idx) => {
                      const isPast    = currentIdx > idx;
                      const isCurrent = currentIdx === idx;
                      const isLocked  = currentIdx < idx;

                      return (
                        <motion.div
                          key={stage.id}
                          initial={false}
                          animate={isCurrent ? { x: 4 } : { x: 0 }}
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                          className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
                            isCurrent
                              ? 'bg-white dark:bg-[#2a3942] shadow-md'
                              : isPast
                              ? 'opacity-80'
                              : 'opacity-45'
                          }`}
                        >
                          {/* Stage dot */}
                          <div className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center text-sm shrink-0 transition-all ${
                            isPast    ? 'bg-[#00a884] shadow-[0_0_0_3px_rgba(0,168,132,0.2)]'
                            : isCurrent ? 'bg-[#075E54] shadow-[0_0_0_4px_rgba(7,94,84,0.2)]'
                            : 'bg-gray-200 dark:bg-[#2a3942]'
                          }`}>
                            {isPast
                              ? <CheckCircle2 size={16} className="text-white" />
                              : <span className={isCurrent ? 'text-lg' : 'text-base opacity-60'}>{stage.emoji}</span>
                            }
                          </div>

                          {/* Labels */}
                          <div className="flex-1 min-w-0">
                            <p className={`text-[13px] font-${isCurrent ? 'bold' : 'medium'} truncate ${
                              isCurrent ? 'text-gray-900 dark:text-white'
                              : isPast  ? 'text-gray-500 dark:text-gray-400'
                              : 'text-gray-400 dark:text-gray-600'
                            }`}>
                              {stage.title}
                            </p>
                            <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate">
                              {isPast ? '✓ Complete' : isCurrent ? stage.timelineLabel : `+${stage.xpReward} XP`}
                            </p>
                          </div>

                          {/* Current indicator */}
                          {isCurrent && (
                            <div className="shrink-0 w-1.5 h-1.5 rounded-full bg-[#00a884] animate-pulse" />
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div className="mx-4 my-3 h-px bg-gray-200 dark:bg-white/5" />

              {/* ── INTERACTIVE MAP ──────────────────────────────────────── */}
              <div className="px-4 pb-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#008069] dark:text-[#00a884] mb-3 px-1 flex items-center gap-2">
                  <Map size={11} /> Regional Insights
                </p>
                <InteractiveMap stageId={currentStageId} electionType={electionType} />
              </div>

              {/* Divider */}
              <div className="mx-4 my-1 h-px bg-gray-200 dark:bg-white/5" />

              {/* ── KNOWLEDGE BASE ──────────────────────────────────────── */}
              <div className="px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#008069] dark:text-[#00a884] mb-3 px-1 flex items-center gap-2">
                  <BookOpen size={11} /> Learned Terms
                  <span className="ml-auto font-bold text-gray-400 dark:text-gray-600 normal-case tracking-normal text-[10px]">
                    {learnedTerms.length} term{learnedTerms.length !== 1 ? 's' : ''}
                  </span>
                </p>

                {learnedTerms.length === 0 ? (
                  <div className="flex flex-col items-center py-6 text-center">
                    <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-[#2a3942] flex items-center justify-center mb-2">
                      <BookOpen size={18} className="text-gray-300 dark:text-gray-600" />
                    </div>
                    <p className="text-xs text-gray-400 dark:text-gray-600">
                      Terms you learn will appear here.<br />
                      <span className="text-[#008069] dark:text-[#00a884]">Tap bold words</span> in chat to explore them.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {learnedTerms.map(term => (
                      <button
                        key={term}
                        onClick={() => { onSelectTerm(term); onClose(); }}
                        className="px-2.5 py-1 bg-[#e7f3f1] dark:bg-[#005c4b]/30 text-[#075E54] dark:text-[#00a884] border border-[#00a884]/20 rounded-full text-[11px] font-medium hover:bg-[#00a884]/20 transition-colors capitalize"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="mx-4 my-1 h-px bg-gray-200 dark:bg-white/5" />

              {/* ── QUICK ACTIONS ────────────────────────────────────────── */}
              <div className="px-4 py-3 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#008069] dark:text-[#00a884] mb-2 px-1">
                  Quick Actions
                </p>

                {[
                  { icon: <Search size={16} />, label: 'Civic Glossary', sub: `${Object.keys({}).length} terms`, action: () => { onOpenGlossary(); onClose(); } },
                  { icon: isAudioMode ? <Volume2 size={16} /> : <VolumeX size={16} />, label: 'Voice Mode', sub: isAudioMode ? 'On — AI will speak' : 'Off — tap to enable', action: onToggleAudio },
                  { icon: appTheme === 'dark' ? <span className="text-base">☀️</span> : <span className="text-base">🌙</span>, label: appTheme === 'dark' ? 'Light Mode' : 'Dark Mode', sub: 'Toggle appearance', action: onToggleTheme },
                  { icon: <RotateCcw size={16} />, label: 'Start Over', sub: 'Reset all progress', action: () => { onReset(); }, danger: true },
                ].map(({ icon, label, sub, action, danger }) => (
                  <button
                    key={label}
                    onClick={action}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left group ${
                      danger
                        ? 'hover:bg-red-50 dark:hover:bg-red-500/10'
                        : 'hover:bg-gray-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <span className={`shrink-0 ${danger ? 'text-red-400' : 'text-gray-400 dark:text-gray-500 group-hover:text-[#008069] dark:group-hover:text-[#00a884]'} transition-colors`}>
                      {icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${danger ? 'text-red-500' : 'text-gray-700 dark:text-gray-300'}`}>{label}</p>
                      <p className={`text-[11px] ${danger ? 'text-red-400/70' : 'text-gray-400 dark:text-gray-600'}`}>{sub}</p>
                    </div>
                    <ChevronRight size={14} className="text-gray-300 dark:text-gray-600 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>
                ))}
              </div>

              {/* Bottom padding */}
              <div className="h-6" />
            </div>

            {/* ── Footer ─────────────────────────────────────────────────── */}
            <div className="px-4 py-3 border-t border-gray-200 dark:border-white/5 flex items-center justify-between shrink-0 bg-white dark:bg-[#0d1f27]">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-[#075E54] flex items-center justify-center">
                  <Vote size={12} className="text-white" />
                </div>
                <span className="text-[11px] text-gray-400 dark:text-gray-600 font-medium">Civic Guide · Promptwars 2026</span>
              </div>
              <div className="flex items-center gap-1">
                <Trophy size={11} className="text-amber-400" />
                <span className="text-[10px] text-amber-500 font-bold">Award Entry</span>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
