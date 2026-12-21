# Architecture — CF Game Review

## Overview

**CF Game Review** is a Manifest V3 browser extension for Codeforces that delivers a Chess.com-style post-game review experience using a **Hybrid Local Engine**:

1. **Fair-Play Guard** — Strictly gates all functionality to verified `Accepted` (`OK`) submissions outside active contests.
2. **Codeforces Match Context Collector** — Gathers problem metadata, constraints, final AC code, and a polite, capped submission journey (`WA`/`TLE` → `AC`) with compact diffs.
3. **Deterministic Static CP Analyzer** — Segments code blocks with exact line anchors, strips unused CP macro boilerplate while preserving line numbers, and runs zero-hallucination Codeforces Anti-Hack detectors.
4. **Local LLM Orchestrator (Background Service Worker)** — Talks to Ollama / LM Studio over localhost, handles reasoning tags (`<think>...</think>`), validates structured JSON via Zod, and streams stage progress back to the Shadow DOM UI.
5. **Calibration & Storage Layer** — Computes deterministic Accuracy % and Estimated Performance Rating, persists match reviews in IndexedDB, and aggregates Personal Insights.

---

## High-Level Data Flow

```mermaid
flowchart LR
    DOM["Codeforces DOM"] --> Guard["Fair-Play Guard"]
    Guard --> Collector["Journey & Diff Collector"]
    Collector --> Static["Static CP Analyzer\n(Anti-Hack Radar)"]
    Static --> SW["MV3 Service Worker\n(Prompt & Context Budget)"]
    SW --> LocalLLM["Ollama / LM Studio\n(localhost)"]
    LocalLLM --> Parser["Think Stripper + Zod Parser"]
    Parser --> Calibrator["Accuracy & Rating Engine"]
    Calibrator --> IDB[("IndexedDB")]
    Calibrator --> UI["Shadow DOM Game Review UI"]
```

---

## Module Breakdown

### 1. `src/core/fairplay/`
- Verifies logged-in user handle from Codeforces page header.
- Ensures submission verdict is strictly `OK` (`Accepted`), rejecting `PRETESTS_PASSED`, `WRONG_ANSWER`, `TIME_LIMIT_EXCEEDED`, `HACKED`, `TESTING`, etc.
- Queries Codeforces `contest.list` (5-minute local cache) and blocks review whenever contest phase is `CODING`, `PENDING_SYSTEM_TEST`, or `SYSTEM_TEST`.
- Guarantees **zero UI injection** on unsolved problem statements.

### 2. `src/core/codeforces/`
- **Submission DOM Parser**: Extracts `contestId`, `submissionId`, `problemIndex`, `handle`, `language`, `verdict`, `runtimeMs`, `memoryKb`, `sourceCode`.
- **Problem Context Fetcher**: Retrieves problem statement, TL/ML constraints, rating, and tags via CF API + same-origin HTML parsing (cached in IndexedDB).
- **Journey Builder**: Calls `contest.status?contestId={id}&handle={handle}` (with `user.status` fallback), selects up to 6 key chronological milestones ending in AC, politely fetches prior source code (450ms delay + cache), and computes unified diffs between consecutive attempts.

### 3. `src/core/analyzer/`
- **Template Stripper**: Detects and collapses common unused C++ CP templates (`#define`, `pbds`, debug macros, typedefs) before sending to the local LLM while keeping exact 1-based line numbers for every remaining line.
- **Block Segmenter**: Identifies logical code blocks (I/O, helpers/DS, core solve, edge cases) with `[startLine, endLine]` boundaries.
- **Anti-Hack Radar (Deterministic Rules)**:
  - `CF_UNORDERED_MAP_NO_HASH` → Blunder (`??`)
  - `CF_WEAK_RAND` → Mistake (`?`)
  - `CF_SLOW_IO` / `CF_ENDL_IN_LOOP` → Inaccuracy (`?!`)
  - `CF_INT_SHIFT_UB` → Blunder/Mistake
  - `CF_FLOAT_POW_INT` → Mistake (`?`)
  - `CF_TIGHT_TL_ML` (>70% limit) → Mistake / Inaccuracy
  - `CF_PY_RECURSION_LIMIT` → Mistake (`?`)

### 4. `src/core/llm/`
- Runs exclusively in the **Background Service Worker** to avoid HTTPS→HTTP mixed-content issues on `https://codeforces.com`.
- Supports:
  - **Ollama** (`http://localhost:11434`): `/api/tags` + `/api/chat` (structured JSON `format`)
  - **LM Studio** (`http://localhost:1234`): `/v1/models` + `/v1/chat/completions`
  - **Custom OpenAI-Compatible** endpoint
- Resilient response pipeline:
  1. Extract and preserve optional `<think>...</think>` trace (for DeepSeek-R1, QwQ, Qwen3).
  2. Parse JSON (tolerating fenced code blocks).
  3. Validate with Zod schema and apply graceful defaults for missing non-critical fields.
- Built-in diagnostics for Ollama `403` CORS (`OLLAMA_ORIGINS=chrome-extension://*`).

### 5. `src/core/scoring/`
- **Move Weights**: Calibrated scoring per move classification (`brilliant`, `great`, `best`, `book`, `good`, `inaccuracy`, `mistake`, `miss`, `blunder`).
- **Accuracy (0–100%)**: Deterministic weighted score adjusted by static anti-hack flags and runtime/memory safety margin.
- **Estimated Performance Rating**: Calibrated from Codeforces problem rating + Accuracy + clean solve factor, mapped to CF title tiers.

### 6. `src/ui/` & `src/entrypoints/`
- Mounted into a **Shadow DOM** root on `codeforces.com` to guarantee full style isolation.
- Components:
  - `ReviewTriggerBanner` (AC submission page) & `StatusReviewPill` (My Submissions page)
  - `GameReviewOverlay` (top summary bar, Eval Graph, Split-Pane Code Replay, Coach Card, Best Line Diff, Anti-Hack Radar, `←`/`→` keyboard navigation, Markdown export)
  - `Popup` (engine health check, quick settings, recent reviews)
  - `Options / Insights` (provider setup, CORS helper, bilingual toggle, Accuracy trends, tag stats, recurring habits)
