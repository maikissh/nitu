import { IconName } from '../../../shared/icon/icon';

const BY_EXTENSION: ReadonlyMap<string, IconName> = new Map(
  (
    [
      ['file-code', ['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'html', 'css', 'scss', 'rs', 'java', 'py', 'sh', 'xml']],
      ['file-braces', ['json', 'jsonc', 'lock', 'toml', 'yaml', 'yml']],
      ['file-text', ['md', 'txt']],
    ] satisfies [IconName, string[]][]
  ).flatMap(([icon, extensions]) => extensions.map((extension) => [extension, icon] as const)),
);

export function fileIcon(name: string): IconName {
  return BY_EXTENSION.get(name.slice(name.lastIndexOf('.') + 1).toLowerCase()) ?? 'file';
}
