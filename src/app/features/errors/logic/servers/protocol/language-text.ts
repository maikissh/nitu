import { Text } from '@codemirror/state';

import { CodeError, ErrorSource } from '../../../../../data/models';
import { isWebProblem } from '../../../../../texts/web-problems';
import { findTextChange } from '../../../../editor/logic/documents/contents/text-change';
import { EditorProblem, problemLines } from '../../../../editor/logic/view/panels/editor-problems';

const ERROR_SEVERITY = 1;
const WARNING_SEVERITY = 2;
const ANGULAR_CODE = /^-99(\d+)$/;

export interface Position {
  line: number;
  character: number;
}

export interface Range {
  start: Position;
  end: Position;
}

export interface Diagnostic {
  range: Range;
  message: string;
  severity?: number;
  code?: number | string;
  data?: unknown;
}

export interface ContentChange {
  range: Range;
  text: string;
}

export function languageIdFor(path: string): string | null {
  const extension = /\.([cm]?[jt]s|[jt]sx)$/i.exec(path)?.[1].toLowerCase();
  if (!extension) {
    return null;
  }
  const language = extension.includes('t') ? 'typescript' : 'javascript';
  return extension.endsWith('x') ? `${language}react` : language;
}

export function positionAt(text: Text, offset: number): Position {
  const line = text.lineAt(offset);
  return { line: line.number - 1, character: offset - line.from };
}

export function offsetAt(text: Text, { line, character }: Position): number {
  if (line >= text.lines) {
    return text.length;
  }
  const found = text.line(Math.max(line, 0) + 1);
  return Math.min(found.from + Math.max(character, 0), found.to);
}

export function contentChange(before: Text, after: Text): ContentChange {
  const old = before.toString();
  const change = findTextChange(old, after.toString());
  let { from, to, insert } = change;
  if (from > 0 && isHighSurrogate(old.charCodeAt(from - 1))) {
    from -= 1;
    insert = old[from] + insert;
  }
  if (to < old.length && isLowSurrogate(old.charCodeAt(to))) {
    insert += old[to];
    to += 1;
  }
  return { range: { start: positionAt(before, from), end: positionAt(before, to) }, text: insert };
}

export function toProblems(
  text: Text,
  diagnostics: readonly Diagnostic[],
  numberPrefix = '',
  withWarnings = false,
): EditorProblem[] {
  const last = withWarnings ? WARNING_SEVERITY : ERROR_SEVERITY;
  return diagnostics
    .filter((diagnostic) => (diagnostic.severity ?? ERROR_SEVERITY) <= last)
    .map(({ range, message, code, severity, data }) => {
      const from = offsetAt(text, range.start);
      return {
        from,
        to: Math.max(from, offsetAt(text, range.end)),
        code: typeof code === 'number' ? formatCode(code, numberPrefix) : (code ?? ''),
        ...(isWebProblem(data) ? { message: '', problem: data } : { message }),
        severity: severity === WARNING_SEVERITY ? ('warning' as const) : ('error' as const),
      };
    });
}

function formatCode(code: number, numberPrefix: string): string {
  const angular = ANGULAR_CODE.exec(`${code}`);
  return angular ? `NG${angular[1]}` : `${numberPrefix}${code}`;
}

export function toCodeErrors(
  path: string,
  text: Text,
  problems: readonly EditorProblem[],
  source: ErrorSource,
): CodeError[] {
  return problems.map(({ from, to, ...problem }) => {
    const column = positionAt(text, from).character + 1;
    return { path, ...problemLines(text, from, to), column, ...problem, source };
  });
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}
