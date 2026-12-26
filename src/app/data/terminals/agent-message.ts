import { normalizePath } from '../values/paths/file-paths';

export interface Passage {
  firstLine: number;
  lastLine: number;
  text: string;
}

const CONTROL_CHARACTERS = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g;
const MIN_FENCE = 3;

export function formatAgentMessage(
  project: string,
  path: string,
  { firstLine, lastLine, text }: Passage,
): string {
  const lines = firstLine === lastLine ? `${firstLine}` : `${firstLine}-${lastLine}`;
  const relative = normalizePath(path)
    .slice(normalizePath(project).length)
    .replaceAll('\\', '/')
    .replace(/^\/+/, '')
    .replace(/[\t\n]/g, ' ')
    .replace(CONTROL_CHARACTERS, '');
  const clean = text.replace(/\r\n?/g, '\n').replace(CONTROL_CHARACTERS, '');
  const longest = Math.max(0, ...(clean.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(MIN_FENCE, longest + 1));
  return `${relative}:${lines}\n${fence}\n${clean}\n${fence}\n`;
}
