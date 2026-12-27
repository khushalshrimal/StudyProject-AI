# Studyproject AI — Learn. Practice. Progress.

An AI-powered student productivity and learning workspace featuring a centralized, provider-independent **Notes Engine** that produces structured, exam-oriented Hinglish study notes.

## Architecture

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Lucide React + Mermaid + DOMPurify
- **Backend**: Express + TypeScript (`tsx`) + Node built-in SQLite (`node:sqlite`)
- **Security**:
  - User API keys are encrypted server-side with **AES-256-GCM** (`server/crypto.ts`).
  - API keys are never stored in `localStorage`/`sessionStorage`, never logged, and never returned in full to the frontend.
  - All AI requests run server-side with timeouts, URL validation, and rate limiting.

## Supported AI Providers (BYOK)

1. **Google Gemini** (`gemini-2.5-flash`, `gemini-2.5-pro`)
2. **Anthropic Claude** (`claude-sonnet-4-20250514`, `claude-3-7-sonnet-20250219`)
3. **NVIDIA NIM** (`meta/llama-3.3-70b-instruct`, `deepseek-ai/deepseek-r1`)
4. **OpenAI** (`gpt-4o-mini`, `gpt-4o`)
5. **Custom OpenAI-Compatible API** (OpenRouter, Groq, Together, Ollama, etc.)

## Setup & Running Locally

1. Copy `.env.example` to `.env` and set a strong `ENCRYPTION_SECRET`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start both the Express backend (`:3001`) and Vite frontend (`:5173`):
   ```bash
   npm run dev
   ```
4. Open `http://localhost:5173`, go to **Settings**, select your AI provider, enter your API key, test the connection, and start generating notes in **HTML Notes Generator**.
