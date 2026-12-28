import { openContainingFolder } from '../../../../data/files/actions/file-actions';

export async function runEntryAction(action: string, path: string, root: string): Promise<void> {
  if (action === 'copy-path') {
    await navigator.clipboard.writeText(path);
  } else if (action === 'copy-relative') {
    await navigator.clipboard.writeText(path.slice(root.length + 1));
  } else if (action === 'reveal') {
    await openContainingFolder(path);
  }
}
