import { JavaModule } from '../../../../../data/files/language/language-server';
import { CodeError } from '../../../../../data/models';
import {
  isPathInside,
  isSamePath,
  isWindowsPath,
  joinPath,
  relativePath,
} from '../../../../../data/values/paths/file-paths';
import { pathToUri, uriToPath } from '../../../../../data/values/paths/file-uris';
import { Diagnostic } from '../../servers/protocol/language-text';

const ERROR_SEVERITY = 1;
const TOP = { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } };

export interface Mirror {
  root: string;
  mirror: string;
  modules: readonly JavaModule[];
}

export interface PlacedDiagnostics {
  path: string;
  diagnostics: Diagnostic[];
}

export function isJavaSource(path: string): boolean {
  return /\.java$/i.test(path);
}

export function isJavaBuildFile(path: string): boolean {
  return /(^|[\\/])(pom\.xml|build\.gradle(\.kts)?)$/.test(path);
}

export function declaresSpringBoot(buildFile: string): boolean {
  return buildFile.includes('org.springframework.boot');
}

export function toMirror({ root, mirror }: Mirror, path: string): string {
  return joinPath(mirror, relativePath(path, root));
}

function projectPaths(root: string, mirror: string): (text: string) => string {
  const segments = mirror.split(/[\\/]/).map((segment) => {
    const forms = [segment, encodeURIComponent(segment), segment.replaceAll(' ', '%20')];
    return `(?:${[...new Set(forms)].map(escapePattern).join('|')})`;
  });
  const pattern = new RegExp(`${segments.join('[\\\\/]')}([\\\\/])?`, isWindowsPath(mirror) ? 'gi' : 'g');
  const slashed = root.replaceAll('\\', '/');
  const escaped = pathToUri(root).replace(/^file:\/\/\/?/, isWindowsPath(root) ? '' : '/');
  return (text) =>
    text.replace(pattern, (match, separator: string | undefined) => {
      const written = match.includes('%') ? escaped : match.includes('/') ? slashed : root;
      return !separator || /[\\/]$/.test(written) ? written : written + separator;
    });
}

function escapePattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function placeDiagnostics(
  where: Mirror,
  uri: string,
  diagnostics: readonly Diagnostic[],
): PlacedDiagnostics | null {
  const { root, mirror, modules } = where;
  const found = uriToPath(uri)?.replace(/(?<=.)[\\/]$/, '');
  const base = found && [mirror, root].find((folder) => isSamePath(found, folder) || isPathInside(found, folder));
  if (!found || !base) {
    return null;
  }
  const real = joinPath(root, relativePath(found, base));
  const toProject = projectPaths(root, mirror);
  const module =
    modules.find(({ folder }) => isSamePath(folder, real)) ??
    (isSamePath(real, root) ? modules[0] : undefined);
  return {
    path: module?.buildFile ?? real,
    diagnostics: diagnostics
      .filter(({ severity }) => (severity ?? ERROR_SEVERITY) === ERROR_SEVERITY)
      .map(({ range, message }) => ({
        range: module ? TOP : range,
        message: toProject(message),
        severity: ERROR_SEVERITY,
      })),
  };
}

export function toJavaErrors({ path, diagnostics }: PlacedDiagnostics): CodeError[] {
  return diagnostics.map(({ range: { start, end }, message }) => {
    const last = end.character === 0 ? end.line - 1 : end.line;
    return {
      path,
      line: start.line + 1,
      ...(last > start.line ? { endLine: last + 1 } : {}),
      column: start.character + 1,
      code: '',
      message,
      severity: 'error' as const,
      source: 'java' as const,
    };
  });
}
