export class SketchError extends Error {
  readonly line: number;

  constructor(line: number, message: string) {
    super(message);
    this.line = line;
    this.name = 'SketchError';
  }
}

export type Token = { text: string; line: number };

// Sticky matching ensures no unsupported input gets silently skipped.
export function tokenize(source: string): Token[] {
  if (source.length > 16_384) throw new SketchError(1, 'Use a sketch under 16,384 characters.');
  const pattern = /\s+|\/\/[^\n]*|\/\*|"(?:[^"\\\n]|\\.)*"|[a-zA-Z_]\w*|0[xX][a-fA-F\d]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|\+\+|--|&&|\|\||[+*/%!=<>-]=|[{}().,;+*/%!=<>-]/y;
  const input = source.replace(/\r\n?/g, '\n');
  const tokens: Token[] = [];
  let line = 1;
  while (pattern.lastIndex < input.length) {
    const start = pattern.lastIndex;
    const text = pattern.exec(input)?.[0];
    if (!text) {
      throw new SketchError(line, input[start] === '"'
        ? 'Unterminated string. Close it with ".'
        : `Unsupported character "${input[start]}".`);
    }
    if (text === '/*') {
      const end = input.indexOf('*/', start + 2);
      if (end < 0) throw new SketchError(line, 'Close this comment with */.');
      pattern.lastIndex = end + 2;
    } else if (!text.startsWith('//') && !/^\s/.test(text)) {
      if (tokens.length >= 4096) throw new SketchError(line, 'Too many tokens. Shorten the sketch.');
      tokens.push({ text, line });
    }
    for (let i = start; i < pattern.lastIndex; i++) if (input[i] === '\n') line++;
  }
  tokens.push({ text: '', line });
  return tokens;
}
