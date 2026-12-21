# CF Game Review ♟️⚡

> **Chess.com-style post-AC AI Game Review for Codeforces — 100% local & private via Ollama / LM Studio.**

Zero hints while you solve. Once you get **Accepted (`OK`)** outside active contests, unlock a Chess.com-inspired **Game Review** of your full submission journey (`WA` / `TLE` → `AC`) and a block-by-block move classification of your AC solution.

---

## Core Principles

1. **Strict Zero-Hint & Fair-Play First**
   - Never injects hints, spoilers, or AI controls on problem statements or non-AC (`WA` / `TLE` / `RE`) submissions.
   - Only unlocks on verified **`Accepted` (`OK`)** submissions belonging to the logged-in user.
   - Automatically locks during active Codeforces contests (`CODING` / `PENDING_SYSTEM_TEST` / `SYSTEM_TEST`) and `Pretests passed` to strictly respect Codeforces fair-play rules.
2. **100% Local AI Engine (Offline & Free)**
   - Runs directly against your local **Ollama**, **LM Studio**, or any OpenAI-compatible local server (`http://localhost:...`).
   - No cloud API keys, no external backend servers, no telemetry.
3. **Hybrid "Local Stockfish" Pipeline**
   - Pairs a **deterministic Static CP Analyzer** (**Anti-Hack Radar**: `unordered_map` without custom hash, `rand()`, slow C++ I/O, `endl`, `1 << x` 32-bit shift UB, float `pow()`, single-mod hash, Python recursion depth, tight TL/ML, CP boilerplate stripper preserving exact line numbers) with your **Local LLM** for sharp algorithmic coaching.
4. **Bilingual (Vietnamese / English)**
   - Full UI and AI Coach commentary switchable between `VI` and `EN` anytime.

---

## Move Classifications

| Badge | Label | Competitive Programming Meaning |
|---|---|---|
| `!!` | **Brilliant** | Unexpected insight, sharp math/invariant reduction, bitset/XOR trick, or complexity breakthrough |
| `!` | **Great** | Pivotal turning point / key DP transition / tight invariant solving the core bottleneck |
| `★` | **Best** | Optimal asymptotic complexity, clean idiomatic CP implementation |
| `📖` | **Book** | Standard textbook CP template/pattern (Fast I/O, DSU, Fenwick, Dijkstra, Binary Search on Answer) |
| `✓` | **Good** | Solid and readable with minor room to tighten |
| `?!` | **Inaccuracy** | Suboptimal constant factor or extra log (`std::map` where sort + two pointers works, `endl` in loop) |
| `?` | **Mistake** | Overkill DS, fragile edge handling, or tight TL/ML margin |
| `✕` | **Miss** | Missed a drastically simpler/cleaner mathematical or greedy formulation |
| `??` | **Blunder (Hackable AC)** | Serious latent bug or Codeforces hack vector that survived weak tests (`unordered_map` without custom hash, UB, worst-case $O(N^2)$) |

---

## Quick Start

### 1. Set Up Local AI (Ollama)

Install [Ollama](https://ollama.com) (or LM Studio), allow Chrome Extension origins, and pull a coding model:

```powershell
# Windows PowerShell — allow Chrome/Edge/Firefox extensions to talk to local Ollama
[System.Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", "chrome-extension://*,moz-extension://*", "User")

# Restart Ollama, then pull the recommended model:
ollama pull qwen2.5-coder:7b
```

Recommended models by hardware:
- **4GB VRAM / 8–16GB RAM**: `qwen2.5-coder:3b` (fastest) or `qwen2.5-coder:7b` (best CP balance)
- **12GB+ VRAM / 32GB RAM**: `qwen2.5-coder:14b` or `deepseek-r1:14b` (supports `<think>` reasoning trace inspection)

### 2. Build the Extension

```bash
npm install
npm test
npm run build
```

The production Manifest V3 extension is emitted to `.output/chrome-mv3/`.

### 3. Load into Chrome / Edge / Brave

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select `.output/chrome-mv3/`.
4. Click the **CF Game Review** extension icon → **Engine Settings** → **Test Connection** to verify Ollama / LM Studio is green.
5. Open any of your **Accepted** submissions on `codeforces.com` and click **♟️ Game Review**!

---

## Development Scripts

```bash
npm run dev          # Hot-reload WXT dev server (Chrome)
npm run typecheck    # Strict TypeScript check
npm test             # Run Vitest unit tests
npm run build        # Production Chrome MV3 build (.output/chrome-mv3)
npm run build:firefox # Production Firefox build
```

## Documentation

- [Architecture & System Design](./docs/ARCHITECTURE.md)
- [Implementation Roadmap](./docs/PLAN.md)
