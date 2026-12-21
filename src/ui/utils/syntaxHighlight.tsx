import React from 'react';

type TokenKind =
  | 'plain'
  | 'comment'
  | 'string'
  | 'directive'
  | 'keyword'
  | 'type'
  | 'number'
  | 'function';

const TOKEN_COLORS: Record<TokenKind, string> = {
  plain: '#e6e4e0',
  comment: '#7d7870',
  string: '#b8e086',
  directive: '#f07178',
  keyword: '#c792ea',
  type: '#89ddff',
  number: '#f78c6c',
  function: '#82aaff',
};

const KEYWORDS = new Set([
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'default',
  'break',
  'continue',
  'return',
  'using',
  'namespace',
  'struct',
  'class',
  'public',
  'private',
  'protected',
  'const',
  'constexpr',
  'static',
  'inline',
  'template',
  'typename',
  'typedef',
  'auto',
  'new',
  'delete',
  'try',
  'catch',
  'throw',
  'true',
  'false',
  'nullptr',
  'NULL',
  'def',
  'import',
  'from',
  'as',
  'in',
  'not',
  'and',
  'or',
  'elif',
  'pass',
  'lambda',
  'yield',
  'with',
  'None',
  'True',
  'False',
  'fn',
  'let',
  'mut',
  'match',
  'impl',
  'pub',
  'use',
  'mod',
]);

const TYPES = new Set([
  'int',
  'long',
  'short',
  'char',
  'bool',
  'void',
  'double',
  'float',
  'unsigned',
  'signed',
  'size_t',
  'int64_t',
  'uint64_t',
  'int32_t',
  'uint32_t',
  'll',
  'ull',
  'ld',
  'pii',
  'pll',
  'vi',
  'vll',
  'string',
  'vector',
  'pair',
  'map',
  'set',
  'multiset',
  'unordered_map',
  'unordered_set',
  'priority_queue',
  'queue',
  'stack',
  'deque',
  'array',
  'bitset',
  'tuple',
  'std',
  'cin',
  'cout',
  'endl',
]);

const TOKEN_REGEX =
  /(\/\/.*$|\/\*[\s\S]*?\*\/|#\s*(?:include|define|ifdef|ifndef|endif|pragma|if|else|elif)\b.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:e[+-]?\d+)?(?:LL|ULL|LLU|ll|ull|u|U|f|F)?\b|\b[A-Za-z_]\w*(?=\s*\()|\b[A-Za-z_]\w*\b)/;

/**
 * Lightweight zero-dependency single-line tokenizer for C++ / Python / Java / Rust.
 * Safe inside Shadow DOM without external Prism/HighlightJS stylesheets.
 */
export function highlightCodeLine(line: string): React.ReactNode {
  if (!line) return ' ';

  const trimmed = line.trimStart();
  // Full-line Python comment
  if (trimmed.startsWith('#') && !/^#\s*(?:include|define|ifdef|ifndef|endif|pragma|if|else|elif)\b/.test(trimmed)) {
    return (
      <span style={{ color: TOKEN_COLORS.comment, fontStyle: 'italic' }}>
        {line}
      </span>
    );
  }

  const nodes: React.ReactNode[] = [];
  let rest = line;
  let key = 0;

  while (rest.length > 0) {
    const match = TOKEN_REGEX.exec(rest);
    if (!match || match.index === undefined) {
      nodes.push(
        <span key={key++} style={{ color: TOKEN_COLORS.plain }}>
          {rest}
        </span>,
      );
      break;
    }

    if (match.index > 0) {
      nodes.push(
        <span key={key++} style={{ color: TOKEN_COLORS.plain }}>
          {rest.slice(0, match.index)}
        </span>,
      );
    }

    const token = match[0];
    let kind: TokenKind = 'plain';

    if (token.startsWith('//') || token.startsWith('/*')) {
      kind = 'comment';
    } else if (token.startsWith('#')) {
      kind = 'directive';
    } else if (token.startsWith('"') || token.startsWith("'")) {
      kind = 'string';
    } else if (/^\d/.test(token)) {
      kind = 'number';
    } else if (KEYWORDS.has(token)) {
      kind = 'keyword';
    } else if (TYPES.has(token)) {
      kind = 'type';
    } else if (
      rest.slice(match.index + token.length).trimStart().startsWith('(')
    ) {
      kind = 'function';
    }

    nodes.push(
      <span
        key={key++}
        style={{
          color: TOKEN_COLORS[kind],
          fontStyle: kind === 'comment' ? 'italic' : undefined,
        }}
      >
        {token}
      </span>,
    );

    rest = rest.slice(match.index + token.length);
  }

  return nodes;
}
