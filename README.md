# KAIRO — Multi-Provider AI Chat, Voice & Image Studio Workspace

<p align="center">
  <strong>A production-grade, full-stack AI workspace combining multi-provider real-time LLM streaming, multilingual Indic & global speech synthesis/recognition, AI image creation with full-prompt persistence, and an accessible 8-theme design system.</strong>
</p>

<p align="center">
  <img alt="Python" src="https://img.shields.io/badge/Backend-FastAPI_%7C_Python_3.12%2B-009688?style=flat-square&logo=fastapi&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/Frontend-React_19_%7C_Vite_7-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img alt="Tailwind" src="https://img.shields.io/badge/Styling-Tailwind_CSS_v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="MongoDB" src="https://img.shields.io/badge/Database-MongoDB_Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white" />
  <img alt="Voice" src="https://img.shields.io/badge/Voice-Sarvam_Saaras_v4_%26_Bulbul_v4-8B5CF6?style=flat-square" />
</p>

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [System Architecture](#2-system-architecture)
3. [UI/UX Design System & Theme Architecture](#3-uiux-design-system--theme-architecture)
4. [AI Models Catalog (Chat, Speaking TTS/STT & Image)](#4-ai-models-catalog-chat-speaking-ttsstt--image)
5. [Database Schema & Persistence Design](#5-database-schema--persistence-design)
6. [Technology Stack & Project Structure](#6-technology-stack--project-structure)
7. [API Reference (REST & SSE)](#7-api-reference-rest--sse)
8. [Local Setup & Verification](#8-local-setup--verification)
9. [Future Enhancements](#9-future-enhancements)
10. [Conclusion](#10-conclusion)
11. [References](#11-references)

---

## 1. Introduction

**KAIRO** is an end-to-end, full-stack AI Assistant & Creative Studio built from the ground up with an asynchronous **Python FastAPI** backend, **MongoDB Atlas** cloud persistence, and a responsive **React 19 + Tailwind CSS v4** frontend. Rather than locking users into a single model vendor or plain chat box, KAIRO unifies **frontier reasoning models**, **low-latency Indic & global voice AI**, **AI artwork generation with full-prompt history**, and a **token-driven 8-theme visual interface** inside a clean single-page workspace.

### Core Capabilities & Key Objectives

1. **Multi-Provider AI Orchestration Layer:** Seamlessly routes chat requests across **four independent LLM providers** — **Sarvam AI**, **Groq**, **Google Gemini**, and **OpenRouter** — exposing 12 curated models ordered dynamically by reasoning capability and latency tier.
2. **Real-Time Server-Sent Events (`SSE`) Streaming:** Streams model output token-by-token over persistent `text/event-stream` responses with zero polling overhead, instant user cancellation (`AbortController`), and automatic backend persistence of partial answers upon stream interruption.
3. **Full Multi-Turn Context & Response Regeneration:** Replays complete thread history cleanly across user and assistant turns and provides one-click **Regenerate** functionality that prunes stale assistant replies and streams a fresh response cleanly.
4. **Dedicated Image Studio with Full-Prompt History:** Generates custom artwork across five image models (`GPT Image 2.6 Flare`, `Gemini 3.1 Flash`, `Nano Banana 2.1`, `Grok Imagine Image`, `FLUX.1 Schnell`) with selectable aspect ratios (`1:1`, `16:9`, `9:16`, `4:3`), prompt copying, prompt reuse, and direct PNG download.
5. **Unified Searchable Sidebar History (`Chat` + `Image`):** Stores both text conversations and image sessions in MongoDB Atlas. Image history entries display miniature `128×128` JPEG previews, a truncated opening snippet, and a clear **`Image` indicator badge**, while restoring the **complete un-truncated long prompt** (up to `32,000` characters) when reopened.
6. **Multilingual Neural Speech-to-Text (Voice Input):** Captures browser microphone audio via `MediaRecorder` and transcribes speech cleanly using **Sarvam AI `saaras:v4`** first (with automatic fallback to **Groq `whisper-large-v3-turbo`**), defaulting to automatic language detection while allowing manual **Bengali (`বাংলা`)**, **English**, **Hindi**, and international overrides in Settings.
7. **Studio-Grade Neural Text-to-Speech (Speaking / Read Aloud):** Converts markdown replies into clean spoken text and plays high-clarity audio through **Sarvam Bulbul v4 Flash** (`bulbul:v4-flash` via backend `/api/tts`), cloud neural voices (`ElevenLabs`, `OpenAI`, `Gemini`, `AWS Polly`, `xAI`), or instant offline **Browser Web Speech API**, complete with adjustable playback speed (`0.7x–1.5x`).
8. **8-Preset UI/UX Design Token Theme Engine:** Switches instantaneously across **Apple Bento**, **Glassmorphism**, **Neo-Brutalism**, **Neumorphism**, **Modern SaaS**, **Minimal Luxury**, **OLED Studio**, and **Aurora Slate** using reactive CSS custom properties persisted in `localStorage`.
9. **Theme-Adaptive Brand Identity & Iconography:** Dynamically swaps between light-optimized and dark-optimized KAIRO brand logos (`kairo-logo-dark.png` / `kairo-logo-light.png`) and maintains crisp `>= 4.5:1` WCAG AA contrast across every theme surface.
10. **Animated Typewriter Prompt Showcase (`EmptyState`):** Greets users on new chat sessions with 11 rotating introductory prompts animated via realistic character typing and right-to-left deletion.
11. **Customizable Multilingual Typography & Scaling:** Offers 6 curated font families — including **Hind Siliguri** specifically tuned for crisp **Bengali + English** rendering alongside `Inter`, `Space Grotesk`, `Playfair Display`, and `JetBrains Mono` — paired with `Compact` (`14px`), `Standard` (`16px`), and `Large` (`18px`) scales.
12. **On-Demand 7-Step Interactive Website Tour:** Guides new users through workspace sections, model switching, theming, voice composer, sidebar history, settings, and support using viewport-aware spotlight overlays (`WebsiteTour.jsx`) that trigger strictly on user click.
13. **Serverless Direct Support via EmailJS:** Provides a built-in **Contact Us** modal with topic presets and client-side validation that delivers messages directly to email without storing form submissions in the application database.
14. **Responsive Accessibility & Automated Test Coverage:** Ships with responsive mobile drawer navigation, `Escape`-key dialog dismissal, `prefers-reduced-motion` support, semantic ARIA landmarks, **11 backend `pytest` tests**, **12 frontend `Vitest` UI/SSE tests**, and clean **Ruff** linting.

---

## 2. System Architecture

KAIRO follows a decoupled **Client–API–Service–Database** architecture. Sensitive credentials (`MONGODB_URI`, LLM keys, Sarvam voice keys) remain strictly isolated inside the Python FastAPI server, while the React SPA communicates exclusively through typed JSON endpoints and `SSE` event streams.

### High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend Presentation Layer (React 19 + Vite + Tailwind v4)"]
        UI["Workspace UI (Header, Sidebar, Chat, Image Studio)"]
        Hooks["State Orchestrator (useChatApp.js + localStorage)"]
        Theme["Design Token Engine (8 Themes + Fonts + Logo Sync)"]
        Media["Browser Media (MediaRecorder Mic, Audio Player, Canvas Thumb)"]
        PuterSDK["Puter.js Client SDK (txt2img & Cloud TTS)"]
        EmailSDK["EmailJS Browser SDK (Contact Us Modal)"]
    end

    subgraph Proxy["Dev Proxy / Edge Gateway"]
        ViteProxy["/api/* HTTP & SSE Reverse Proxy"]
    end

    subgraph Backend["FastAPI Application Server (Python 3.12+ / Uvicorn)"]
        HealthR["/api/health & /api/models Routers"]
        ChatR["/api/chat/stream SSE Router"]
        HistoryR["/api/threads/* & /api/images/history Routers"]
        VoiceR["/api/transcribe & /api/tts Routers"]
        LLMSvc["Unified Async AI Client (services/llm.py)"]
        ThreadRepo["ThreadRepository Service (services/threads.py)"]
    end

    subgraph External["Cloud Database & AI Providers"]
        Atlas[("MongoDB Atlas (threads Collection)")]
        Sarvam["Sarvam AI (GLM-5.3, Sarvam 105B, Saaras v4 STT, Bulbul v4 TTS)"]
        Groq["Groq LPU (GPT-OSS, Qwen 3.8, Whisper v3 Turbo)"]
        Gemini["Google Gemini API (Gemini 3.8 Flash, Flash-Lite)"]
        OpenRouter["OpenRouter API (Community Models)"]
    end

    UI --> Hooks
    Hooks --> Theme
    Hooks --> Media
    Hooks --> ViteProxy
    UI --> PuterSDK
    UI --> EmailSDK

    ViteProxy --> HealthR
    ViteProxy --> ChatR
    ViteProxy --> HistoryR
    ViteProxy --> VoiceR

    ChatR --> LLMSvc
    ChatR --> ThreadRepo
    VoiceR --> LLMSvc
    HistoryR --> ThreadRepo
    HealthR --> Atlas

    ThreadRepo --> Atlas
    LLMSvc --> Sarvam
    LLMSvc --> Groq
    LLMSvc --> Gemini
    LLMSvc --> OpenRouter
```

### Key Runtime Pipelines

1. **Real-Time Streaming Chat Flow (`POST /api/chat/stream`):**
   - Frontend submits `{ thread_id, message, provider, model, regenerate }` via `fetch` + `ReadableStream` (`streamChat()` in `frontend/src/api/client.js`).
   - Backend validates provider availability (`resolve_provider_and_model`), persists or rewinds the user turn in MongoDB (`prepare_user_turn`), and opens an `SSE` generator emitting `meta` -> `delta` tokens -> `done`.
   - If a user clicks **Stop Generating** mid-stream, `asyncio.CancelledError` intercepts cleanly on the backend and saves all already-received chunks (`partial`) so no generated text is lost.

2. **Voice Input & Read-Aloud Flow (`/api/transcribe` & `/api/tts`):**
   - **Listening (STT):** `PromptComposer.jsx` records `audio/webm;codecs=opus` (or fallback OGG/MP4), posts `multipart/form-data` up to `25 MB` to `/api/transcribe`, tries **Sarvam `saaras:v4`**, and falls back transparently to **Groq `whisper-large-v3-turbo`** if needed or for non-Indic languages.
   - **Speaking (TTS):** `MessageList.jsx` and `SettingsModal.jsx` strip Markdown syntax (`cleanTextForSpeech`) and call `/api/tts` for Sarvam neural voices (returning raw `audio/mpeg` MP3 streams), or route to Puter cloud neural voices / Browser `window.speechSynthesis`.

3. **Image Generation & Full-Prompt History Flow (`POST /api/images/history`):**
   - `ImageStudio.jsx` generates an image via `puter.ai.txt2img` (`generateImageWithPuter`), creates an offscreen HTML5 Canvas `128×128` JPEG thumbnail (`createImageThumbnail`), displays the card immediately, and persists `{ prompt, src, thumbnail, model, model_label, ratio }` in MongoDB.
   - To safeguard MongoDB's `16 MB` BSON document cap, `ThreadRepository.record_image_generation` tracks accumulated image byte size and automatically rolls over into a fresh linked image history thread once a session approaches `11 MB`.

---

## 3. UI/UX Design System & Theme Architecture

The UI/UX system (documented in [MASTER.md](design-system/my-project/MASTER.md) and implemented in [themes.js](frontend/src/themes.js) and [index.css](frontend/src/index.css)) separates structural components from visual styling using semantic CSS variables applied directly to `:root` (`document.documentElement`).

### 8 Curated Visual Themes

| Theme Name | Theme ID | Mode | Swatches | Aesthetic & Architectural Characteristics |
| :--- | :--- | :--- | :--- | :--- |
| **Apple Bento** *(Default)* | `bento-noir` | Dark | `#09090B` `#18181B` `#FAFAFA` | Minimal Bento cards, `1.25rem` corners, full pill controls, subtle depth shadows |
| **Glassmorphism** | `frosted-glass` | Dark | `#0F172A` `#6366F1` `#EC4899` | Frosted translucent surfaces (`backdrop-filter: blur(20px)`), indigo-magenta radial backdrop |
| **Neo-Brutalism** | `neo-brutalism` | Light | `#FEF08A` `#FFFFFF` `#F43F5E` | Bold pop yellow canvas, sharp `0px` corners, `2px` black borders, `4px` hard offset shadows, `Space Grotesk` |
| **Neumorphism** | `neumorphism` | Light | `#E0E5EC` `#BEC3C9` `#6366F1` | Tactile soft 3D embossed UI (`6px 6px 12px #bec3c9, -6px -6px 12px #ffffff`) |
| **Modern SaaS** | `modern-saas` | Light | `#F8FAFC` `#FFFFFF` `#4F46E5` | Linear / Stripe-inspired crisp white cards with indigo primary accents |
| **Minimal Luxury** | `editorial-ivory` | Light | `#FAF7F2` `#FFFFFF` `#C5A880` | Warm ivory editorial aesthetic, bronze accents (`#A16207`), `Playfair Display` headings |
| **OLED Studio** | `oled-studio` | Dark | `#000000` `#0C0C0C` `#38BDF8` | True `#000000` pure black OLED canvas, electric sky accent, zero drop shadows |
| **Aurora Slate** | `indigo-studio` | Dark | `#0F172A` `#192134` `#8B5CF6` | Deep slate surface, top-right radial glow, studio violet highlights |

### Typography, Layering & Accessibility Standards

- **Font Customization (`FONT_OPTIONS`):** Users can override theme fonts anytime across **Theme Default**, **Inter**, **Hind Siliguri (বাংলা + EN)**, **Space Grotesk**, **Playfair Display**, and **JetBrains Mono**, combined with **Compact (`14px`)**, **Standard (`16px`)**, and **Large (`18px`)** root scales.
- **Z-Index & Responsive Discipline:** Elevated header controls (`z-30`), floating theme listbox (`z-50`), modal overlays (`z-50`), mobile drawer backdrop (`z-30`/`z-40`), and Website Tour spotlight (`z-[60]`) are cleanly layered so popovers never clip behind cards. On narrow mobile viewports (`390px`), header actions compact cleanly with `0px` horizontal overflow.
- **WCAG AA Compliance:** `>= 4.5:1` text contrast across `--text-primary` and `--on-accent`, visible `:focus-visible` focus rings, keyboard `Escape` support, skip-to-content navigation link, and `@media (prefers-reduced-motion: reduce)` animation suppression.

---

## 4. AI Models Catalog (Chat, Speaking TTS/STT & Image)

### 4.1 Speaking Models — Text-to-Speech (Read Aloud / TTS)

KAIRO implements a **3-tier speech synthesis pipeline** (`themes.js` + `puterClient.js` + `llm.py`) ranked from studio neural quality down to offline browser fallback:

| Voice / Model ID | Provider | Engine / Model | Language & Style | Delivery Path |
| :--- | :--- | :--- | :--- | :--- |
| `sarvam:roopa_bn_conversational` *(Default)* | **Sarvam AI** | `bulbul:v4-flash` | **Bengali (`bn-IN`)** · Studio Neural (Roopa) | Backend `/api/tts` -> MP3 |
| `sarvam:arnab_bn_conversation` | **Sarvam AI** | `bulbul:v4-flash` | **Bengali Male (`bn-IN`)** · Studio Neural (Arnab) | Backend `/api/tts` -> MP3 |
| `sarvam:simran_en_conversation` | **Sarvam AI** | `bulbul:v4-flash` | **English (`en-IN`)** · Expressive Neural (Simran) | Backend `/api/tts` -> MP3 |
| `sarvam:shubh_en_narration` | **Sarvam AI** | `bulbul:v4-flash` | **English (`en-IN`)** · Narration Studio Neural (Shubh) | Backend `/api/tts` -> MP3 |
| `sarvam:kabir_hi_conversational` | **Sarvam AI** | `bulbul:v4-flash` | **Hindi (`hi-IN`)** · Studio Neural (Kabir) | Backend `/api/tts` -> MP3 |
| `elevenlabs:bella` | **ElevenLabs** | `eleven_multilingual_v2` | Multilingual · Ultra Expressive Studio (`mp3_44100_128`) | Puter Cloud `txt2speech` |
| `openai:nova` | **OpenAI** | `gpt-4o-mini-tts` | Natural Studio Voice (Nova) | Puter Cloud `txt2speech` |
| `openai:alloy` | **OpenAI** | `gpt-4o-mini-tts` | Balanced Neural Voice (Alloy) | Puter Cloud `txt2speech` |
| `gemini:Puck` | **Google Gemini** | `gemini-3.8-flash-tts` | Fast Multilingual Voice (Puck) | Puter Cloud `txt2speech` |
| `aws-polly:Joanna` | **AWS Polly** | Neural (`en-US`) | Clear Standard Neural (Joanna) | Puter Cloud `txt2speech` |
| `xai:eve` | **xAI Grok Voice** | Conversational (`auto`) | Natural Conversational Voice (Eve) | Puter Cloud `txt2speech` |
| `browser` | **Browser Native** | `window.speechSynthesis` | Instant Offline System Fallback | Browser Web Speech API |

- **Speech Pace & Text Sanitization:** `cleanTextForSpeech()` strips fenced code blocks, markdown links, images, and formatting markers before speaking; `pace` / playback speed is adjustable continuously from `0.7x` to `1.5x` (`0.5x–2.0x` validated on backend).

### 4.2 Listening Models — Speech-to-Text (Voice Input / STT)

| Stage | Provider | Model | Supported Modes / Languages | Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Engine** | **Sarvam AI** | `saaras:v4` | Auto-detect (`unknown`), Bengali (`bn-IN`), English (`en-IN`), Hindi (`hi-IN`) | Default route (`mode: transcribe`) optimized for Indian accents & code-mixed speech |
| **Fallback & Global Engine** | **Groq** | `whisper-large-v3-turbo` | Auto-detect + `bn`, `en`, `hi`, `es`, `fr`, `ar`, `ja` | Automatically activates if Sarvam errors or when non-Indic global languages are selected |

### 4.3 Chat Completion Models (12 Priority-Ranked LLMs)

Defined in [backend/app/config.py](backend/app/config.py) (`MODEL_CATALOG`) and filtered dynamically by configured API keys:

| Priority Tier | Provider | Model ID | Label | Primary Strength |
| :--- | :--- | :--- | :--- | :--- |
| Flagship Reasoning | **Sarvam AI** | `glm5.3` | GLM-5.3 (Sarvam) | Deepest coding, analysis & 1M context window |
| Flagship Multilingual | **Sarvam AI** | `sarvam-105b` | Sarvam 105B | Best Bengali & Indian languages + deep reasoning (128K) |
| High Capability | **Groq** | `openai/gpt-oss-120b` | GPT-OSS 120B (Groq) | 120B open reasoning on ultra-fast Groq LPU |
| Balanced Pro-Speed | **Google Gemini** | `gemini-3.8-flash` | Gemini 3.8 Flash | Strong multimodal & general reasoning |
| Fast Balanced | **Groq** | `qwen/qwen3.8-27b` | Qwen 3.8 27B (Groq) | Crisp coding & direct everyday answers on Groq |
| Natural Dialogue | **Sarvam AI** | `sarvam-105b-conversations` | Sarvam 105B Conversational | Fluid real-time Bengali & multilingual dialogue (`/v1` endpoint) |
| Long-Context Flash | **Sarvam AI** | `deepseekv4.1-flash-1017` | DeepSeek V4.1 Flash (Sarvam) | Efficient reasoning across 1M context |
| Fast Direct | **Sarvam AI** | `gemma4` | Gemma 4 31B (Sarvam) | Low-latency answers with 256K context |
| Lightweight Reasoning | **Groq** | `openai/gpt-oss-20b` | GPT-OSS 20B (Groq) | Quick everyday reasoning on Groq |
| Ultra-Fast | **Sarvam AI** | `glm5.3-flash` | GLM-5.3 Flash (Sarvam) | Speed-focused 1M context responses |
| Ultra-Lite | **Google Gemini** | `gemini-flash-lite-latest` | Gemini Flash-Lite | Lowest-latency quick prompts |
| Community Free | **OpenRouter** | `openrouter/free` | OpenRouter Free | Auto-routed community models fallback |

### 4.4 Image Generation Models (`Image Studio`)

| Provider | Model ID | Display Label | Aspect Ratios Supported |
| :--- | :--- | :--- | :--- |
| **OpenAI (via Puter)** | `gpt-image-2.6-flare` | GPT Image 2.6 Flare (Flagship · OpenAI) | `1:1`, `16:9`, `9:16`, `4:3` |
| **Google (via Puter)** | `gemini-3.1-flash-image` | Gemini 3.1 Flash (High Detail · Google) | `1:1`, `16:9`, `9:16`, `4:3` |
| **Google (via Puter)** | `gemini-nano-banana-2.1` | Nano Banana 2.1 (Balanced · Google) | `1:1`, `16:9`, `9:16`, `4:3` |
| **xAI (via Puter)** | `grok-imagine-image` | Grok Imagine Image (Artistic · xAI) | `1:1`, `16:9`, `9:16`, `4:3` |
| **Cloudflare (via Puter)** | `@cf/black-forest-labs/flux-1-schnell` | FLUX.1 Schnell (Fast Draft · Cloudflare) | Default `1:1` fast draft |

---

## 5. Database Schema & Persistence Design

All persistent state lives inside a single indexed **MongoDB Atlas** collection named **`threads`** (configured via `MONGODB_DB_NAME`, defaulting to `my_project_chat`):

- **Indexes Created on Startup (`app/db.py`):**
  - `thread_id` (`unique: true`) — fast direct thread retrieval, update, and deletion.
  - `updated_at` (`DESCENDING`) — chronological sorting of sidebar history.

- **Unified Polymorphic Document Structure (`kind: "chat" | "image"`):**

```json
{
  "thread_id": "a1b2c3d4e5f6...",
  "kind": "chat | image",
  "title": "Derived concise opening snippet (max 54 chars)…",
  "preview_image": "data:image/jpeg;base64,... (only on image threads)",
  "created_at": "2026-11-28T15:30:00Z",
  "updated_at": "2026-11-28T15:35:00Z",
  "messages": [
    {
      "id": "uuid_hex",
      "role": "user | assistant",
      "content": "Full prompt or markdown assistant reply",
      "provider": "sarvam | groq | gemini | openrouter",
      "model": "glm5.3",
      "created_at": "2026-11-28T15:30:00Z"
    }
  ],
  "images": [
    {
      "id": "uuid_hex",
      "prompt": "Complete untruncated prompt (up to 32,000 chars)",
      "src": "data:image/png;base64,... or image URL",
      "thumbnail": "data:image/jpeg;base64,... (128x128 preview)",
      "model": "gpt-image-2.6-flare",
      "model_label": "GPT Image 2.6 Flare (Flagship · OpenAI)",
      "ratio": "16:9",
      "created_at": "2026-11-28T15:35:00Z"
    }
  ]
}
```

- **Full-Text History Search (`GET /api/threads?q=...`):** Executes a case-insensitive `$or` regex search across `title`, `images.prompt`, and `messages.content`, ensuring keywords at the very end of long Image Studio prompts remain searchable.

---

## 6. Technology Stack & Project Structure

### Technology Summary

- **Backend:** Python `>=3.12`, FastAPI `>=0.115`, Uvicorn, `httpx` (async streaming HTTP), PyMongo Async (`>=4.11`), Pydantic Settings V2, `python-multipart`, `pytest`, `pytest-asyncio`, `ruff`, `uv`.
- **Frontend:** React 19, Vite 7, Tailwind CSS v4, Lucide Icons, `react-markdown`, `remark-gfm`, `rehype-highlight` (`highlight.js`), `@heyputer/puter.js`, `@emailjs/browser`, `Vitest`, `@testing-library/react`, `jsdom`.

### Repository Layout

```text
My Project/
├── .gitignore                        # Excludes .env, .env.*, .venv, node_modules, dist, .playwright-mcp
├── README.md                         # Project documentation (this file)
├── design-system/
│   └── my-project/MASTER.md          # 8-theme design specification & contrast checklist
├── backend/
│   ├── .env.example                  # Template for MongoDB Atlas & AI provider keys
│   ├── pyproject.toml                # Python dependencies, pytest asyncio & ruff rules
│   ├── uv.lock                       # Reproducible backend lockfile
│   ├── app/
│   │   ├── main.py                   # FastAPI lifespan, CORS & router wiring
│   │   ├── config.py                 # Pydantic Settings & priority-ordered MODEL_CATALOG
│   │   ├── db.py                     # AsyncMongoClient manager & MongoDB Atlas indexing
│   │   ├── schemas.py                # Request/Response Pydantic schemas (chat, image, voice)
│   │   ├── routers/
│   │   │   ├── health.py             # GET /api/health
│   │   │   ├── models.py             # GET /api/models
│   │   │   └── chat.py               # /api/threads, /api/chat/stream, /api/transcribe, /api/tts, /api/images/history
│   │   └── services/
│   │       ├── llm.py                # Unified SSE streaming, STT fallback & Bulbul TTS client
│   │       └── threads.py            # ThreadRepository CRUD, search & 11 MB image rollover guard
│   └── tests/
│       ├── conftest.py               # In-memory FakeMongoCollection & FastAPI test fixtures
│       ├── test_health_and_models.py # Health, key filtering & priority model ordering tests
│       └── test_threads_and_chat.py  # SSE streaming, regenerate, STT/TTS & image history tests
└── frontend/
    ├── .env.example                  # Template for EmailJS configuration
    ├── index.html                    # Google Fonts preload & KAIRO favicon
    ├── package.json                  # React/Vite scripts & dependencies
    ├── vite.config.js                # Dev server :5173, /api proxy to :8000 & Vitest config
    ├── public/kairo-favicon.png      # Browser tab icon
    └── src/
        ├── App.jsx                   # Root layout wiring Sidebar, Header, Chat, Image Studio & Modals
        ├── main.jsx                  # ReactDOM root mount
        ├── index.css                 # Theme CSS custom properties, typography & markdown styling
        ├── themes.js                 # 8 themes, 6 fonts, 3 font scales, 12 TTS voices, 8 STT langs, 5 image models
        ├── api/
        │   ├── client.js             # REST helpers, SSE parser & audio upload client
        │   ├── puterClient.js        # Puter txt2img, canvas thumbnailing & 3-tier TTS playback
        │   └── contact.js            # EmailJS delivery adapter
        ├── hooks/
        │   └── useChatApp.js         # Central state, persistence, streaming & image gallery logic
        ├── components/
        │   ├── Header.jsx            # Top navigation, section tabs, model picker & controls
        │   ├── Sidebar.jsx           # Searchable Chat & Image history sidebar with previews & badges
        │   ├── EmptyState.jsx        # Animated typewriter welcome prompts & adaptive logo
        │   ├── MessageList.jsx       # User/assistant message thread, Copy/Listen/Regenerate actions
        │   ├── MarkdownContent.jsx   # GFM markdown renderer + syntax-highlighted code blocks + copy button
        │   ├── PromptComposer.jsx    # Auto-resizing input, mic recording & stop streaming button
        │   ├── ImageStudio.jsx       # Prompt-to-image studio, full prompt viewer, copy/reuse/download
        │   ├── SettingsModal.jsx     # Appearance & Models/Voice configuration dialog
        │   ├── ContactModal.jsx      # Validated support form powered by EmailJS
        │   ├── ThemePicker.jsx       # Floating 8-theme dropdown selector
        │   ├── KairoLogo.jsx         # Dark/Light theme-reactive KAIRO emblem
        │   └── WebsiteTour.jsx       # 7-step interactive spotlight tour
        └── test/
            ├── setup.js              # Testing-library setup
            ├── client.test.js        # SSE parser & API client unit tests
            └── App.test.jsx          # End-to-end UI, theme, EmailJS, mic, tour & image history tests
```

---

## 7. API Reference (REST & SSE)

| Method | Endpoint | Purpose | Request / Key Fields |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Service status, DB connectivity & active keys | Returns `{ status, database, configured_providers }` |
| `GET` | `/api/models` | List priority-ordered models filtered by keys | Returns `ModelInfoOut[]` (`is_default`, `description`) |
| `GET` | `/api/threads` | List/search Chat & Image history (`?q=...`) | Optional query `q` matching title, messages, or image prompts |
| `GET` | `/api/threads/{id}` | Fetch full thread messages or saved image gallery | Returns `ThreadDetail` (`messages` + `images`) |
| `PATCH` | `/api/threads/{id}` | Rename any saved chat or image history thread | JSON `{ title }` |
| `DELETE` | `/api/threads/{id}` | Permanently delete a thread | HTTP `204 No Content` |
| `POST` | `/api/chat/stream` | Persist user turn & stream LLM reply via SSE | JSON `{ thread_id?, message, provider?, model?, regenerate }` |
| `POST` | `/api/transcribe` | Transcribe voice audio (`max 25 MB`) | `multipart/form-data` (`file`, optional `language`) |
| `POST` | `/api/tts` | Synthesize Sarvam Bulbul v4 MP3 speech | JSON `{ text, voice_id, rate }` -> `audio/mpeg` |
| `POST` | `/api/images/history` | Save generated image & full prompt to Atlas | JSON `{ thread_id?, prompt, src, thumbnail?, model, model_label, ratio }` |

---

## 8. Local Setup & Verification

### Environment Variables

1. Copy `backend/.env.example` -> `backend/.env` and supply your **MongoDB Atlas URI** and AI API keys (`SARVAM_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`).
2. Copy `frontend/.env.example` -> `frontend/.env.local` and supply your **EmailJS** public config (`VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, `VITE_EMAILJS_PUBLIC_KEY`).

> **Security Note:** Real `.env` and `.env.local` files are excluded via `.gitignore` and never committed to source control.

### Running Locally

```bash
# 1. Backend (port 8000)
cd backend
uv sync --extra dev
uv run uvicorn app.main:app --reload --port 8000

# 2. Frontend (port 5173, proxies /api -> http://127.0.0.1:8000)
cd frontend
npm install
npm run dev
```

### Automated Quality Checks

```bash
# Backend lint & test suite (11 tests)
cd backend
uv run ruff check app tests
uv run pytest -v

# Frontend test suite (12 tests across 2 files) & production build
cd frontend
npm test
npm run build
```

---

## 9. Future Enhancements

KAIRO's modular architecture allows clean incremental expansion across several upcoming milestones:

1. **AI Video Studio (`Text-to-Video` & `Image-to-Video`):** Introduce a dedicated **Video** workspace tab backed either by Puter `txt2vid` or external Video APIs (Google Veo, Runway, Kling), an asynchronous background job queue (`start -> poll status -> fetch media`), and external object storage (Cloudflare R2 / S3 / GridFS) so large `.mp4` files stay outside MongoDB's `16 MB` document limit while Video history links cleanly in the sidebar.
2. **Multimodal Chat & Document RAG Upload:** Support PDF/image file attachments inside `PromptComposer` with vector indexing (`Atlas Vector Search`) so users can ask questions grounded in private documents.
3. **Real-Time Conversational Voice Mode:** Pair continuous VAD (Voice Activity Detection) with automatic streaming TTS playback for hands-free spoken conversations.
4. **User Authentication & Multi-Tenant Workspaces:** Add JWT / OAuth user accounts so each user has isolated private chat & image histories, customizable system prompts, and personal usage quotas.
5. **Cloud Production Deployment Pipeline:** Finalize cross-origin TTS routing (`VITE_API_BASE_URL` alignment), backend `requirements.txt` / container packaging for **Render / Railway**, and automated **Vercel** frontend deployments via GitHub CI/CD.

---

## 10. Conclusion

**KAIRO** demonstrates how a clean separation between an asynchronous **Python FastAPI** intelligence backend, **MongoDB Atlas** persistence, and a token-driven **React 19** frontend produces a cohesive, fast, and visually refined AI workspace. By uniting multi-provider LLM streaming, specialized **Sarvam AI** Indic speech recognition/synthesis (`saaras:v4` & `bulbul:v4-flash`) alongside global models (`Whisper v3 Turbo`, `ElevenLabs`, `OpenAI`, `Gemini`, `Groq`), full-prompt **Image Studio** persistence, and 8 customizable accessible themes, the project serves as both a practical everyday AI assistant and an extensible foundation for next-generation multimodal workflows.

---

## 11. References

1. **FastAPI Documentation:** https://fastapi.tiangolo.com/
2. **PyMongo Async Driver & MongoDB Atlas:** https://www.mongodb.com/docs/languages/python/pymongo-driver/current/
3. **React 19 Official Documentation:** https://react.dev/
4. **Vite Build Tool & Proxy Guide:** https://vite.dev/guide/
5. **Tailwind CSS v4 Documentation:** https://tailwindcss.com/docs
6. **Sarvam AI Developer Docs (LLMs, Saaras STT, Bulbul TTS):** https://docs.sarvam.ai/api-reference-docs/introduction
7. **Groq Cloud API Documentation (LPU Inference & Whisper):** https://console.groq.com/docs/overview
8. **Google Gemini API Documentation:** https://ai.google.dev/gemini-api/docs
9. **OpenRouter API Reference:** https://openrouter.ai/docs/quick-start
10. **Puter.js AI SDK Documentation (`txt2img` & `txt2speech`):** https://docs.puter.com/AI/
11. **EmailJS Browser SDK Documentation:** https://www.emailjs.com/docs/sdk/installation/
12. **React Markdown & Remark GFM:** https://github.com/remarkjs/react-markdown
13. **Lucide React Icon Library:** https://lucide.dev/guide/packages/lucide-react
14. **Mermaid Diagramming Syntax (GitHub Flavored):** https://mermaid.js.org/
