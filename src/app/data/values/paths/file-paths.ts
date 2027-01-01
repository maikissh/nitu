const WINDOWS_PATH = /^([a-z]:[\\/]|\\\\)/i;

export function isAbsolutePath(path: string): boolean {
  return path.startsWith('/') || WINDOWS_PATH.test(path);
}

export function isWindowsPath(path: string): boolean {
  return WINDOWS_PATH.test(path);
}

export function normalizePath(path: string): string {
  const windows = WINDOWS_PATH.test(path);
  const separator = windows ? '\\' : '/';
  const slashed = windows ? path.replaceAll('/', separator) : path;
  const root = rootOf(slashed, windows);
  const segments = slashed
    .slice(root.length)
    .split(separator)
    .filter((segment) => segment !== '' && segment !== '.');
  return root + segments.join(separator);
}

export function joinPath(folder: string, relative: string): string {
  const separator = WINDOWS_PATH.test(folder) ? '\\' : '/';
  return normalizePath(folder + separator + relative);
}

export function fileName(path: string): string {
  const normalized = normalizePath(path);
  const separator = WINDOWS_PATH.test(path) ? '\\' : '/';
  return normalized.slice(normalized.lastIndexOf(separator) + 1) || normalized;
}

export function splitRelativePath(path: string): { name: string; folder: string } {
  const separator = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return { name: path.slice(separator + 1), folder: path.slice(0, Math.max(separator, 0)) };
}

export function isSamePath(first: string, second: string): boolean {
  return comparablePath(first) === comparablePath(second);
}

export function isPathInside(path: string, folder: string): boolean {
  const child = comparablePath(path);
  const parent = comparablePath(folder);
  const prefix = /[\\/]$/.test(parent) ? parent : parent + (WINDOWS_PATH.test(parent) ? '\\' : '/');
  return (
    child !== parent &&
    child.startsWith(prefix) &&
    !child.slice(prefix.length).split(/[\\/]/).includes('..')
  );
}

function rootOf(path: string, windows: boolean): string {
  if (!windows) {
    return path.startsWith('/') ? '/' : '';
  }
  return path.startsWith('\\\\') ? '\\\\' : `${path.charAt(0).toUpperCase()}:\\`;
}

export function comparablePath(path: string): string {
  const normalized = normalizePath(path);
  return WINDOWS_PATH.test(normalized) ? normalized.toLowerCase() : normalized;
}

export function parentFolder(path: string): string {
  const parent = path.slice(0, Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')));
  return /^[a-z]:$/i.test(parent) ? parent + path.charAt(parent.length) : parent;
}

export function relativePath(path: string, folder: string): string {
  return normalizePath(path).slice(normalizePath(folder).length).replace(/^[\\/]/, '');
}

export function stemLength(name: string): number {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? dot : name.length;
}
