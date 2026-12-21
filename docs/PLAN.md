# Implementation Plan — CF Game Review

## Milestones & Phases

### Phase 1 — Extension Foundation & Local Engine Setup
- [ ] Initialize WXT + React + TypeScript + Tailwind CSS + Vitest project
- [ ] Configure Manifest V3 permissions (`codeforces.com`, `http://localhost/*`, `http://127.0.0.1/*`, `storage`)
- [ ] Set up shared TypeScript types & Zod schemas (`src/types/`)
- [ ] Implement bilingual i18n dictionary (`vi` / `en`) and typed settings storage
- [ ] Build Popup & Settings UI:
  - Provider selector (Ollama / LM Studio / Custom OpenAI-compatible)
  - Auto-discover local models + live connection test
  - Ollama CORS (`403`) diagnostics & Windows/macOS/Linux setup helper
  - Recommended local model presets by RAM/VRAM tier

### Phase 2 — Fair-Play Guard & Codeforces Match Collector
- [ ] Implement `FairPlayGuard` (Strict `OK` verdict check, user ownership check, active contest lock via `contest.list`)
- [ ] Build Codeforces DOM extractors (Submission page, Problem statement & TL/ML)
- [ ] Build Submission Journey Collector (`contest.status` / `user.status`, 6-milestone selector, throttled same-origin source fetcher, unified diffs)
- [ ] Set up IndexedDB cache layer (`reviews`, `submissions`, `problems`)
- [ ] Unit tests for Fair-Play rules & DOM parsers

### Phase 3 — Deterministic Static CP Analyzer ("Anti-Hack Radar")
- [ ] Build CP template stripper (preserves exact original line numbers)
- [ ] Build multi-language code block segmenter (C++, Python, Java, Rust)
- [ ] Implement Anti-Hack & CP quality rules (`unordered_map` hash, `rand()`, slow I/O, `endl`, `1 << k`, float `pow`, tight TL/ML, Python recursion limit)
- [ ] Compute baseline Submission Journey eval scores
- [ ] Comprehensive Vitest unit test suite for all static detectors

### Phase 4 — Local AI Engine & Calibration Pipeline
- [ ] Implement Background Service Worker LLM router with stage progress streaming
- [ ] Implement Ollama, LM Studio, and Custom OpenAI-compatible adapters
- [ ] Author compact bilingual (`vi` / `en`) system & user prompts tuned for 7B–32B local models
- [ ] Implement `<think>` stripper, JSON extractor, and Zod validator/repairer
- [ ] Implement deterministic Accuracy Score (0–100%) and Performance Rating calibrator
- [ ] Unit tests for parser resilience & scoring calibration

### Phase 5 — Chess.com-Inspired Game Review UI
- [ ] Inject Shadow DOM trigger button on verified AC submission pages (and status pills on My Submissions pages)
- [ ] Build **Game Review Overlay**:
  - Header summary: Accuracy Gauge, Performance Rating badge, Move classification counts
  - Interactive **Eval Graph** (SVG submission journey timeline with clickable attempt diffs)
  - **Split-Pane Code Replay**: syntax-highlighted code with inline gutter badges + clickable move blocks
  - **AI Coach Card**: concise commentary, **Show Best Line** diff comparison, **Anti-Hack Radar** warnings
  - Keyboard stepping (`←` / `→`), `Key Moments Only` toggle, language switch (`VI`/`EN`), Re-analyze, Export Markdown

### Phase 6 — Personal Insights Dashboard & Verification
- [ ] Build **Insights Dashboard** in Extension Options page:
  - Average Accuracy trend chart & total reviewed matches
  - Move distribution bar (`!!`, `!`, `★`, `📖`, `✓`, `?!`, `?`, `✕`, `??`)
  - Recurring habits / blunder tracker
  - Accuracy breakdown by Codeforces tag (`dp`, `graphs`, `greedy`, `math`, etc.)
  - Searchable match review history
- [ ] Run full Vitest suite, TypeScript check, and `wxt build`
- [ ] End-to-end verification on real Codeforces AC submissions with local Ollama / LM Studio
