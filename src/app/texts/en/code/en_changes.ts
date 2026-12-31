import type { changes as base } from '../../es/code/es_changes';

export const changes: typeof base = {
  listLabel: 'Changed files',
  none: 'No changes since the last commit',
  noRepository: 'This folder isn’t a git repository',
  noGit: 'Git wasn’t found',
  kinds: { modified: 'modified', new: 'new', deleted: 'deleted' },
  renamedTitle: (path: string) => `Previously: ${path}`,
  renamed: (path: string) => `previously ${path}`,
  lineCounts: (added: number, removed: number) =>
    `${added} ${added === 1 ? 'line' : 'lines'} added, ${removed} removed`,
  openFile: 'Open file',
  diffMessages: {
    unchanged: 'No changes since the last commit',
    'not-text': 'Not a text file: its diff can’t be shown',
    'too-large': 'Too large to show its diff: it’s over 10 MiB',
  },
  diffOf: (name: string) => `Changes in ${name}`,
  unfoldHint: 'Press Enter or click to expand',
  unchangedLines: (count: number) => `${count} unchanged ${count === 1 ? 'line' : 'lines'}`,
};
