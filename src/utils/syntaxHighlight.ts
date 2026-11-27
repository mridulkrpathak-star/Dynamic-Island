export type TokenKind =
  | 'plain'
  | 'comment'
  | 'string'
  | 'keyword'
  | 'type'
  | 'annotation'
  | 'number'
  | 'xmlTag'
  | 'xmlAttr';

export interface CodeToken {
  kind: TokenKind;
  text: string;
}

const KOTLIN_KEYWORDS = new Set([
  'package',
  'import',
  'class',
  'object',
  'interface',
  'sealed',
  'data',
  'enum',
  'fun',
  'val',
  'var',
  'const',
  'override',
  'private',
  'public',
  'internal',
  'protected',
  'companion',
  'lateinit',
  'return',
  'if',
  'else',
  'when',
  'for',
  'while',
  'try',
  'catch',
  'finally',
  'throw',
  'is',
  'in',
  'as',
  'null',
  'true',
  'false',
  'this',
  'super',
  'apply',
  'also',
  'let',
  'run',
  'with',
  'by',
  'init',
  'suspend',
  'plugins',
  'android',
  'dependencies',
  'defaultConfig',
  'buildTypes',
  'compileOptions',
  'kotlinOptions',
  'buildFeatures',
  'implementation',
]);

export function tokenizeLine(
  line: string,
  language: 'kotlin' | 'xml' | 'gradle'
): CodeToken[] {
  if (language === 'xml') {
    return tokenizeXmlLine(line);
  }
  return tokenizeKotlinLine(line);
}

function tokenizeXmlLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const trimmed = line.trimStart();
  if (trimmed.startsWith('<!--')) {
    return [{ kind: 'comment', text: line }];
  }

  const regex =
    /(<!--.*?-->)|(<\/?[A-Za-z0-9_.:-]+|\/>|>)|([A-Za-z0-9_.:-]+=)|("[^"]*")/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'plain', text: line.slice(lastIndex, match.index) });
    }
    if (match[1]) {
      tokens.push({ kind: 'comment', text: match[1] });
    } else if (match[2]) {
      tokens.push({ kind: 'xmlTag', text: match[2] });
    } else if (match[3]) {
      tokens.push({ kind: 'xmlAttr', text: match[3] });
    } else if (match[4]) {
      tokens.push({ kind: 'string', text: match[4] });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ kind: 'plain', text: line.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ kind: 'plain', text: line }];
}

function tokenizeKotlinLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const regex =
    /(\/\/.*$)|(\/\*.*?\*\/)|("(?:\\.|[^"\\])*")|(@[A-Za-z_][A-Za-z0-9_]*)|(\b\d+(?:\.\d+)?[fFL]?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'plain', text: line.slice(lastIndex, match.index) });
    }
    if (match[1] || match[2]) {
      tokens.push({ kind: 'comment', text: match[0] });
    } else if (match[3]) {
      tokens.push({ kind: 'string', text: match[3] });
    } else if (match[4]) {
      tokens.push({ kind: 'annotation', text: match[4] });
    } else if (match[5]) {
      tokens.push({ kind: 'number', text: match[5] });
    } else if (match[6]) {
      const word = match[6];
      if (KOTLIN_KEYWORDS.has(word)) {
        tokens.push({ kind: 'keyword', text: word });
      } else if (/^[A-Z][A-Za-z0-9_]*$/.test(word)) {
        tokens.push({ kind: 'type', text: word });
      } else {
        tokens.push({ kind: 'plain', text: word });
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ kind: 'plain', text: line.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ kind: 'plain', text: line }];
}
