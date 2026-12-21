# Implementation Plan — CF Game Review

## Milestones & Phases

### Phase 1 — Extension Foundation & Local Engine Setup
- [x] Initialize WXT + React + TypeScript + Tailwind CSS + Vitest project
- [x] Configure Manifest V3 permissions (`codeforces.com`, `http://localhost/*`, `http://127.0.0.1/*`, `storage`)
- [x] Set up shared TypeScript types & Zod schemas (`src/types/`)
- [x] Implement bilingual i18n dictionary (`vi` / `en`) and typed settings storage
- [x] Build Popup & Settings UI:
  - Provider selector (Ollama / LM Studio / Custom OpenAI-compatible)
  - Auto-discover local models + live connection test
  - Ollama CORS (`403`) diagnostics & Windows PowerShell setup helper
  - Recommended local model presets by RAM/VRAM tier

### Phase 2 — Fair-Play Guard & Codeforces Match Collector
- [x] Implement `FairPlayGuard` (Strict `OK` verdict check, user ownership check, active contest lock via `contest.list`)
- [x] Build Codeforces DOM extractors (Submission page, Problem statement & TL/ML)
- [x] Build Submission Journey Collector (`contest.status` / `user.status`, milestone selector, throttled same-origin source fetcher, unified diffs)
- [x] Set up IndexedDB cache layer (`reviews`, `submissionSources`, `problems`)
- [x] Unit tests for Fair-Play rules & DOM parsers

### Phase 3 — Deterministic Static CP Analyzer ("Anti-Hack Radar")
- [x] Build CP template stripper (preserves exact original line numbers)
- [x] Build multi-language code block segmenter (C++, Python, Java, Rust)
- [x] Implement Anti-Hack & CP quality rules (`unordered_map` hash, `rand()`, slow I/O, `endl`, `1 << k`, float `pow`, single-mod hash, tight TL/ML, Python recursion limit)
- [x] Compute baseline Submission Journey eval scores
- [x] Comprehensive Vitest unit test suite for all static detectors

### Phase 4 — Local AI Engine & Calibration Pipeline
- [x] Implement Background Service Worker LLM router with stage progress streaming
- [x] Implement Ollama, LM Studio, and Custom OpenAI-compatible adapters
- [x] Author compact bilingual (`vi` / `en`) system & user prompts tuned for 3B–32B local models
- [x] Implement `<think>` stripper, JSON extractor, and Zod validator/repairer
- [x] Implement deterministic Accuracy Score (0–100%) and Performance Rating calibrator
- [x] Unit tests for parser resilience & scoring calibration

### Phase 5 — Chess.com-Inspired Game Review UI
- [x] Inject Shadow DOM trigger button on verified AC submission pages (and cached score badges on My Submissions pages)
- [x] Build **Game Review Overlay**:
  - Header summary: Accuracy Gauge, Performance Rating badge, Move classification counts
  - Interactive **Eval Graph** (SVG submission journey timeline with clickable attempt diffs)
  - **Split-Pane Code Replay**: code viewer with inline gutter badges + clickable move blocks
  - **AI Coach Card**: concise commentary, **Show Best Line** diff comparison, **Anti-Hack Radar** warnings
  - Keyboard stepping (`←` / `→`), `Key Moments Only` toggle, language switch (`VI`/`EN`), Re-analyze, Export Markdown

### Phase 6 — Personal Insights Dashboard & Verification
- [x] Build **Insights Dashboard** in Extension Options page:
  - Average Accuracy, Performance Rating & 1-Shot Clean AC KPIs
  - Move distribution bar (`!!`, `!`, `★`, `📖`, `✓`, `?!`, `?`, `✕`, `??`)
  - Recurring habits / blunder tracker
  - Accuracy breakdown by Codeforces tag (`dp`, `graphs`, `greedy`, `math`, etc.)
  - Searchable match review history with in-dashboard Game Review replay
- [x] Run full Vitest suite, TypeScript check, and `wxt build`
- [x] Live Local AI (Ollama `qwen2.5-coder:7b`) smoke test
