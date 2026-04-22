# 🗳️ Civic Guide — AI-Powered Election Education Platform

> **Promptwars 2026 Entry** — An interactive, AI-driven civic education platform that walks users through the entire election process step by step.

[![Deploy to GitHub Pages](https://github.com/YOUR_USERNAME/YOUR_REPO/actions/workflows/deploy.yml/badge.svg)](https://github.com/YOUR_USERNAME/YOUR_REPO/actions/workflows/deploy.yml)

---

## ✨ Features

| Feature | Description |
|---|---|
| 🤖 **AI Chat** | Powered by Gemini 2.5 Flash — explains every stage of the election process |
| 🎙️ **Voice Input (STT)** | Modern recording modal with live waveform visualizer and editable transcript |
| 🔊 **Voice Output (TTS)** | Full audio player with waveform, seek bar, 5 voice options, speed & volume control |
| 🗺️ **Interactive Map** | Color-coded regional turnout map — click any region for detailed stats |
| 📚 **Civic Glossary** | 15+ searchable civic terms with definitions, linked in-chat |
| 🏆 **Gamification** | XP system, level badges, quiz streaks, confetti on stage unlock |
| 🌙 **Dark / Light Mode** | Full theme toggle with smooth transitions |
| ♿ **Accessible** | ARIA labels, keyboard navigation, Escape to close all modals |

---

## 🚀 Quick Start (Local)

### 1. Clone
```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
```

### 2. Install
```bash
npm install
```

### 3. Set your API key
```bash
cp .env.example .env.local
# Edit .env.local and add your Gemini API key:
# GEMINI_API_KEY=your_key_here
```
Get a free key at [aistudio.google.com](https://aistudio.google.com/apikey).

### 4. Run
```bash
npm run dev
# Open http://localhost:3000
```

---

## 🌐 Deploy to GitHub Pages

This repo auto-deploys via **GitHub Actions** on every push to `main`.

### One-time setup:
1. Go to **Settings → Secrets → Actions** in your GitHub repo
2. Add a secret: `GEMINI_API_KEY` = your Gemini key
3. Go to **Settings → Pages** and set **Source** to `GitHub Actions`
4. Push to `main` — the site deploys automatically ✅

Live URL will be: `https://YOUR_USERNAME.github.io/YOUR_REPO/`

---

## 🛠 Tech Stack

- **React 19** + **TypeScript** + **Vite 6**
- **Google Gemini 2.5 Flash** (chat + TTS + STT)
- **Motion (Framer)** for animations
- **Tailwind CSS v4**
- **Lucide React** icons
- **Web Audio API** for mic visualizer

---

## 📁 Project Structure

```
src/
├── App.tsx                  # Main app shell + state
├── types.ts                 # All types, constants, stage & dictionary data
├── index.css                # Global styles + design tokens
└── components/
    ├── Sidebar.tsx          # Slide menu (roadmap, map, knowledge base, actions)
    ├── InteractiveMap.tsx   # Color-coded regional voter turnout map
    ├── TTSPlayer.tsx        # Modern audio player with waveform
    ├── STTModal.tsx         # Voice recording modal with live mic visualizer
    └── Feedback.tsx         # XPBar, Confetti, StageToast
```

---

## 🔑 Environment Variables

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | ✅ Yes | Your Google Gemini API key |
| `VITE_BASE_URL` | Auto (CI) | Set automatically in GitHub Actions |

---

## 📄 License

Apache 2.0 — see [LICENSE](./LICENSE)
