import { fileName, normalizePath } from '../../../../data/values/paths/file-paths';

export interface TabLabel {
  path: string;
  name: string;
  folder: string | null;
}

export function tabLabels(paths: readonly string[]): TabLabel[] {
  const tabs = paths.map((path) => {
    const separator = path.startsWith('/') ? '/' : '\\';
    const folders = normalizePath(path).split(separator).slice(0, -1);
    return { path, name: fileName(path), folders, separator };
  });
  return tabs.map((tab) => {
    const others = tabs.filter((other) => other !== tab && other.name === tab.name);
    if (others.length === 0) {
      return { path: tab.path, name: tab.name, folder: null };
    }
    const suffix = (folders: string[], depth: number) => folders.slice(-depth).join(tab.separator);
    let depth = 1;
    while (
      depth < tab.folders.length &&
      others.some((other) => suffix(other.folders, depth) === suffix(tab.folders, depth))
    ) {
      depth += 1;
    }
    return { path: tab.path, name: tab.name, folder: suffix(tab.folders, depth) };
  });
}
