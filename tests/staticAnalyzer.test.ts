import { describe, expect, it } from 'vitest';
import { runStaticCpAnalysis } from '@/core/analyzer/staticAnalyzer';
import { prepareNumberedCode } from '@/core/analyzer/boilerplate';
import type { ProblemMetadata, SubmissionSnapshot } from '@/types/review';

const baseProblem: ProblemMetadata = {
  contestId: 1990,
  index: 'D',
  name: 'Grid Puzzle',
  rating: 1800,
  tags: ['dp', 'greedy'],
  timeLimitMs: 2000,
  memoryLimitMb: 256,
};

function makeSub(
  sourceCode: string,
  overrides: Partial<SubmissionSnapshot> = {},
): SubmissionSnapshot {
  return {
    submissionId: 1,
    contestId: 1990,
    problemIndex: 'D',
    handle: 'trie',
    language: 'GNU C++20 (64)',
    verdict: 'OK',
    rawVerdictText: 'Accepted',
    passedTestCount: 50,
    timeConsumedMillis: 120,
    memoryConsumedBytes: 8 * 1024 * 1024,
    creationTimeSeconds: 1700000000,
    sourceCode,
    ...overrides,
  };
}

describe('Deterministic Static CP Anti-Hack Analyzer', () => {
  it('flags unordered_map without custom hash as a Blunder (Anti-Hack)', () => {
    const code = `
#include <bits/stdc++.h>
using namespace std;
int main() {
  ios::sync_with_stdio(false); cin.tie(nullptr);
  unordered_map<int, int> freq;
  freq[1]++;
}
`;
    const findings = runStaticCpAnalysis(makeSub(code), baseProblem);
    const umap = findings.find((f) => f.ruleId === 'CF_UNORDERED_MAP_NO_HASH');
    expect(umap).toBeDefined();
    expect(umap?.severity).toBe('blunder');
    expect(umap?.hackRisk).toBe(true);
  });

  it('does NOT flag unordered_map when custom splitmix64 hash is provided', () => {
    const code = `
#include <bits/stdc++.h>
using namespace std;
struct custom_hash {
  static uint64_t splitmix64(uint64_t x) { return x; }
  size_t operator()(uint64_t x) const {
    static const uint64_t FIXED_RANDOM = chrono::steady_clock::now().time_since_epoch().count();
    return splitmix64(x + FIXED_RANDOM);
  }
};
int main() {
  ios::sync_with_stdio(false); cin.tie(nullptr);
  unordered_map<long long, int, custom_hash> freq;
}
`;
    const findings = runStaticCpAnalysis(makeSub(code), baseProblem);
    expect(findings.some((f) => f.ruleId === 'CF_UNORDERED_MAP_NO_HASH')).toBe(
      false,
    );
  });

  it('flags slow I/O, endl in non-interactive, 32-bit shift UB, rand(), and float pow()', () => {
    const code = `
#include <bits/stdc++.h>
using namespace std;
int main() {
  long long n;
  cin >> n;
  int mask = 1 << n;
  long long p = pow(2, n);
  int r = rand() % 10;
  cout << mask + p + r << endl;
}
`;
    const findings = runStaticCpAnalysis(makeSub(code), baseProblem);
    const ids = findings.map((f) => f.ruleId);
    expect(ids).toContain('CF_SLOW_IO');
    expect(ids).toContain('CF_ENDL_FLUSH');
    expect(ids).toContain('CF_SHIFT_32BIT_UB');
    expect(ids).toContain('CF_WEAK_RAND');
    expect(ids).toContain('CF_FLOAT_POW_INT');
  });

  it('does NOT flag endl on interactive problems', () => {
    const code = `
#include <bits/stdc++.h>
using namespace std;
int main() {
  ios::sync_with_stdio(false); cin.tie(nullptr);
  cout << "? 1 2" << endl;
}
`;
    const findings = runStaticCpAnalysis(makeSub(code), {
      ...baseProblem,
      tags: ['interactive'],
    });
    expect(findings.some((f) => f.ruleId === 'CF_ENDL_FLUSH')).toBe(false);
  });

  it('detects tight TL margin and Python recursion without setrecursionlimit', () => {
    const pyCode = `
def dfs(u):
    if u == 0:
        return 0
    return dfs(u - 1)
n = int(input())
print(dfs(n))
`;
    const findings = runStaticCpAnalysis(
      makeSub(pyCode, {
        language: 'PyPy 3-64',
        timeConsumedMillis: 1850,
      }),
      baseProblem,
    );
    const ids = findings.map((f) => f.ruleId);
    expect(ids).toContain('CF_PY_RECURSION_LIMIT');
    expect(ids).toContain('CF_PY_SLOW_INPUT');
    expect(ids).toContain('CF_TIGHT_TIME_LIMIT');
  });

  it('preserves exact original 1-based line numbers when stripping CP boilerplate', () => {
    const boilerplate = Array.from({ length: 20 }, (_, i) => `#define M${i} ${i}`).join(
      '\n',
    );
    const debugBlock = `#ifdef LOCAL\nvoid dbg() {}\n#endif`;
    const body = Array.from({ length: 45 }, (_, i) => `int x${i} = ${i};`).join('\n');
    const code = `#include <bits/stdc++.h>\nusing namespace std;\n${boilerplate}\n${debugBlock}\nvoid solve() {\n${body}\n}`;

    const origLines = code.split('\n');
    const solveOrigLine = origLines.findIndex((l) => l.includes('void solve()')) + 1;

    const prepared = prepareNumberedCode(code, true);
    expect(prepared.collapsedLinesCount).toBeGreaterThan(15);
    expect(prepared.numberedCode).toContain(`${solveOrigLine} | void solve() {`);
  });
});
