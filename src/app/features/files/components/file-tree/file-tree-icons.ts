import { IconName } from '../../../../shared/icon/icon';
import { TreeRow } from './file-tree-rows';

const BY_EXTENSION: ReadonlyMap<string, IconName> = new Map(
  (
    [
      ['file-code', ['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'html', 'css', 'scss', 'rs', 'java', 'py', 'sh', 'xml']],
      ['file-braces', ['json', 'jsonc', 'lock', 'toml', 'yaml', 'yml']],
      ['file-text', ['md', 'txt']],
    ] satisfies [IconName, string[]][]
  ).flatMap(([icon, extensions]) => extensions.map((extension) => [extension, icon] as const)),
);

export function treeIcon({ kind, name, expanded }: TreeRow): IconName | null {
  if (kind === 'folder') {
    return expanded ? 'folder-open' : 'folder';
  }
  if (kind !== 'file') {
    return null;
  }
  return BY_EXTENSION.get(name.slice(name.lastIndexOf('.') + 1).toLowerCase()) ?? 'file';
}
