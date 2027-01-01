import { IconName } from '../../../../../shared/icon/icon';
import { fileIcon } from '../../../logic/file-icons';
import { TreeRow } from './file-tree-rows';

export function treeIcon({ kind, name, expanded }: TreeRow): IconName | null {
  if (kind === 'folder') {
    return expanded ? 'folder-open' : 'folder';
  }
  if (kind !== 'file') {
    return null;
  }
  return fileIcon(name);
}
