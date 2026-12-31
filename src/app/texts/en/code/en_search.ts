import type { search as base } from '../../es/code/es_search';

export const search: typeof base = {
  modeLabel: 'Search mode',
  byName: 'By name',
  byText: 'By text',
  fileName: 'File name',
  textToFind: 'Text to find',
  results: 'Results',
  searching: 'Searching…',
  nothingFound: 'No results',
  tooShort: 'Type at least 2 characters.',
  tooManyMatches: 'Results cut: only the first 2,000 are shown.',
  tookTooLong: 'Results cut: the search took over 15 seconds.',
  failed: (reason: string) => `Couldn’t search. ${reason}`,
  inFolder: ', in ',
  line: 'Line ',
  inFile: (path: string) => `, in ${path}`,
};
