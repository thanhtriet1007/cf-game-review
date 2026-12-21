import type { CodeBlockSegment } from '@/types/review';

export interface PreparedCodeResult {
  numberedCode: string;
  totalLines: number;
  collapsedLinesCount: number;
  strippedNotice?: string;
}

function isBoilerplateLine(line: string): boolean {
  const t = line.trim();
  if (!t) return true;
  if (t.startsWith('#include')) return true;
  if (t.startsWith('#pragma')) return true;
  if (t.startsWith('#define')) return true;
  if (t.startsWith('using namespace')) return true;
  if (/^typedef\s+/.test(t)) return true;
  if (/^using\s+[A-Za-z_]\w*\s*=/.test(t)) return true;
  if (t.startsWith('//') && t.length < 120) return true;
  return false;
}

/**
 * Formats code with 1-based original line numbers (`  12 | code`) and optionally
 * collapses large top-of-file CP boilerplate blocks (headers, macros, typedefs,
 * `#ifdef LOCAL` debug blocks) while keeping original line numbers intact!
 */
export function prepareNumberedCode(
  sourceCode: string,
  stripBoilerplate: boolean,
  maxOutputChars = 11000,
): PreparedCodeResult {
  const lines = sourceCode.replace(/\r\n/g, '\n').split('\n');
  const totalLines = lines.length;
  const padWidth = String(totalLines).length;
  const formatLine = (lineNum: number, content: string) =>
    `${String(lineNum).padStart(padWidth, ' ')} | ${content}`;

  const keepMask = new Array<boolean>(totalLines).fill(true);
  let collapsedLinesCount = 0;

  if (stripBoilerplate && totalLines > 55) {
    // 1. Collapse #ifdef LOCAL / ONLINE_JUDGE debug macro blocks
    let inDebugBlock = false;
    let debugDepth = 0;
    for (let i = 0; i < totalLines; i++) {
      const t = lines[i].trim();
      if (
        !inDebugBlock &&
        (/^#ifdef\s+(LOCAL|DEBUG|_DEBUG)\b/i.test(t) ||
          /^#ifndef\s+ONLINE_JUDGE\b/i.test(t))
      ) {
        inDebugBlock = true;
        debugDepth = 1;
        keepMask[i] = false;
        continue;
      }
      if (inDebugBlock) {
        if (t.startsWith('#if')) debugDepth += 1;
        else if (t.startsWith('#endif')) debugDepth -= 1;
        keepMask[i] = false;
        if (debugDepth <= 0) {
          inDebugBlock = false;
        }
      }
    }

    // 2. Collapse leading boilerplate header/macro/typedef section (if >= 12 lines)
    let leadEnd = 0;
    while (leadEnd < totalLines && isBoilerplateLine(lines[leadEnd])) {
      leadEnd += 1;
    }
    if (leadEnd >= 12) {
      // Keep first 2 lines (e.g., #include) for language clue, collapse the rest
      for (let i = 2; i < leadEnd; i++) {
        keepMask[i] = false;
      }
    }
  }

  const out: string[] = [];
  let i = 0;
  while (i < totalLines) {
    if (keepMask[i]) {
      out.push(formatLine(i + 1, lines[i]));
      i += 1;
    } else {
      const start = i + 1;
      while (i < totalLines && !keepMask[i]) {
        collapsedLinesCount += 1;
        i += 1;
      }
      const end = i;
      out.push(`/* [Lines ${start}-${end} collapsed: CP boilerplate/debug macros] */`);
    }
  }

  let numberedCode = out.join('\n');
  let strippedNotice =
    collapsedLinesCount > 0
      ? `${collapsedLinesCount} lines of CP headers/macros/debug boilerplate were collapsed; all shown line numbers are exact original line numbers.`
      : undefined;

  if (numberedCode.length > maxOutputChars) {
    numberedCode = `${numberedCode.slice(0, maxOutputChars)}\n/* ... truncated due to local context budget ... */`;
    strippedNotice = `${strippedNotice ? `${strippedNotice} ` : ''}Code truncated at ${maxOutputChars} chars to fit local model context.`;
  }

  return {
    numberedCode,
    totalLines,
    collapsedLinesCount,
    strippedNotice,
  };
}

/**
 * Segments source code into rough top-level logical blocks for fallback or navigation.
 */
export function segmentCodeBlocks(sourceCode: string): CodeBlockSegment[] {
  const lines = sourceCode.replace(/\r\n/g, '\n').split('\n');
  const segments: CodeBlockSegment[] = [];
  const total = lines.length;

  if (total <= 25) {
    return [
      {
        id: 'block-1',
        label: 'Full Solution',
        startLine: 1,
        endLine: Math.max(1, total),
        code: sourceCode,
      },
    ];
  }

  // Detect function / struct / class boundaries
  const boundaryLines: Array<{ line: number; label: string }> = [];
  const fnPattern =
    /^(?:(?:inline|static|constexpr|template\s*<[^>]*>)\s+)*(?:void|int|long\s+long|ll|bool|double|string|auto|struct|class|def|fn|public|private)\s+([A-Za-z_]\w*)/;

  for (let i = 0; i < total; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    // Only top-level (no leading indentation)
    if (lines[i].startsWith(' ') || lines[i].startsWith('\t')) continue;
    const match = trimmed.match(fnPattern);
    if (match) {
      boundaryLines.push({ line: i + 1, label: match[1] });
    }
  }

  if (boundaryLines.length === 0) {
    // Fallback: chunk into ~25-line blocks
    const chunkSize = Math.ceil(total / Math.min(5, Math.ceil(total / 20)));
    for (let start = 1, idx = 1; start <= total; start += chunkSize, idx += 1) {
      const end = Math.min(total, start + chunkSize - 1);
      segments.push({
        id: `block-${idx}`,
        label: `Section ${idx} (L${start}-L${end})`,
        startLine: start,
        endLine: end,
        code: lines.slice(start - 1, end).join('\n'),
      });
    }
    return segments;
  }

  if (boundaryLines[0].line > 1) {
    segments.push({
      id: 'block-setup',
      label: 'Imports & Setup',
      startLine: 1,
      endLine: boundaryLines[0].line - 1,
      code: lines.slice(0, boundaryLines[0].line - 1).join('\n'),
    });
  }

  for (let i = 0; i < boundaryLines.length; i++) {
    const start = boundaryLines[i].line;
    const end =
      i + 1 < boundaryLines.length ? boundaryLines[i + 1].line - 1 : total;
    segments.push({
      id: `block-${i + 1}`,
      label: boundaryLines[i].label,
      startLine: start,
      endLine: end,
      code: lines.slice(start - 1, end).join('\n'),
    });
  }

  return segments;
}
