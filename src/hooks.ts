/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import {
  GEMINI_MODEL, GEMINI_TTS_MODEL, STORAGE_KEYS,
  ELECTION_STAGES, CIVIC_DICTIONARY,
  type Message, type ElectionStage, type UserLevel,
  type QuizQuestion, type ElectionType, type AppTheme,
} from './types';

// ── Singleton AI client ────────────────────────────────────────────────────────
let aiClient: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error('GEMINI_API_KEY is not configured. Please add it to .env.local');
    aiClient = new GoogleGenAI({ apiKey: key });
  }
  return aiClient;
}

// ── Persistence helper ─────────────────────────────────────────────────────────
function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// useAppState — all persistent state in one hook
// ─────────────────────────────────────────────────────────────────────────────
export function useAppState() {
  const INITIAL_MSG: Message = {
    id: '1', role: 'assistant', timestamp: Date.now(),
    text: "Hello! I'm your **Civic Guide** 🗳️\n\nI'll walk you through how elections work — step by step, at your own pace.\n\nFirst, which election trail shall we explore today?\n**presidential**, **local**, **primary**, or **general**?",
  };

  const [messages, setMessages]         = useState<Message[]>(() => loadState(STORAGE_KEYS.messages, [INITIAL_MSG]));
  const [currentStageId, setCurrentStageId] = useState<string>(() => loadState(STORAGE_KEYS.stage, 'intro'));
  const [userLevel, setUserLevel]       = useState<UserLevel | null>(() => loadState(STORAGE_KEYS.level, null));
  const [electionType, setElectionType] = useState<ElectionType | null>(() => loadState(STORAGE_KEYS.type, null));
  const [appTheme, setAppTheme]         = useState<AppTheme>(() => loadState(STORAGE_KEYS.theme, 'light'));
  const [learnedTerms, setLearnedTerms] = useState<string[]>(() => loadState(STORAGE_KEYS.terms, []));
  const [xp, setXp]                     = useState<number>(() => loadState(STORAGE_KEYS.xp, 0));
  const [quizStreak, setQuizStreak]     = useState<number>(() => loadState(STORAGE_KEYS.quizStreak, 0));

  // Persist all state
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages)); }, [messages]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.stage, JSON.stringify(currentStageId)); }, [currentStageId]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.level, JSON.stringify(userLevel)); }, [userLevel]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.type, JSON.stringify(electionType)); }, [electionType]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(appTheme)); }, [appTheme]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.terms, JSON.stringify(learnedTerms)); }, [learnedTerms]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.xp, JSON.stringify(xp)); }, [xp]);
  useEffect(() => { localStorage.setItem(STORAGE_KEYS.quizStreak, JSON.stringify(quizStreak)); }, [quizStreak]);

  const resetAll = useCallback(() => {
    const fresh: Message = {
      id: Date.now().toString(), role: 'assistant', timestamp: Date.now(),
      text: "Welcome back! Which election type shall we explore?\n**presidential**, **local**, **primary**, or **general**?",
    };
    setMessages([fresh]);
    setCurrentStageId('intro');
    setUserLevel(null);
    setElectionType(null);
    setLearnedTerms([]);
    setXp(0);
    setQuizStreak(0);
  }, []);

  return {
    messages, setMessages,
    currentStageId, setCurrentStageId,
    userLevel, setUserLevel,
    electionType, setElectionType,
    appTheme, setAppTheme,
    learnedTerms, setLearnedTerms,
    xp, setXp,
    quizStreak, setQuizStreak,
    resetAll,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// useChat — AI message sending + quiz/stage parsing
// ─────────────────────────────────────────────────────────────────────────────
interface UseChatOptions {
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  currentStage: ElectionStage;
  userLevel: UserLevel | null;
  electionType: ElectionType | null;
  learnedTerms: string[];
  setLearnedTerms: React.Dispatch<React.SetStateAction<string[]>>;
  setCurrentStageId: (id: string) => void;
  setXp: React.Dispatch<React.SetStateAction<number>>;
  setQuizStreak: React.Dispatch<React.SetStateAction<number>>;
  onAudioRequest?: (text: string) => void;
  onStageComplete?: (stageId: string) => void;
  isAudioMode: boolean;
}

export function useChat(opts: UseChatOptions) {
  const {
    messages, setMessages, currentStage, userLevel, electionType,
    learnedTerms, setLearnedTerms, setCurrentStageId, setXp,
    setQuizStreak, onAudioRequest, onStageComplete, isAudioMode,
  } = opts;
  const [isLoading, setIsLoading] = useState(false);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', text, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const ai = getAI();

      const history = messages.map(m => ({
        role: m.role === 'assistant' ? 'model' as const : 'user' as const,
        parts: [{ text: m.text }],
      }));

      const systemInstruction = `
You are a warm, witty, expert Civic Education Guide named "Civic Guide".
Your mission: explain the election process conversationally, stage by stage, in a messaging-style chat.

CURRENT CONTEXT:
- User Level: ${userLevel ?? 'Undetermined (ask them early)'}
- Election Type: ${electionType ?? 'Not chosen yet'}
- Current Stage: ${currentStage.title} (${currentStage.timelineLabel})
- Stage Description: ${currentStage.shortDescription}

RULES:
1. Keep responses under 4 short paragraphs. Use newlines. Never write walls of text.
2. Use simple language; define jargon immediately with **Bold** formatting.
3. Every 3–4 messages embed a quiz using exactly: [QUIZ:{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"..."}]
4. To advance the stage, emit: [STAGE:id] where id is one of: intro, registration, methods, candidacy, campaign, voting, counting, results
5. Use relatable analogies. Inject gentle humor occasionally. Be encouraging.
6. Reference the current stage timeline: "${currentStage.timelineLabel}".
7. If the user mentions beginner or advanced, adapt vocabulary accordingly.
8. Always end with a natural follow-up question or call to action.

IMPORTANT: Only emit [STAGE:...] when the user clearly understands the current stage.
`.trim();

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [...history, { role: 'user', parts: [{ text }] }],
        config: { systemInstruction, temperature: 0.7, maxOutputTokens: 1024 },
      });

      let raw = response.text ?? "I'm having trouble connecting right now. Please try again!";

      // Extract [STAGE:id]
      const stageMatch = raw.match(/\[STAGE:(\w+)\]/);
      if (stageMatch) {
        const newId = stageMatch[1];
        const newStage = ELECTION_STAGES.find(s => s.id === newId);
        if (newStage) {
          setCurrentStageId(newId);
          setXp(prev => prev + (newStage.xpReward ?? 20));
          onStageComplete?.(newId);
        }
        raw = raw.replace(/\[STAGE:\w+\]/g, '').trim();
      }

      // Extract [QUIZ:json]
      let quiz: QuizQuestion | null = null;
      const quizMatch = raw.match(/\[QUIZ:(\{[\s\S]*?\})\]/);
      if (quizMatch) {
        try {
          quiz = JSON.parse(quizMatch[1]) as QuizQuestion;
        } catch {
          console.warn('Failed to parse quiz JSON', quizMatch[1]);
        }
        raw = raw.replace(/\[QUIZ:[\s\S]*?\]/g, '').trim();
      }

      // Accumulate learned terms (use functional update to avoid stale closure)
      const boldTerms = [...(raw.matchAll(/\*\*(.*?)\*\*/g))].map(m => m[1].toLowerCase());
      setLearnedTerms(prev => {
        const next = [...prev];
        boldTerms.forEach(t => {
          if (CIVIC_DICTIONARY[t] && !next.includes(t)) next.push(t);
        });
        return next;
      });

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: raw.trim(),
        timestamp: Date.now(),
        type: quiz ? 'quiz' : 'text',
        metadata: quiz ?? undefined,
      };

      setMessages(prev => [...prev, aiMsg]);

      if (isAudioMode) onAudioRequest?.(raw.trim());

    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unknown error';
      console.error('Gemini error:', errMsg);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        text: errMsg.includes('API_KEY') 
          ? '⚠️ **API key not configured.** Please add your Gemini API key to `.env.local` and restart the dev server.'
          : "Oops! I hit a snag. Let's try again — what would you like to know?",
        timestamp: Date.now(),
      }]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, messages, currentStage, userLevel, electionType, learnedTerms,
      setMessages, setLearnedTerms, setCurrentStageId, setXp, onAudioRequest, onStageComplete, isAudioMode]);

  const handleQuizAnswer = useCallback((msg: Message, selectedIndex: number) => {
    if (!msg.metadata) return;
    const isCorrect = selectedIndex === msg.metadata.correctIndex;
    // Mark this message with result
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, quizResult: isCorrect ? 'correct' : 'incorrect' } : m));
    if (isCorrect) {
      setXp(prev => prev + 15);
      setQuizStreak(prev => prev + 1);
    } else {
      setQuizStreak(0);
    }
    sendMessage(`My answer: ${msg.metadata.options[selectedIndex]}`);
  }, [setMessages, setXp, setQuizStreak, sendMessage]);

  return { isLoading, sendMessage, handleQuizAnswer };
}

// ─────────────────────────────────────────────────────────────────────────────
// useAudio — TTS output + mic input
// ─────────────────────────────────────────────────────────────────────────────
export function useAudio(onTranscription: (text: string) => void) {
  const [isAudioMode, setIsAudioMode]   = useState(false);
  const [isRecording, setIsRecording]   = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioUrl, setAudioUrl]         = useState<string | null>(null);
  const [audioVolume, setAudioVolume]   = useState(1);
  const [audioSpeed, setAudioSpeed]     = useState(1);

  const audioRef         = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef   = useRef<Blob[]>([]);
  const prevUrlRef       = useRef<string | null>(null);

  // Revoke old object URLs to prevent memory leaks
  useEffect(() => {
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  const generateAudio = useCallback(async (text: string) => {
    setIsPlayingAudio(true);
    try {
      const ai = getAI();
      const resp = await ai.models.generateContent({
        model: GEMINI_TTS_MODEL,
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
      });

      const b64 = resp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!b64) { setIsPlayingAudio(false); return; }

      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const blob  = new Blob([bytes.buffer], { type: 'audio/wav' });

      // Revoke previous URL
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
      const url = URL.createObjectURL(blob);
      prevUrlRef.current = url;
      setAudioUrl(url);

      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.playbackRate = audioSpeed;
          audioRef.current.volume = audioVolume;
          audioRef.current.play().catch(e => { console.error('Playback failed', e); setIsPlayingAudio(false); });
        }
      }, 60);
    } catch (e) {
      console.error('TTS error', e);
      setIsPlayingAudio(false);
    }
  }, [audioSpeed, audioVolume]);

  const togglePlay = useCallback(() => {
    if (!audioRef.current) return;
    if (isPlayingAudio) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  }, [isPlayingAudio]);

  const cycleSpeed = useCallback(() => {
    const speeds = [1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(audioSpeed) + 1) % speeds.length];
    setAudioSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }, [audioSpeed]);

  const changeVolume = useCallback((vol: number) => {
    setAudioVolume(vol);
    if (audioRef.current) audioRef.current.volume = vol;
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        audioChunksRef.current = [];
        await processAudioBlob(blob);
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      alert('Microphone access is required to use voice input.');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }, [isRecording]);

  const processAudioBlob = async (blob: Blob) => {
    try {
      const ai = getAI();
      const b64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      const resp = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [{
          role: 'user',
          parts: [
            { text: 'Transcribe the following audio exactly. Return ONLY the transcribed text.' },
            { inlineData: { data: b64, mimeType: blob.type || 'audio/webm' } },
          ],
        }],
      });
      const transcribed = resp.text?.trim();
      if (transcribed) onTranscription(transcribed);
    } catch (e) {
      console.error('Transcription error', e);
    }
  };

  return {
    isAudioMode, setIsAudioMode,
    isRecording, isPlayingAudio,
    audioUrl, audioRef,
    audioVolume, audioSpeed,
    generateAudio, togglePlay, cycleSpeed, changeVolume,
    startRecording, stopRecording,
    onAudioEnded: () => setIsPlayingAudio(false),
    onAudioPlay: () => setIsPlayingAudio(true),
    onAudioPause: () => setIsPlayingAudio(false),
  };
}
