import { normalizeVerdict } from '@/core/fairplay/guard';
import type { ProblemMetadata, SubmissionSnapshot } from '@/types/review';

export type CfPageMatch =
  | {
      kind: 'submission';
      contestId: number;
      submissionId: number;
      isGym: boolean;
    }
  | {
      kind: 'status';
      handle?: string;
      contestId?: number;
      isGym?: boolean;
    }
  | {
      kind: 'other';
    };

export function classifyCodeforcesUrl(urlStr: string): CfPageMatch {
  let pathname: string;
  try {
    pathname = new URL(urlStr).pathname;
  } catch {
    pathname = urlStr;
  }

  // /contest/1234/submission/567890
  const contestSub = pathname.match(/^\/contest\/(\d+)\/submission\/(\d+)/i);
  if (contestSub) {
    return {
      kind: 'submission',
      contestId: Number(contestSub[1]),
      submissionId: Number(contestSub[2]),
      isGym: false,
    };
  }

  // /problemset/submission/1234/567890
  const psSub = pathname.match(/^\/problemset\/submission\/(\d+)\/(\d+)/i);
  if (psSub) {
    return {
      kind: 'submission',
      contestId: Number(psSub[1]),
      submissionId: Number(psSub[2]),
      isGym: false,
    };
  }

  // /gym/102345/submission/567890
  const gymSub = pathname.match(/^\/gym\/(\d+)\/submission\/(\d+)/i);
  if (gymSub) {
    return {
      kind: 'submission',
      contestId: Number(gymSub[1]),
      submissionId: Number(gymSub[2]),
      isGym: true,
    };
  }

  // /submissions/<handle>
  const userStatus = pathname.match(/^\/submissions\/([^/]+)/i);
  if (userStatus) {
    return { kind: 'status', handle: decodeURIComponent(userStatus[1]) };
  }

  // /contest/1234/my or /gym/102345/my
  const contestMy = pathname.match(/^\/(contest|gym)\/(\d+)\/my/i);
  if (contestMy) {
    return {
      kind: 'status',
      contestId: Number(contestMy[2]),
      isGym: contestMy[1].toLowerCase() === 'gym',
    };
  }

  return { kind: 'other' };
}

export function extractLoggedInHandle(doc: Document): string | null {
  const langChooser = doc.querySelector('.lang-chooser');
  if (!langChooser) return null;

  // Logged-in header contains a Logout link next to the profile link
  const logoutLink = langChooser.querySelector('a[href*="logout"]');
  if (!logoutLink) return null;

  const profileLink = langChooser.querySelector('a[href^="/profile/"]');
  const handle = profileLink?.textContent?.trim();
  return handle || null;
}

function parseMillis(text: string): number {
  const m = text.replace(/,/g, '').match(/(\d+)\s*ms/i);
  return m ? Number(m[1]) : 0;
}

function parseMemoryBytes(text: string): number {
  const cleaned = text.replace(/,/g, '');
  const kb = cleaned.match(/(\d+)\s*KB/i);
  if (kb) return Number(kb[1]) * 1024;
  const mb = cleaned.match(/(\d+(?:\.\d+)?)\s*MB/i);
  if (mb) return Math.round(Number(mb[1]) * 1024 * 1024);
  return 0;
}

export function extractTextFromSourceElement(sourceEl: Element | null): string {
  if (!sourceEl) return '';

  // Case 1: Codeforces Google Code Prettify transforms <pre> into <ol class="linenums"><li>...</li></ol>
  const listItems = sourceEl.querySelectorAll('ol.linenums > li, li');
  if (listItems.length > 0) {
    return Array.from(listItems)
      .map((li) =>
        (li.textContent ?? '')
          .replace(/\u00a0/g, ' ')
          .replace(/\r?\n/g, ''),
      )
      .join('\n');
  }

  // Case 2: <br>-separated lines inside <pre>
  if (sourceEl.querySelector('br')) {
    const clone = sourceEl.cloneNode(true) as Element;
    clone.querySelectorAll('br').forEach((br) => {
      br.replaceWith('\n');
    });
    return (clone.textContent ?? '')
      .replace(/\r\n/g, '\n')
      .replace(/\u00a0/g, ' ');
  }

  // Case 3: Raw <pre> text (e.g., fetched HTML before prettify runs)
  return (sourceEl.textContent ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ');
}

export function extractSourceCodeFromDocument(doc: Document): string {
  // Codeforces often keeps an untouched hidden copy element for the Copy button
  const copyEl = doc.querySelector('#program-source-text-copy');
  const copyText = (copyEl?.textContent ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ');
  if (copyText.trim()) {
    return copyText;
  }

  const sourceEl = doc.querySelector('#program-source-text');
  return extractTextFromSourceElement(sourceEl);
}

export function extractSubmissionFromDocument(
  doc: Document,
  contestId: number,
  submissionId: number,
  isGym = false,
): { submission: SubmissionSnapshot; problemName: string; problemUrl?: string } | null {
  const sourceCode = extractSourceCodeFromDocument(doc);

  // Submission info table (first data row inside .datatable table)
  const dataRow = doc.querySelector('.datatable table tr:nth-child(2)');
  const cells = dataRow ? Array.from(dataRow.querySelectorAll('td')) : [];

  // Standard CF submission table columns:
  // 0: #, 1: Author, 2: Problem, 3: Lang, 4: Verdict, 5: Time, 6: Memory, 7: Sent, 8: Judged
  const authorLink =
    cells[1]?.querySelector('a[href^="/profile/"]') ??
    doc.querySelector('.datatable a[href^="/profile/"]');
  const handle = authorLink?.textContent?.trim() ?? '';

  const problemLink =
    cells[2]?.querySelector('a') ??
    doc.querySelector('.datatable a[href*="/problem/"]');
  const problemRaw = problemLink?.textContent?.trim() ?? '';
  const problemHref = problemLink?.getAttribute('href') ?? undefined;

  let problemIndex = '';
  let problemName = problemRaw;

  const hrefMatch = problemHref?.match(/\/problem\/([A-Z0-9]+)/i);
  if (hrefMatch) {
    problemIndex = hrefMatch[1].toUpperCase();
  } else {
    const idxMatch = problemRaw.match(/^([A-Z]\d*)\s*[-–—.]\s*(.+)$/i);
    if (idxMatch) {
      problemIndex = idxMatch[1].toUpperCase();
      problemName = idxMatch[2].trim();
    }
  }

  const language = cells[3]?.textContent?.trim() ?? 'Unknown';
  const rawVerdictText = cells[4]?.textContent?.trim() ?? '';
  const verdict = normalizeVerdict(rawVerdictText);
  const timeConsumedMillis = parseMillis(cells[5]?.textContent ?? '');
  const memoryConsumedBytes = parseMemoryBytes(cells[6]?.textContent ?? '');

  if (!problemIndex) return null;

  return {
    submission: {
      submissionId,
      contestId,
      problemIndex,
      handle,
      language,
      verdict,
      rawVerdictText,
      passedTestCount: verdict === 'OK' ? 1 : 0,
      timeConsumedMillis,
      memoryConsumedBytes,
      creationTimeSeconds: Math.floor(Date.now() / 1000),
      sourceCode,
      isGym,
    },
    problemName,
    problemUrl: problemHref ? new URL(problemHref, 'https://codeforces.com').toString() : undefined,
  };
}

export function extractSourceCodeFromHtml(html: string): string | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const code = extractSourceCodeFromDocument(doc);
  return code.trim() ? code : null;
}

export function parseProblemHtml(
  html: string,
  base: ProblemMetadata,
): ProblemMetadata {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const stmt = doc.querySelector('.problem-statement');
  if (!stmt) return base;

  const titleEl = stmt.querySelector('.header .title');
  const timeEl = stmt.querySelector('.header .time-limit');
  const memEl = stmt.querySelector('.header .memory-limit');

  let timeLimitMs = base.timeLimitMs;
  const tlText = timeEl?.textContent ?? '';
  const secMatch = tlText.match(/(\d+(?:\.\d+)?)\s*second/i);
  if (secMatch) {
    timeLimitMs = Math.round(Number(secMatch[1]) * 1000);
  }

  let memoryLimitMb = base.memoryLimitMb;
  const mlText = memEl?.textContent ?? '';
  const mbMatch = mlText.match(/(\d+)\s*megabyte/i);
  if (mbMatch) {
    memoryLimitMb = Number(mbMatch[1]);
  }

  // Extract concise statement paragraphs + input/output spec (exclude sample test tables to save context tokens)
  const clone = stmt.cloneNode(true) as HTMLElement;
  clone.querySelector('.header')?.remove();
  clone.querySelector('.sample-tests')?.remove();
  const rawText = (clone.textContent ?? '')
    .replace(/\s+/g, ' ')
    .trim();

  const statementSummary =
    rawText.length > 1800 ? `${rawText.slice(0, 1800)}...` : rawText;

  const parsedName = titleEl?.textContent?.replace(/^[A-Z0-9]+\.\s*/i, '').trim();

  return {
    ...base,
    name: parsedName || base.name,
    timeLimitMs,
    memoryLimitMb,
    statementSummary: statementSummary || base.statementSummary,
  };
}
