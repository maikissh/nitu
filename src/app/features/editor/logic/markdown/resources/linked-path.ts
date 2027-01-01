import { isPathInside, joinPath, parentFolder } from '../../../../../data/values/paths/file-paths';

const REMOTE = /^([a-z][a-z\d+.-]*:|\/\/)/i;

export function linkedPath(project: string, file: string, source: string): string | null {
  const written = decoded(source.trim().split(/[?#]/, 1)[0]);
  if (!written || REMOTE.test(source.trim())) {
    return null;
  }
  const start = /^[\\/]/.test(written) ? project : parentFolder(file);
  const path = written
    .split(/[\\/]/)
    .filter((segment) => segment !== '' && segment !== '.')
    .reduce(
      (folder, segment) => (segment === '..' ? parentFolder(folder) : joinPath(folder, segment)),
      start,
    );
  return isPathInside(path, project) ? path : null;
}

function decoded(address: string): string {
  try {
    return decodeURIComponent(address);
  } catch {
    return address;
  }
}
