import { openContainingFolder } from '../../../../../data/files/actions/file-actions';
import { relativePath } from '../../../../../data/values/paths/file-paths';

export async function runEntryAction(action: string, path: string, root: string): Promise<void> {
  if (action === 'copy-path') {
    await navigator.clipboard.writeText(path);
  } else if (action === 'copy-relative') {
    await navigator.clipboard.writeText(relativePath(path, root));
  } else if (action === 'reveal') {
    await openContainingFolder(path);
  }
}
