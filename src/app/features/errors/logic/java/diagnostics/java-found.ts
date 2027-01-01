import { CodeError } from '../../../../../data/models';
import { comparablePath, isSamePath } from '../../../../../data/values/paths/file-paths';
import { PlacedDiagnostics, toJavaErrors } from './java-diagnostics';

export function mergeFoundErrors(
  found: readonly PlacedDiagnostics[],
  previous: readonly CodeError[],
): CodeError[] {
  const reported = new Set(found.map(({ path }) => comparablePath(path)));
  const before = previous.filter(({ path }) => !reported.has(comparablePath(path)));
  return [...before, ...found.flatMap(toJavaErrors)];
}

export function diagnosticsFor(found: readonly PlacedDiagnostics[], path: string) {
  const placed = found.filter((each) => isSamePath(each.path, path));
  return placed.length ? placed.flatMap((each) => each.diagnostics) : null;
}
