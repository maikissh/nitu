import type { notices as base } from '../../es/general/es_notices';

export const notices: typeof base = {
  draftFailed: 'Couldn’t keep your unsaved text. Save your files before closing Nitu.',
  damaged: (backupPath: string) =>
    `The saved data was damaged. It was moved to ${backupPath} and Nitu started from scratch.`,
  unreadable: (reason: string) =>
    `Couldn’t read the saved data (${reason}). Nothing will be saved in this session.`,
  damagedDrafts: (backupPaths: readonly string[]) =>
    `Some unsaved text was damaged. It was moved to ${backupPaths.join(', ')}.`,
  unreadableDrafts: (reason: string) =>
    `Couldn’t read your unsaved text (${reason}). It won’t be kept in this session.`,
};
