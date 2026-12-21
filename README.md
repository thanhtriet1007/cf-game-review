# CF Game Review ♟️⚡

> **Chess.com-style post-AC AI Game Review for Codeforces — 100% local & private via Ollama / LM Studio.**

Zero hints while you solve. After you get **Accepted (`OK`)** (outside active contests), unlock a Chess.com-inspired **Game Review** of your entire submission journey (`WA` / `TLE` → `AC`) and a block-by-block move classification of your AC solution.

---

## Core Principles

1. **Strict Zero-Hint & Fair-Play First**
   - Never injects hints, spoilers, or AI controls on unsolved problems or non-AC submissions.
   - Only unlocks on verified **`Accepted` (`OK`)** submissions.
   - Automatically locks during active Codeforces contests (`CODING` / `PENDING_SYSTEM_TEST` / `SYSTEM_TEST`) to strictly respect Codeforces fair-play rules.
2. **100% Local AI Engine (Offline & Free)**
   - Runs directly against your local **Ollama**, **LM Studio**, or any OpenAI-compatible local server (`http://localhost:...`).
   - No cloud API keys, no external servers, no telemetry.
3. **Hybrid "Local Stockfish" Pipeline**
   - Pairs a **deterministic Static CP Analyzer** (Anti-Hack Radar for `unordered_map` without custom hash, slow I/O, shift UB, `rand()`, tight TL/ML, template stripping) with your **Local LLM** for deep algorithmic review and zero hallucinated line numbers.
4. **Bilingual (Vietnamese / English)**
   - Full UI and AI Coach commentary switchable between `VI` and `EN` in Settings.

---

## Chess.com → Codeforces Move Classifications

| Badge | Label | Meaning in Competitive Programming |
|---|---|---|
| `!!` | **Brilliant** | Unexpected insight, sharp math/invariant reduction, bitset/XOR trick, or major complexity breakthrough |
| `!` | **Great** | Pivotal turning point / key DP transition / tight invariant solving the core bottleneck |
| `★` | **Best** | Optimal complexity, clean idiomatic CP implementation |
| `📖` | **Book** | Standard textbook CP template/pattern (DSU, Fenwick, Dijkstra, Sieve, Binary Search on Answer) |
| `✓` | **Good** | Solid and readable with minor room to polish |
| `?!` | **Inaccuracy** | Suboptimal constant factor or extra log (`std::map` where sort + two pointers works, `endl` in loop) |
| `?` | **Mistake** | Overkill DS or fragile edge handling / tight TL-ML margin |
| `✕` | **Miss** | Missed a drastically simpler/cleaner mathematical or greedy solution |
| `??` | **Blunder (Hackable AC)** | Serious latent flaw or Codeforces hack vector that survived weak tests (`unordered_map` without custom hash, 1-mod rolling hash, UB, worst-case $O(N^2)$) |

---

## Planned Tech Stack

- **Extension Framework**: [WXT](https://wxt.dev) (Chrome / Edge / Brave Manifest V3, Shadow DOM content UI)
- **UI**: React + TypeScript + Tailwind CSS (Chess.com-inspired dark theme)
- **Local AI**: Ollama (`/api/chat`, `/api/tags`) & LM Studio (`/v1/chat/completions`, `/v1/models`)
- **Validation & Diffing**: Zod + `diff`
- **Local Persistence**: IndexedDB (reviews, submission journeys, personal insights) + `chrome.storage.local` (settings)
- **Testing**: Vitest

---

## Documentation

- [Architecture & System Design](./docs/ARCHITECTURE.md)
- [Implementation Roadmap](./docs/PLAN.md)
