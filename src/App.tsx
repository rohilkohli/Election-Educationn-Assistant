/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Vote,
  Send,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Info,
  ThumbsUp,
  ThumbsDown,
  X,
  Menu,
  Moon,
  Sun,
  Search,
  RotateCcw,
  Mic,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ELECTION_STAGES, CIVIC_DICTIONARY, GEMINI_MODEL, GEMINI_TTS_MODEL, STORAGE_KEYS, type Message, type ElectionStage, type UserLevel, type QuizQuestion, type ElectionType, type AppTheme } from './types';
import { GoogleGenAI, Modality } from '@google/genai';
import { InteractiveMap } from './components/InteractiveMap';
import { Confetti, XPBar, StageToast } from './components/Feedback';
import { TTSPlayer, type VoiceName } from './components/TTSPlayer';
import { STTModal } from './components/STTModal';
import { Sidebar } from './components/Sidebar';

// ── Singleton AI client (prevents re-instantiation on every message) ─────────
let _ai: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!_ai) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error('GEMINI_API_KEY not configured');
    _ai = new GoogleGenAI({ apiKey: key });
  }
  return _ai;
}

export default function App() {
  function loadState<T>(key: string, fallback: T): T {
    try { const r = localStorage.getItem(key); return r !== null ? JSON.parse(r) : fallback; }
    catch { return fallback; }
  }

  const INITIAL_MSG: Message = {
    id: '1', role: 'assistant', timestamp: Date.now(),
    text: "Hello! I'm your **Civic Guide** 🗳️\n\nI'll walk you through how elections work, step by step.\n\nWhich election trail shall we explore? **presidential**, **local**, **primary**, or **general**?",
  };

  const [messages, setMessages] = useState<Message[]>(() => loadState(STORAGE_KEYS.messages, [INITIAL_MSG]));
  const [inputValue, setInputValue] = useState('');
  const [currentStageId, setCurrentStageId] = useState<string>(() => loadState(STORAGE_KEYS.stage, 'intro'));
  const [userLevel, setUserLevel] = useState<UserLevel | null>(() => loadState(STORAGE_KEYS.level, null));
  const [electionType, setElectionType] = useState<ElectionType | null>(() => loadState(STORAGE_KEYS.type, null));
  const [appTheme, setAppTheme] = useState<AppTheme>(() => loadState(STORAGE_KEYS.theme, 'light'));
  const [isLoading, setIsLoading] = useState(false);
  const [learnedTerms, setLearnedTerms] = useState<string[]>(() => loadState(STORAGE_KEYS.terms, []));
  const [xp, setXp] = useState<number>(() => loadState(STORAGE_KEYS.xp, 0));
  const [quizStreak, setQuizStreak] = useState<number>(() => loadState(STORAGE_KEYS.quizStreak, 0));
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isGlossaryOpen, setIsGlossaryOpen] = useState(false);
  const [glossarySearch, setGlossarySearch] = useState('');
  const [showConfetti, setShowConfetti] = useState(false);
  const [stageToast, setStageToast] = useState('');
  
  // Audio state
  const [isAudioMode, setIsAudioMode]             = useState(false);
  const [isPlayingAudio, setIsPlayingAudio]       = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [selectedVoice, setSelectedVoice]         = useState<VoiceName>('Kore');

  // Playback state
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioVolume, setAudioVolume] = useState(1);
  const [audioSpeed, setAudioSpeed] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);

  // Persistence
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages)); }, [messages]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.stage, JSON.stringify(currentStageId)); }, [currentStageId]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.level, JSON.stringify(userLevel)); }, [userLevel]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.type, JSON.stringify(electionType)); }, [electionType]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(appTheme)); }, [appTheme]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.terms, JSON.stringify(learnedTerms)); }, [learnedTerms]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.xp, JSON.stringify(xp)); }, [xp]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.quizStreak, JSON.stringify(quizStreak)); }, [quizStreak]);

  // Escape key closes modals
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedTerm) setSelectedTerm(null);
      else if (isGlossaryOpen) setIsGlossaryOpen(false);
      else if (isSidebarOpen) setIsSidebarOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [selectedTerm, isGlossaryOpen, isSidebarOpen]);

  // Reset all progress
  const handleReset = useCallback(() => {
    if (!confirm('Start over? Your progress will be cleared.')) return;
    const fresh: Message = { id: Date.now().toString(), role: 'assistant', timestamp: Date.now(),
      text: "Let's start fresh! Which election type would you like to explore?\n**presidential**, **local**, **primary**, or **general**?" };
    setMessages([fresh]); setCurrentStageId('intro'); setUserLevel(null);
    setElectionType(null); setLearnedTerms([]); setXp(0); setQuizStreak(0);
  }, []);

  const currentStage = useMemo(() => ELECTION_STAGES.find(s => s.id === currentStageId) || ELECTION_STAGES[0], [currentStageId]);

  const handleFeedback = (messageId: string, feedback: 'helpful' | 'not-helpful') => {
    setMessages(prev => prev.map(m => m.id === messageId ? { ...m, feedback } : m));
  };

  const renderTextWithInteractiveTerms = (text: string): React.ReactNode[] => {
    // Split by bold markers AND newlines so both are handled
    const segments = text.split(/(\*\*.*?\*\*|\n)/g);
    return segments.map((seg, i) => {
      if (seg === '\n') return <br key={i} />;
      const match = seg.match(/\*\*(.*?)\*\*/);
      if (match) {
        const term = match[1];
        const isKnown = !!CIVIC_DICTIONARY[term.toLowerCase()];
        return (
          <button
            key={i}
            onClick={() => setSelectedTerm(term)}
            aria-label={`View definition of ${term}`}
            className={`inline font-semibold px-1 py-0.5 rounded transition-all ${
              isKnown
                ? 'bg-[#e7f3f1] dark:bg-[#005c4b]/40 text-[#075E54] dark:text-[#00a884] hover:bg-[#00a884]/20 cursor-pointer'
                : 'font-bold text-[#303030] dark:text-[#e9edef]'
            }`}
          >
            {term}
          </button>
        );
      }
      return seg;
    });
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSendMessage = async (text: string) => {
    if (!text.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text,
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      const ai = getAI();
      const chatHistory = messages.map(m => ({
        role: m.role === 'assistant' ? 'model' as const : 'user' as const,
        parts: [{ text: m.text }]
      }));

      const systemInstruction = `
You are a warm, expert Civic Education Guide named "Civic Guide".
Explain the election process step-by-step in a conversational messaging style.

CONTEXT:
- User Level: ${userLevel ?? 'Unknown (ask them if unsure)'}
- Election Type: ${electionType ?? 'Not chosen yet'}
- Current Stage: ${currentStage.title} (${currentStage.timelineLabel})

RULES:
1. Keep responses concise (3–4 short paragraphs max).
2. Define jargon immediately using **Bold** formatting.
3. Every 3–4 messages embed a quiz: [QUIZ:{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"..."}]
4. To advance the stage emit: [STAGE:id] where id is one of: intro, registration, methods, candidacy, campaign, voting, counting, results
5. Only advance stages when the user clearly understands the current one.
6. End each response with an engaging follow-up question.
7. Use relatable analogies and gentle humor.
`.trim();

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [...chatHistory, { role: 'user', parts: [{ text }] }],
        config: { systemInstruction, temperature: 0.7, maxOutputTokens: 1024 }
      });

      const responseText = response.text || "I'm sorry, I'm having trouble processing that right now.";
      let cleanText = responseText;
      
      const stageMatch = cleanText.match(/\[STAGE:(\w+)\]/);
      if (stageMatch) {
        setCurrentStageId(stageMatch[1]);
        cleanText = cleanText.replace(/\[STAGE:(\w+)\]/g, '');
      }

      let quiz: QuizQuestion | null = null;
      const quizMatch = cleanText.match(/\[QUIZ:({.*?})\]/s);
      if (quizMatch) {
        try {
          quiz = JSON.parse(quizMatch[1]);
          cleanText = cleanText.replace(/\[QUIZ:({.*?})\]/gs, '');
        } catch (e) {
          console.error("Failed to parse quiz JSON", e);
        }
      }

      // Fix stale closure: use functional update so we never read stale learnedTerms
      const boldTerms = [...(cleanText.matchAll(/\*\*(.*?)\*\*/g))].map(m => m[1].toLowerCase());
      if (boldTerms.length > 0) {
        setLearnedTerms(prev => {
          const next = [...prev];
          boldTerms.forEach(t => { if (CIVIC_DICTIONARY[t] && !next.includes(t)) next.push(t); });
          return next;
        });
      }

      // Award XP when stage advances (stageMatch already handled above)
      if (stageMatch) {
        const s = ELECTION_STAGES.find(st => st.id === stageMatch[1]);
        if (s) { setXp(prev => prev + (s.xpReward ?? 20)); setShowConfetti(true); setStageToast(s.id); setTimeout(() => setStageToast(''), 2500); }
      }

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: cleanText.trim(),
        timestamp: Date.now(),
        type: quiz ? 'quiz' : 'text',
        metadata: quiz || undefined
      };

      setMessages(prev => [...prev, aiMessage]);

      if (isAudioMode) {
        handleGenerateAudio(cleanText.trim());
      }

    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : '';
      const isKeyError = msg.includes('API_KEY') || msg.includes('configured');
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        text: isKeyError
          ? '⚠️ **API key not configured.** Please add your Gemini API key to `.env.local` and restart the dev server.'
          : `⚠️ Connection hiccup! Please try again. _(Error: ${msg.slice(0, 80)})_`,
        timestamp: Date.now()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const prevAudioUrl = useRef<string | null>(null);
  const handleGenerateAudio = async (textToSpeak: string) => {
    setIsGeneratingAudio(true);
    setIsPlayingAudio(false);
    try {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: GEMINI_TTS_MODEL,
        contents: [{ parts: [{ text: textToSpeak }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } } },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const bytes = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
        const blob = new Blob([bytes.buffer], { type: 'audio/wav' });
        if (prevAudioUrl.current) URL.revokeObjectURL(prevAudioUrl.current);
        const url = URL.createObjectURL(blob);
        prevAudioUrl.current = url;
        setAudioUrl(url);
        setIsGeneratingAudio(false);
        // Small delay to allow <audio> src to update
        setTimeout(() => {
          if (audioRef.current) {
            audioRef.current.playbackRate = audioSpeed;
            audioRef.current.volume = audioVolume;
            audioRef.current.play()
              .then(() => setIsPlayingAudio(true))
              .catch(e => { console.error('Playback failed', e); setIsPlayingAudio(false); });
          }
        }, 80);
      } else {
        setIsGeneratingAudio(false);
      }
    } catch (error) {
      console.error('TTS error:', error);
      setIsGeneratingAudio(false);
      setIsPlayingAudio(false);
    }
  };

  const handleRestartAudio = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play()
        .then(() => setIsPlayingAudio(true))
        .catch(console.error);
    }
  };

  const toggleAudioPlay = () => {
    if (audioRef.current) {
      if (isPlayingAudio) {
        audioRef.current.pause();
        setIsPlayingAudio(false);
      } else {
        audioRef.current.play();
        setIsPlayingAudio(true);
      }
    }
  };

  const cycleAudioSpeed = () => {
    const nextSpeed = audioSpeed === 1 ? 1.25 : audioSpeed === 1.25 ? 1.5 : audioSpeed === 1.5 ? 2 : 1;
    setAudioSpeed(nextSpeed);
    if (audioRef.current) audioRef.current.playbackRate = nextSpeed;
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = parseFloat(e.target.value);
    setAudioVolume(vol);
    if (audioRef.current) audioRef.current.volume = vol;
  };

  // STT transcription helper — uses the app-level singleton AI client
  const transcribeAudio = async (audioBlob: Blob): Promise<string> => {
    const ai = getAI();
    const b64 = await new Promise<string>((res, rej) => {
      const reader = new FileReader();
      reader.onloadend = () => res((reader.result as string).split(',')[1]);
      reader.onerror = rej;
      reader.readAsDataURL(audioBlob);
    });
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: 'user', parts: [
        { text: 'Transcribe the following audio. Return ONLY the transcribed text, nothing else. If the audio is silent or unclear, return an empty string.' },
        { inlineData: { data: b64, mimeType: audioBlob.type || 'audio/webm' } },
      ]}],
    });
    return response.text?.trim() ?? '';
  };

  const isDark = appTheme === 'dark';

  return (
    <div className={`flex flex-col h-screen font-sans overflow-hidden transition-colors duration-300 ${isDark ? 'dark bg-[#0b141a]' : 'bg-[#e5ddd5]'}`}>
      <Confetti active={showConfetti} onDone={() => setShowConfetti(false)} />
      <StageToast stage={stageToast} visible={!!stageToast} />
      
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2.5 bg-[#075E54] dark:bg-[#1a2632] text-white z-30 shrink-0" style={{boxShadow:'0 1px 3px rgba(0,0,0,0.3)'}}>
        <div className="flex items-center gap-3">
          <button onClick={() => setIsSidebarOpen(true)} aria-label="Open menu" className="p-2 hover:bg-white/10 rounded-full transition-colors active:scale-95">
            <Menu size={22} />
          </button>
          <div className="w-10 h-10 bg-white/15 rounded-full flex items-center justify-center border border-white/25 shrink-0 shadow-inner">
            <Vote size={20} />
          </div>
          <div className="flex flex-col leading-tight cursor-default">
            <h1 className="text-[15px] font-semibold tracking-tight">Civic Guide</h1>
            <span className="text-[11px] opacity-70 flex items-center gap-1">
              {isLoading ? (<><span className="w-1.5 h-1.5 bg-amber-300 rounded-full animate-pulse inline-block" />typing…</>) 
                         : isPlayingAudio ? (<><span className="w-1.5 h-1.5 bg-sky-300 rounded-full animate-pulse inline-block" />talking…</>) 
                         : (<><span className="w-1.5 h-1.5 bg-emerald-400 rounded-full inline-block" />online</>)}
            </span>
          </div>
        </div>
        <div className="flex gap-1 items-center">
          <button onClick={() => setAppTheme(isDark ? 'light' : 'dark')} aria-label={isDark ? 'Light mode' : 'Dark mode'} className="p-2 hover:bg-white/10 rounded-full transition-all">
            {isDark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button onClick={() => setIsGlossaryOpen(true)} aria-label="Open glossary" className="p-2 hover:bg-white/10 rounded-full transition-all">
            <Search size={19} />
          </button>
          <button onClick={() => setIsAudioMode(!isAudioMode)} aria-label={isAudioMode ? 'Disable voice' : 'Enable voice'} className={`p-2 rounded-full transition-all hidden sm:block ${isAudioMode ? 'bg-white/20' : 'hover:bg-white/10'}`}>
            {isAudioMode ? <Volume2 size={19} /> : <VolumeX size={19} />}
          </button>
          <button onClick={handleReset} aria-label="Start over" title="Start Over" className="p-2 hover:bg-white/10 rounded-full transition-all">
            <RotateCcw size={19} />
          </button>
        </div>
      </header>
      <XPBar xp={xp} quizStreak={quizStreak} />

      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          currentStageId={currentStageId}
          electionType={electionType}
          learnedTerms={learnedTerms}
          xp={xp}
          quizStreak={quizStreak}
          appTheme={appTheme}
          isAudioMode={isAudioMode}
          onSelectTerm={setSelectedTerm}
          onOpenGlossary={() => setIsGlossaryOpen(true)}
          onReset={handleReset}
          onToggleAudio={() => setIsAudioMode(m => !m)}
          onToggleTheme={() => setAppTheme(t => t === 'dark' ? 'light' : 'dark')}
        />

        {/* WhatsApp Chat Content */}
        <main className="flex-1 overflow-hidden flex flex-col relative wa-chat-bg">
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-3 md:px-12 py-4 space-y-3 scrollbar-thin scrollbar-thumb-black/20 dark:scrollbar-thumb-white/10"
          >
            {/* Intro Message / Context Info */}
            {!electionType && (
              <div className="flex flex-col items-center my-8 space-y-4">
                 <div className="bg-[#fff3c7] dark:bg-[#202c33] dark:text-[#ffd279] text-[#715c00] text-xs px-4 py-2 rounded-lg shadow-sm border border-[#eee0af] dark:border-[#3b4a54] max-w-sm text-center">
                    <Info size={14} className="inline mr-2 mb-0.5" />
                    Choose an election type below to customize your journey.
                 </div>
              </div>
            )}

            <AnimatePresence mode="popLayout">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 25 }}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`
                      max-w-[88%] md:max-w-[70%] lg:max-w-[60%] relative px-3 py-2 rounded-xl shadow-sm transition-colors group
                      ${isUser ? 'bubble-user rounded-tr-none' : 'bubble-ai rounded-tl-none'}
                    `}>
                      {/* Bubble tail */}
                      <div className={`absolute top-0 w-3 h-3 ${
                        isUser ? '-right-1.5 bubble-user' : '-left-1.5 bubble-ai'
                      }`} style={{ clipPath: isUser ? 'polygon(0 0,100% 0,0 80%)' : 'polygon(0 0,100% 0,100% 80%)' }} />

                      <div className="text-[14.2px] leading-[1.4] whitespace-pre-wrap">
                        {isUser ? msg.text : renderTextWithInteractiveTerms(msg.text)}
                      </div>

                      {msg.type === 'quiz' && msg.metadata && (
                        <div className="mt-3 p-3 bg-black/5 dark:bg-white/5 rounded-xl space-y-3 border border-[#00a884]/20">
                          <div className="flex items-center gap-2 text-[#008069] dark:text-[#00a884] font-bold text-[10px] uppercase tracking-wider">
                            <HelpCircle size={14} /> Quick Check
                          </div>
                          <p className="text-[13px] font-semibold leading-snug">{msg.metadata.question}</p>
                          <div className="flex flex-col gap-1.5">
                            {msg.metadata.options.map((opt: string, i: number) => {
                              const isAnswered = !!msg.quizResult;
                              const isCorrect = i === msg.metadata!.correctIndex;
                              return (
                                <button
                                  key={i}
                                  onClick={() => !isAnswered && handleSendMessage(`Answer: ${opt}`)}
                                  disabled={isAnswered}
                                  className={`text-left px-4 py-2.5 rounded-lg border text-xs font-medium transition-all ${
                                    isAnswered
                                      ? isCorrect
                                        ? 'bg-[#dcf8c6] dark:bg-[#005c4b]/60 border-[#00a884] text-[#075E54] dark:text-[#dcf8c6]'
                                        : 'bg-gray-100 dark:bg-white/5 border-gray-200 dark:border-white/5 text-gray-400'
                                      : 'bg-white dark:bg-[#111b21] border-transparent dark:border-white/5 hover:bg-[#e9edef] dark:hover:bg-[#2a3942] shadow-sm'
                                  }`}
                                >
                                  <span className="mr-2 opacity-60">{String.fromCharCode(65 + i)}.</span>{opt}
                                  {isAnswered && isCorrect && <span className="ml-2 text-[#00a884]">✓</span>}
                                </button>
                              );
                            })}
                          </div>
                          {msg.quizResult && msg.metadata.explanation && (
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 italic border-t border-black/5 dark:border-white/5 pt-2">
                              💡 {msg.metadata.explanation}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="mt-1 flex items-center justify-end gap-1 select-none">
                        <span className="text-[10px] text-gray-500 dark:text-gray-400 opacity-80">
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </span>
                        {isUser && <CheckCircle2 size={12} className="text-[#34b7f1]" />}
                      </div>

                      {/* Mini Feedback */}
                      {!isUser && msg.id !== '1' && (
                        <div className="absolute -right-16 top-0 opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex flex-col gap-1">
                          <button
                            onClick={() => handleFeedback(msg.id, 'helpful')}
                            title="Helpful"
                            className={`p-1.5 rounded-full bg-white dark:bg-[#202c33] shadow-md border dark:border-white/5 transition-all
                              ${msg.feedback === 'helpful' ? 'text-[#00a884] scale-110' : 'text-gray-400 hover:text-[#00a884]'}`}
                          >
                            <ThumbsUp size={12} />
                          </button>
                          <button
                            onClick={() => handleFeedback(msg.id, 'not-helpful')}
                            title="Not helpful"
                            className={`p-1.5 rounded-full bg-white dark:bg-[#202c33] shadow-md border dark:border-white/5 transition-all
                              ${msg.feedback === 'not-helpful' ? 'text-red-400 scale-110' : 'text-gray-400 hover:text-red-400'}`}
                          >
                            <ThumbsDown size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            {isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex justify-start"
              >
                <div className="bg-white dark:bg-[#202c33] px-4 py-3 rounded-lg shadow-sm rounded-tl-none flex items-center gap-1.5">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              </motion.div>
            )}
            <div className="h-4 w-full" /> {/* Spacer */}
          </div>

          {/* WhatsApp Bottom Area */}
          <div className="px-3 py-2 bg-[#f0f2f5] dark:bg-[#202c33] shrink-0 border-t dark:border-white/5 transition-colors">
          {/* Modern TTS Player */}
          <TTSPlayer
            audioRef={audioRef}
            audioUrl={audioUrl}
            isPlaying={isPlayingAudio}
            isGenerating={isGeneratingAudio}
            volume={audioVolume}
            speed={audioSpeed}
            voice={selectedVoice}
            isAudioMode={isAudioMode}
            onTogglePlay={toggleAudioPlay}
            onRestart={handleRestartAudio}
            onVolumeChange={(v) => { setAudioVolume(v); if (audioRef.current) audioRef.current.volume = v; }}
            onSpeedCycle={cycleAudioSpeed}
            onVoiceChange={setSelectedVoice}
            onToggleMode={() => setIsAudioMode(false)}
          />

            {!electionType && currentStageId === 'intro' && (
              <div className="flex flex-wrap gap-2 justify-center mb-3">
                {([
                  { type: 'presidential', emoji: '🏛️' },
                  { type: 'local',        emoji: '🏙️' },
                  { type: 'primary',      emoji: '🗳️' },
                  { type: 'general',      emoji: '📊' },
                ] as { type: ElectionType; emoji: string }[]).map(({ type, emoji }) => (
                  <button
                    key={type}
                    onClick={() => { setElectionType(type); handleSendMessage(`I'm interested in ${type} elections.`); }}
                    className="election-chip px-4 py-2 bg-white dark:bg-[#111b21] border border-white/50 dark:border-white/5 rounded-full text-[13px] font-semibold text-gray-700 dark:text-gray-200 capitalize flex items-center gap-1.5"
                  >
                    <span>{emoji}</span> {type}
                  </button>
                ))}
              </div>
            )}

            <form 
              onSubmit={(e) => { e.preventDefault(); handleSendMessage(inputValue); }}
              className="max-w-screen-xl mx-auto flex items-end gap-2"
            >
              <div className="flex-1 relative bg-white dark:bg-[#2a3942] rounded-2xl flex items-center px-4 py-1 shadow-sm transition-colors">
                <input 
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ask about elections…"
                  aria-label="Message input"
                  className="flex-1 bg-transparent border-none focus:outline-none text-[15px] py-2.5 text-gray-800 dark:text-gray-200 placeholder-gray-400"
                />
              </div>
              
              <STTModal onTranscribed={(text) => handleSendMessage(text)} transcribeAudio={transcribeAudio}>
                {(openModal, isRecording) => (
                  !inputValue.trim() ? (
                    <motion.button
                      type="button"
                      onClick={openModal}
                      aria-label="Start voice input"
                      whileTap={{ scale: 0.88 }}
                      animate={isRecording ? { scale: [1, 1.08, 1] } : {}}
                      transition={{ repeat: Infinity, duration: 1.2 }}
                      className={`relative w-12 h-12 rounded-full flex items-center justify-center shadow-lg shrink-0 ${
                        isRecording ? 'bg-red-500' : 'send-btn'
                      }`}
                    >
                      <Mic size={20} className="text-white" />
                      {isRecording && (
                        <span className="absolute inset-0 rounded-full border-2 border-red-400 animate-ping opacity-60" />
                      )}
                    </motion.button>
                  ) : (
                    <button
                      type="submit"
                      disabled={isLoading}
                      aria-label="Send message"
                      className={`w-12 h-12 rounded-full flex items-center justify-center transition-all shrink-0 ${
                        isLoading ? 'bg-gray-400 dark:bg-gray-600 cursor-not-allowed' : 'send-btn'
                      }`}
                    >
                      <Send size={20} className="text-white ml-0.5" />
                    </button>
                  )
                )}
              </STTModal>
            </form>
          </div>
        </main>
      </div>

      {/* Term Modal */}
      <AnimatePresence>
        {selectedTerm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[60] flex items-center justify-center modal-overlay bg-black/50 p-4"
            onClick={() => setSelectedTerm(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 30 }}
              className="bg-white dark:bg-[#202c33] rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-[#008069] dark:bg-[#111b21] p-5 flex items-center justify-between text-white transition-colors">
                 <h3 className="text-lg font-bold">Definition</h3>
                 <button onClick={() => setSelectedTerm(null)}><X size={20} /></button>
              </div>
              
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#e7f3f1] dark:bg-[#005c4b]/30 rounded-xl flex items-center justify-center text-[#075e54] dark:text-[#00a884]">
                    <BookOpen size={20} />
                  </div>
                  <h4 className="text-xl font-bold dark:text-white capitalize">{selectedTerm}</h4>
                </div>
                
                <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-sm">
                   {CIVIC_DICTIONARY[selectedTerm.toLowerCase()] || `A key concept in our ${currentStage.title} stage, identifying the critical processes that ensure a fair and transparent election window.`}
                </p>
              </div>
              
              <div className="px-6 pb-6 pt-2 flex justify-end">
                <button 
                  onClick={() => setSelectedTerm(null)}
                  className="px-6 py-2 bg-[#00a884] text-white rounded-lg text-sm font-bold shadow-md hover:bg-[#008f6f] transition-all"
                >
                  OK
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Glossary Modal */}
      <AnimatePresence>
        {isGlossaryOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[60] flex items-center justify-center modal-overlay bg-black/50 p-4"
            onClick={() => setIsGlossaryOpen(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 30 }}
              className="bg-[#f0f2f5] dark:bg-[#111b21] rounded-2xl w-full max-w-lg min-h-[50vh] max-h-[80vh] flex flex-col shadow-2xl relative overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-[#008069] dark:bg-[#202c33] p-4 flex items-center justify-between text-white shrink-0">
                 <h3 className="text-lg font-bold">Civic Glossary</h3>
                 <button onClick={() => setIsGlossaryOpen(false)}><X size={24} /></button>
              </div>
              <div className="p-4 bg-white dark:bg-[#2a3942] border-b dark:border-white/5 shrink-0">
                 <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                      type="text"
                      placeholder="Search for terms..."
                      value={glossarySearch}
                      onChange={(e) => setGlossarySearch(e.target.value)}
                      className="w-full bg-[#f0f2f5] dark:bg-[#111b21] rounded-xl pl-10 pr-4 py-2.5 outline-none text-sm text-gray-800 dark:text-white placeholder-gray-500"
                    />
                 </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-2 relative">
                {(() => {
                  const q = glossarySearch.toLowerCase();
                  const filtered = Object.entries(CIVIC_DICTIONARY).filter(
                    ([term, def]) => term.includes(q) || def.toLowerCase().includes(q)
                  );
                  if (!filtered.length) return (
                    <p className="text-center text-gray-400 dark:text-gray-500 py-12 text-sm italic">No terms found for &ldquo;{glossarySearch}&rdquo;</p>
                  );
                  return filtered.map(([term, definition]) => (
                    <div key={term} className="bg-white dark:bg-[#202c33] p-4 rounded-xl shadow-sm border border-transparent dark:border-white/5 hover:border-[#00a884]/30 transition-colors cursor-pointer" onClick={() => { setIsGlossaryOpen(false); setSelectedTerm(term); }}>
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-semibold text-[#008069] dark:text-[#00a884] capitalize text-sm">{term}</h4>
                        {learnedTerms.includes(term.toLowerCase()) && (
                          <span className="text-[9px] bg-[#dcf8c6] dark:bg-[#005c4b]/40 text-[#005c4b] dark:text-[#dcf8c6] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">✓ Learned</span>
                        )}
                      </div>
                      <p className="text-[13px] text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-2">{definition}</p>
                    </div>
                  ));
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <audio 
        ref={audioRef} 
        src={audioUrl || ''} 
        onEnded={() => setIsPlayingAudio(false)} 
        onPause={() => setIsPlayingAudio(false)}
        onPlay={() => setIsPlayingAudio(true)}
        className="hidden" 
      />
    </div>
  );
}
