import { texts } from '../../../texts/texts';
import { problemMessage } from '../../../texts/web-problems';
import { DiffLine, DiffLineType } from '../../files/git/diff-text';
import { Issue } from '../../issues/github-issues';
import { CodeError } from '../../models';
import { normalizePath } from '../../values/paths/file-paths';

export interface Passage {
  firstLine: number;
  lastLine: number;
  text: string;
}

export interface UnplacedPassage {
  firstLine?: undefined;
  lastLine?: undefined;
  text: string;
}

export type ErrorReport = Pick<CodeError, 'line' | 'endLine' | 'code' | 'message'> & Partial<Pick<CodeError, 'problem' | 'severity'>>;

const CONTROL_CHARACTERS = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g;
const MIN_FENCE = 3;
const FOLDED_MARK = '…';
const SIGNS: Record<DiffLineType, string> = { same: ' ', added: '+', removed: '-' };

export function formatAgentMessage(
  project: string,
  path: string,
  { firstLine, lastLine, text }: Passage | UnplacedPassage,
): string {
  const lines = firstLine === undefined ? '' : `:${formatRange(firstLine, lastLine)}`;
  return `${relativePath(project, path)}${lines}\n${formatBlock('', text)}`;
}

export function formatErrorMessage(
  project: string,
  path: string,
  error: ErrorReport,
  content: string | null,
): string {
  const { line, endLine = line, code, severity } = error;
  const message = problemMessage(error);
  const kind = texts().errors.kind(severity === 'warning');
  const title = cleanText(code ? `${kind} ${code}: ${message}` : `${kind}: ${message}`);
  const header = `${relativePath(project, path)}:${formatRange(line, endLine)}\n${title}\n`;
  const lines = content?.split(/\r\n?|\n/);
  return lines && endLine <= lines.length
    ? header + formatBlock('', lines.slice(line - 1, endLine).join('\n'))
    : header;
}

export function formatIssueMessage({
  number,
  title,
  url,
  body,
}: Pick<Issue, 'number' | 'title' | 'url' | 'body'>): string {
  const header = `Issue #${number}: ${cleanLine(cleanText(title))}\n${cleanLine(url)}\n`;
  return body.trim() ? `${header}\n${cleanText(body).trim()}\n` : header;
}

export function formatDiffMessage(
  project: string,
  path: string,
  lines: readonly (DiffLine | null)[],
): string {
  const relative = relativePath(project, path);
  const now = lines.flatMap((line) => line?.now ?? []);
  const before = lines.flatMap((line) => line?.before ?? []);
  const header = now.length
    ? `${relative}:${formatRange(now[0], now.at(-1)!)} (diff)`
    : `${relative} (diff, ${texts().terminals.message.removedLines(before.length, formatRange(before[0], before.at(-1)!))})`;
  const body = lines
    .map((line) => (line ? `${SIGNS[line.type]}${line.text}` : FOLDED_MARK))
    .join('\n');
  return `${header}\n${formatBlock('diff', body)}`;
}

function formatRange(first: number, last: number): string {
  return first === last ? `${first}` : `${first}-${last}`;
}

function relativePath(project: string, path: string): string {
  return cleanLine(
    normalizePath(path)
      .slice(normalizePath(project).length)
      .replaceAll('\\', '/')
      .replace(/^\/+/, ''),
  );
}

function cleanLine(text: string): string {
  return text.replace(/[\t\n]/g, ' ').replace(CONTROL_CHARACTERS, '');
}

function cleanText(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(CONTROL_CHARACTERS, '');
}

function formatBlock(language: string, text: string): string {
  const clean = cleanText(text);
  const longest = Math.max(0, ...(clean.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(MIN_FENCE, longest + 1));
  return `${fence}${language}\n${clean}\n${fence}\n`;
}
