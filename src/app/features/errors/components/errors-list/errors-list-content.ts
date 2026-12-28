import { parseTextContents } from '../../../../data/files/contents/text-contents';
import { FileContents } from '../../../../data/models';

export async function errorFileContent(
  edited: string | null,
  draft: string | null,
  read: () => Promise<FileContents>,
): Promise<string | null> {
  if (edited !== null) {
    return edited;
  }
  if (draft !== null) {
    return parseTextContents(draft).content;
  }
  const file = await read().catch(() => null);
  return file?.kind === 'text' ? parseTextContents(file.text).content : null;
}
