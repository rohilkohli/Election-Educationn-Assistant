import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Zap, Flame } from 'lucide-react';
import { ElectionType } from '../types';

// ── Region data ────────────────────────────────────────────────────────────────
interface RegionData {
  id: string;
  name: string;
  short: string;
  voterTurnout: number;   // 0-100
  registeredVoters: string;
  topIssue: string;
  issueEmoji: string;
  cx: number; cy: number; rx: number; ry: number; // SVG ellipse params
  color: string;          // unique per region
  textColor: string;
}

const REGIONS: RegionData[] = [
  {
    id: 'north', name: 'Northern Province', short: 'North',
    voterTurnout: 68, registeredVoters: '312K', topIssue: 'Climate', issueEmoji: '🌿',
    cx: 50, cy: 20, rx: 26, ry: 16,
    color: '#3b82f6', textColor: '#1d4ed8',
  },
  {
    id: 'south', name: 'Southern Province', short: 'South',
    voterTurnout: 72, registeredVoters: '284K', topIssue: 'Economy', issueEmoji: '💰',
    cx: 50, cy: 80, rx: 26, ry: 16,
    color: '#f59e0b', textColor: '#b45309',
  },
  {
    id: 'east', name: 'Eastern Province', short: 'East',
    voterTurnout: 65, registeredVoters: '198K', topIssue: 'Healthcare', issueEmoji: '🏥',
    cx: 80, cy: 50, rx: 16, ry: 22,
    color: '#ec4899', textColor: '#be185d',
  },
  {
    id: 'west', name: 'Western Province', short: 'West',
    voterTurnout: 70, registeredVoters: '267K', topIssue: 'Education', issueEmoji: '📚',
    cx: 20, cy: 50, rx: 16, ry: 22,
    color: '#8b5cf6', textColor: '#6d28d9',
  },
  {
    id: 'central', name: 'Central District', short: 'Central',
    voterTurnout: 81, registeredVoters: '339K', topIssue: 'Urban Dev.', issueEmoji: '🏙️',
    cx: 50, cy: 50, rx: 18, ry: 18,
    color: '#10b981', textColor: '#047857',
  },
];

const STAGE_INSIGHTS: Record<string, string> = {
  intro:        'Election cycles typically span 12–18 months from announcement to final certification.',
  registration: 'Registration desks open across all provinces. Central District leads with 81% signed up.',
  methods:      'Early voting active in Western & Southern provinces. Mail-in requests up 23% this cycle.',
  candidacy:    'Nomination papers filed in all five regions. Central District has the highest candidate count.',
  campaign:     'Campaign rallies concentrated in Western and Southern — classic swing-region strategy.',
  voting:       'Live turnout: Central District leading at 81%. Eastern Province trailing — GOTV push active!',
  counting:     'Ballot counting underway. Results expected first from Northern Province (smallest ballot count).',
  results:      'Final results under certification by all five regional boards. Official announcement imminent.',
};

interface InteractiveMapProps {
  stageId?: string;
  electionType?: ElectionType | null;
}

export function InteractiveMap({ stageId = 'intro', electionType }: InteractiveMapProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeRegion = REGIONS.find(r => r.id === activeId) ?? null;
  const insight = STAGE_INSIGHTS[stageId] ?? STAGE_INSIGHTS.intro;

  const avgTurnout = useMemo(() =>
    Math.round(REGIONS.reduce((s, r) => s + r.voterTurnout, 0) / REGIONS.length), []);

  const topRegion = useMemo(() =>
    REGIONS.reduce((a, b) => a.voterTurnout > b.voterTurnout ? a : b), []);

  return (
    <div className="rounded-2xl overflow-hidden border border-gray-100 dark:border-white/5 bg-white dark:bg-[#1a2732] shadow-sm">

      {/* ── Title bar ─────────────────────────────────────────────────────── */}
      <div className="px-4 pt-4 pb-3 border-b border-gray-100 dark:border-white/5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-gray-800 dark:text-gray-200">Voter Turnout Map</p>
            <p className="text-[10px] text-gray-400 dark:text-gray-500 capitalize mt-0.5">
              {electionType ? `${electionType} election` : 'All elections'} · tap a region
            </p>
          </div>
          {/* Top region badge */}
          <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-400/10 border border-amber-200 dark:border-amber-400/20 rounded-full px-2.5 py-1">
            <Flame size={10} className="text-amber-500" />
            <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">{topRegion.short} {topRegion.voterTurnout}%</span>
          </div>
        </div>
      </div>

      {/* ── SVG Map ────────────────────────────────────────────────────────── */}
      <div className="relative" style={{ background: 'linear-gradient(160deg,#f0fdf8 0%,#f8fafc 100%)' }}>
        <div className="dark:hidden absolute inset-0" style={{ background: 'linear-gradient(160deg,#f0fdf8 0%,#f8fafc 100%)' }} />
        <div className="hidden dark:block absolute inset-0" style={{ background: 'linear-gradient(160deg,#0f2027 0%,#1a2732 100%)' }} />

        <svg viewBox="0 0 100 100" className="w-full relative z-10" style={{ aspectRatio: '1' }}>
          {/* Subtle grid */}
          {[25, 50, 75].map(v => (
            <g key={v}>
              <line x1={v} y1={5} x2={v} y2={95} stroke="currentColor" strokeWidth="0.2" strokeDasharray="1 2" className="text-gray-200 dark:text-white/5" />
              <line x1={5} y1={v} x2={95} y2={v} stroke="currentColor" strokeWidth="0.2" strokeDasharray="1 2" className="text-gray-200 dark:text-white/5" />
            </g>
          ))}

          {/* Outer boundary ring */}
          <circle cx={50} cy={50} r={45} fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="3 2" className="text-gray-200 dark:text-white/10" />

          {/* Connection lines */}
          {REGIONS.filter(r => r.id !== 'central').map(r => (
            <line
              key={r.id}
              x1={50} y1={50} x2={r.cx} y2={r.cy}
              stroke={r.color} strokeWidth="0.5" strokeDasharray="2 2"
              opacity={activeId === r.id || activeId === 'central' ? 0.6 : 0.15}
              style={{ transition: 'opacity 0.3s' }}
            />
          ))}

          {/* Regions */}
          {REGIONS.map(region => {
            const isActive = activeId === region.id;
            const turnoutNorm = region.voterTurnout / 100;

            return (
              <motion.g
                key={region.id}
                className="cursor-pointer"
                onClick={() => setActiveId(prev => prev === region.id ? null : region.id)}
                whileHover="hover"
              >
                {/* Glow halo when active */}
                {isActive && (
                  <motion.ellipse
                    cx={region.cx} cy={region.cy} rx={region.rx + 5} ry={region.ry + 5}
                    fill={region.color} opacity={0.12}
                    animate={{ scale: [1, 1.06, 1] }}
                    transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                  />
                )}

                {/* Region body — fill opacity proportional to turnout */}
                <motion.ellipse
                  cx={region.cx} cy={region.cy}
                  rx={region.rx} ry={region.ry}
                  fill={region.color}
                  animate={{ opacity: isActive ? 0.95 : 0.55 + turnoutNorm * 0.3 }}
                  transition={{ duration: 0.25 }}
                  stroke={isActive ? region.color : 'transparent'}
                  strokeWidth="1.5"
                  style={{
                    filter: isActive ? `drop-shadow(0 0 4px ${region.color}80)` : 'none',
                  }}
                />

                {/* Border ring on active */}
                {isActive && (
                  <ellipse
                    cx={region.cx} cy={region.cy}
                    rx={region.rx + 2} ry={region.ry + 2}
                    fill="none" stroke={region.color} strokeWidth="0.8" opacity={0.5}
                    strokeDasharray="3 2"
                  />
                )}

                {/* Region label */}
                <text
                  x={region.cx} y={region.cy - 1}
                  textAnchor="middle" dominantBaseline="middle"
                  fontSize={region.id === 'central' ? 5 : 4.5}
                  fontWeight="700"
                  fill="white"
                  className="pointer-events-none select-none"
                  style={{ textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}
                >
                  {region.short}
                </text>

                {/* Turnout % below name */}
                <text
                  x={region.cx} y={region.cy + 4.5}
                  textAnchor="middle" dominantBaseline="middle"
                  fontSize={3.5} fontWeight="600"
                  fill="rgba(255,255,255,0.85)"
                  className="pointer-events-none select-none"
                >
                  {region.voterTurnout}%
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>

      {/* ── Detail panel ───────────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {activeRegion ? (
          <motion.div
            key={activeRegion.id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div
              className="px-4 py-3 border-t border-gray-100 dark:border-white/5"
              style={{ background: `${activeRegion.color}10` }}
            >
              {/* Region name + issue */}
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ background: activeRegion.color }} />
                  <span className="text-[12px] font-bold text-gray-800 dark:text-gray-200">{activeRegion.name}</span>
                </div>
                <span className="text-[11px]">{activeRegion.issueEmoji}
                  <span className="text-[10px] text-gray-500 dark:text-gray-400 ml-1">{activeRegion.topIssue}</span>
                </span>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-2 gap-2 mb-2.5">
                <div className="bg-white/60 dark:bg-white/5 rounded-lg px-3 py-2 flex items-center gap-2">
                  <Zap size={11} style={{ color: activeRegion.color }} />
                  <div>
                    <p className="text-[8px] text-gray-400 uppercase tracking-wider font-bold">Turnout</p>
                    <p className="text-sm font-bold" style={{ color: activeRegion.textColor }}>{activeRegion.voterTurnout}%</p>
                  </div>
                </div>
                <div className="bg-white/60 dark:bg-white/5 rounded-lg px-3 py-2 flex items-center gap-2">
                  <Users size={11} style={{ color: activeRegion.color }} />
                  <div>
                    <p className="text-[8px] text-gray-400 uppercase tracking-wider font-bold">Voters</p>
                    <p className="text-sm font-bold text-gray-700 dark:text-gray-200">{activeRegion.registeredVoters}</p>
                  </div>
                </div>
              </div>

              {/* Turnout bar */}
              <div>
                <div className="flex justify-between text-[9px] text-gray-400 mb-1">
                  <span>Turnout rate</span>
                  <span className="font-bold" style={{ color: activeRegion.textColor }}>{activeRegion.voterTurnout}%</span>
                </div>
                <div className="h-1.5 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: activeRegion.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${activeRegion.voterTurnout}%` }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="px-4 py-3 border-t border-gray-100 dark:border-white/5"
          >
            {/* Summary stats when nothing selected */}
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 text-gray-400 dark:text-gray-500">
                <Users size={11} />
                <span>5 regions · tap to explore</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-gray-400 dark:text-gray-500">avg</span>
                <span className="font-bold text-[#008069] dark:text-[#00a884]">{avgTurnout}%</span>
                <span className="text-gray-400 dark:text-gray-500">turnout</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Stage insight ──────────────────────────────────────────────────── */}
      <div className="px-4 py-3 border-t border-gray-100 dark:border-white/5 flex items-start gap-2">
        <div className="w-4 h-4 rounded-full bg-[#e7f3f1] dark:bg-[#005c4b]/30 flex items-center justify-center shrink-0 mt-0.5">
          <span className="text-[8px]">💡</span>
        </div>
        <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-relaxed">{insight}</p>
      </div>
    </div>
  );
}
