import { TextSearch } from '../../../../data/models';
import { DEBOUNCE_MS, SearchPanelText } from './search-panel-text';

describe('SearchPanelText', () => {
  let asked: string[];
  let answers: ((found: TextSearch) => void)[];
  let text: SearchPanelText;

  const finished: TextSearch = { kind: 'finished', matches: [], cut: null };

  beforeEach(() => {
    vi.useFakeTimers();
    asked = [];
    answers = [];
    text = new SearchPanelText((query) => {
      asked.push(query);
      return new Promise((answer) => answers.push(answer));
    });
  });

  afterEach(() => vi.useRealTimers());

  it('does not search below two characters', () => {
    text.ask('a');
    vi.advanceTimersByTime(DEBOUNCE_MS);

    expect(asked).toEqual([]);
    expect(text.results()).toEqual({ kind: 'short' });
  });

  it('searches once, when the typing stops', () => {
    text.ask('ab');
    vi.advanceTimersByTime(DEBOUNCE_MS - 1);
    text.ask('abc');
    vi.advanceTimersByTime(DEBOUNCE_MS);

    expect(asked).toEqual(['abc']);
    expect(text.results()).toEqual({ kind: 'searching' });
  });

  it('ignores the answer to an older query', async () => {
    text.ask('ab');
    vi.advanceTimersByTime(DEBOUNCE_MS);
    text.ask('abc');
    vi.advanceTimersByTime(DEBOUNCE_MS);

    answers[0](finished);
    await vi.advanceTimersByTimeAsync(0);
    expect(text.results()).toEqual({ kind: 'searching' });

    answers[1](finished);
    await vi.advanceTimersByTimeAsync(0);
    expect(text.results()).toEqual({ kind: 'done', matches: [], cut: null });
  });

  it('cancels the running search when the query gets too short', () => {
    text.ask('ab');
    vi.advanceTimersByTime(DEBOUNCE_MS);
    text.ask('');

    expect(asked).toEqual(['ab', '']);
  });

  it('keeps the reason of a failure', async () => {
    text = new SearchPanelText(() => Promise.reject('No se encuentra la carpeta'));
    text.ask('ab');
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

    expect(text.results()).toEqual({ kind: 'failed', reason: 'No se encuentra la carpeta' });
  });
});
