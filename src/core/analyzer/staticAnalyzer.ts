import type {
  ProblemMetadata,
  StaticFinding,
  SubmissionSnapshot,
} from '@/types/review';

type LangFamily = 'cpp' | 'python' | 'java' | 'rust' | 'other';

export function detectLanguageFamily(language: string): LangFamily {
  const l = language.toLowerCase();
  if (l.includes('c++') || l.includes('g++') || l.includes('clang++') || l.includes('gnu c')) {
    return 'cpp';
  }
  if (l.includes('py')) return 'python';
  if (l.includes('java') || l.includes('kotlin')) return 'java';
  if (l.includes('rust')) return 'rust';
  return 'other';
}

function findMatchingLines(lines: string[], regex: RegExp): number[] {
  const hits: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t.startsWith('//') || t.startsWith('#') && !t.startsWith('#include')) continue;
    if (regex.test(lines[i])) {
      hits.push(i + 1);
    }
  }
  return hits;
}

export function runStaticCpAnalysis(
  submission: SubmissionSnapshot,
  problem: ProblemMetadata,
): StaticFinding[] {
  const code = submission.sourceCode ?? '';
  if (!code.trim()) return [];

  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const lang = detectLanguageFamily(submission.language);
  const findings: StaticFinding[] = [];

  if (lang === 'cpp') {
    // 1. unordered_map / unordered_set without custom hash (classic Codeforces anti-hash hack!)
    const umapLines = findMatchingLines(
      lines,
      /\b(?:std::)?unordered_(?:map|set|multimap|multiset)\s*</,
    );
    if (umapLines.length > 0) {
      const hasCustomHash =
        /splitmix64|steady_clock|custom_hash|safe_hash|gp_hash_table|chash|struct\s+\w*hash/i.test(
          code,
        ) ||
        /\bunordered_(?:map|set)\s*<[^;>]*,[^;>]*,[^;>]*>/.test(code);

      if (!hasCustomHash) {
        const line = umapLines[0];
        findings.push({
          ruleId: 'CF_UNORDERED_MAP_NO_HASH',
          severity: 'blunder',
          titleKey: 'unordered_map without custom hash',
          message:
            'Uses std::unordered_map/unordered_set with default GCC hash, which is famously hackable into O(N^2) on Codeforces via anti-hash tests.',
          startLine: line,
          endLine: line,
          snippet: lines[line - 1].trim(),
          hackRisk: true,
        });
      }
    }

    // 2. Weak rand() instead of mt19937
    const randLines = findMatchingLines(lines, /\b(?:std::)?(?:rand|srand)\s*\(/);
    if (randLines.length > 0) {
      const line = randLines[0];
      findings.push({
        ruleId: 'CF_WEAK_RAND',
        severity: 'mistake',
        titleKey: 'Weak rand() PRNG',
        message:
          'Uses legacy rand()/srand() (RAND_MAX is only 32767 on Windows/MinGW and predictable on CF). Use mt19937_64 seeded with steady_clock.',
        startLine: line,
        endLine: line,
        snippet: lines[line - 1].trim(),
        hackRisk: true,
      });
    }

    // 3. Slow C++ I/O: uses cin/cout without sync_with_stdio(false) or cin.tie
    const usesCinCout = /\b(?:std::)?(?:cin|cout)\b/.test(code);
    if (usesCinCout) {
      const hasFastSync = /sync_with_stdio\s*\(\s*(?:false|0)\s*\)/.test(code);
      const hasUntie = /cin\.tie\s*\(\s*(?:nullptr|NULL|0)\s*\)/.test(code);
      if (!hasFastSync || !hasUntie) {
        const ioLine =
          findMatchingLines(lines, /\b(?:std::)?(?:cin|cout)\b/)[0] ?? 1;
        findings.push({
          ruleId: 'CF_SLOW_IO',
          severity: 'inaccuracy',
          titleKey: 'Missing Fast I/O setup',
          message:
            'Uses cin/cout without ios::sync_with_stdio(false); cin.tie(nullptr); which can cause unnecessary TLEs on large input/output problems.',
          startLine: ioLine,
          endLine: ioLine,
          snippet: lines[ioLine - 1].trim(),
          hackRisk: false,
        });
      }
    }

    // 4. endl used in non-interactive solution
    const isInteractive =
      problem.tags.some((t) => t.toLowerCase() === 'interactive') ||
      /\bflush\b|fflush\s*\(\s*stdout\s*\)/i.test(code);
    const endlLines = findMatchingLines(lines, /\b(?:std::)?endl\b/);
    if (!isInteractive && endlLines.length > 0) {
      const line = endlLines[0];
      findings.push({
        ruleId: 'CF_ENDL_FLUSH',
        severity: 'inaccuracy',
        titleKey: 'std::endl flushes output buffer',
        message:
          'Uses std::endl on a non-interactive problem; flushing stdout repeatedly slows down output. Prefer "\\n".',
        startLine: line,
        endLine: line,
        snippet: lines[line - 1].trim(),
        hackRisk: false,
      });
    }

    // 5. 32-bit signed bit-shift UB: `1 << var`
    const shiftLines = findMatchingLines(
      lines,
      /(?<![A-Za-z0-9_])1\s*<<\s*(?!0\b|1\b|2\b|3\b|4\b|5\b)[A-Za-z_(]/,
    );
    if (shiftLines.length > 0) {
      const line = shiftLines[0];
      findings.push({
        ruleId: 'CF_SHIFT_32BIT_UB',
        severity: 'mistake',
        titleKey: 'Potential 32-bit shift overflow (1 << x)',
        message:
          'Expression `1 << x` uses 32-bit signed int and triggers Undefined Behavior when x >= 31. Use `1LL << x` or `1ULL << x` for safety.',
        startLine: line,
        endLine: line,
        snippet: lines[line - 1].trim(),
        hackRisk: true,
      });
    }

    // 6. Floating-point pow() with integer context
    const powLines = findMatchingLines(lines, /\b(?:std::)?pow\s*\(/);
    const usesLongLong = /\blong\s+long\b|\bll\b|\bint64_t\b/.test(code);
    if (powLines.length > 0 && usesLongLong) {
      const line = powLines[0];
      findings.push({
        ruleId: 'CF_FLOAT_POW_INT',
        severity: 'mistake',
        titleKey: 'Floating-point pow() precision risk',
        message:
          'std::pow() returns double (53-bit mantissa) and loses exact precision on 64-bit integers. Prefer integer binary exponentiation.',
        startLine: line,
        endLine: line,
        snippet: lines[line - 1].trim(),
        hackRisk: true,
      });
    }

    // 7. Single-mod fixed rolling hash heuristic
    const hasClassicMod = /1000000007|1e9\s*\+\s*7|998244353/.test(code);
    const hasHashVar = /\b(?:hash|hsh|pref_hash|poly_hash|base)\b/i.test(code);
    const hasDoubleModOrRand =
      /mt19937|steady_clock|mod2|MOD2|BASE2|pair\s*<.*hash/i.test(code);
    if (hasClassicMod && hasHashVar && !hasDoubleModOrRand) {
      const hashLine =
        findMatchingLines(lines, /\b(?:hash|hsh|pref_hash|poly_hash)\b/i)[0] ?? 1;
      findings.push({
        ruleId: 'CF_SINGLE_MOD_HASH',
        severity: 'mistake',
        titleKey: 'Possible hackable single-mod rolling hash',
        message:
          'Rolling hash appears to use a single fixed modulus without randomized base. On Codeforces, single-mod fixed-base hashes are routinely hacked by Thue-Morse/birthday collisions.',
        startLine: hashLine,
        endLine: hashLine,
        snippet: lines[hashLine - 1].trim(),
        hackRisk: true,
      });
    }
  }

  if (lang === 'python') {
    // 1. Recursive function without sys.setrecursionlimit
    const defMatch = code.match(/def\s+([A-Za-z_]\w*)\s*\(/g);
    let hasRecursion = false;
    let recLine = 1;
    if (defMatch) {
      for (const m of defMatch) {
        const fnName = m.replace(/^def\s+/, '').replace(/\($/, '');
        const occurrences = findMatchingLines(lines, new RegExp(`\\b${fnName}\\s*\\(`));
        if (occurrences.length >= 2) {
          hasRecursion = true;
          recLine = occurrences[0];
          break;
        }
      }
    }
    if (hasRecursion && !/setrecursionlimit/.test(code)) {
      findings.push({
        ruleId: 'CF_PY_RECURSION_LIMIT',
        severity: 'mistake',
        titleKey: 'Python recursion without setrecursionlimit',
        message:
          'Recursive function detected without sys.setrecursionlimit(). Default Python limit (1000) easily triggers RTE on deep trees/graphs on Codeforces.',
        startLine: recLine,
        endLine: recLine,
        snippet: lines[recLine - 1].trim(),
        hackRisk: true,
      });
    }

    // 2. input() without fast sys.stdin
    const inputLines = findMatchingLines(lines, /\binput\s*\(\s*\)/);
    if (inputLines.length > 0 && !/sys\.stdin/.test(code)) {
      const line = inputLines[0];
      findings.push({
        ruleId: 'CF_PY_SLOW_INPUT',
        severity: 'inaccuracy',
        titleKey: 'Slow Python input()',
        message:
          'Uses built-in input() without aliasing sys.stdin.readline / sys.stdin.buffer.read, which can be slow on multi-testcase inputs.',
        startLine: line,
        endLine: line,
        snippet: lines[line - 1].trim(),
        hackRisk: false,
      });
    }
  }

  // Cross-language runtime & memory margin checks
  if (problem.timeLimitMs && problem.timeLimitMs > 0 && submission.timeConsumedMillis > 0) {
    const ratio = submission.timeConsumedMillis / problem.timeLimitMs;
    if (ratio >= 0.72) {
      findings.push({
        ruleId: 'CF_TIGHT_TIME_LIMIT',
        severity: ratio >= 0.86 ? 'mistake' : 'inaccuracy',
        titleKey: 'Tight Time Limit margin',
        message: `Ran in ${submission.timeConsumedMillis}ms out of ${problem.timeLimitMs}ms (${Math.round(ratio * 100)}% of TL). Vulnerable to slight worst-case hacks or heavy constant factors.`,
        startLine: 1,
        endLine: Math.min(5, lines.length),
        snippet: `Runtime: ${submission.timeConsumedMillis}ms / ${problem.timeLimitMs}ms`,
        hackRisk: ratio >= 0.86,
      });
    }
  }

  if (
    problem.memoryLimitMb &&
    problem.memoryLimitMb > 0 &&
    submission.memoryConsumedBytes > 0
  ) {
    const usedMb = submission.memoryConsumedBytes / (1024 * 1024);
    const ratio = usedMb / problem.memoryLimitMb;
    if (ratio >= 0.75) {
      findings.push({
        ruleId: 'CF_TIGHT_MEMORY_LIMIT',
        severity: ratio >= 0.88 ? 'mistake' : 'inaccuracy',
        titleKey: 'Tight Memory Limit margin',
        message: `Used ${usedMb.toFixed(1)}MB out of ${problem.memoryLimitMb}MB (${Math.round(ratio * 100)}% of ML).`,
        startLine: 1,
        endLine: Math.min(5, lines.length),
        snippet: `Memory: ${usedMb.toFixed(1)}MB / ${problem.memoryLimitMb}MB`,
        hackRisk: ratio >= 0.88,
      });
    }
  }

  return findings;
}
