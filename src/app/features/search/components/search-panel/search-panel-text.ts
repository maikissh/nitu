import { signal } from '@angular/core';

import { TextMatch, TextSearch } from '../../../../data/models';

export const DEBOUNCE_MS = 250;
export const MIN_TEXT_QUERY = 2;

export type TextResults =
  | { kind: 'short' }
  | { kind: 'searching' }
  | { kind: 'done'; matches: TextMatch[]; cut: 'matches' | 'time' | null }
  | { kind: 'failed'; reason: string };

export class SearchPanelText {
  private readonly resultsState = signal<TextResults>({ kind: 'short' });
  private timer: ReturnType<typeof setTimeout> | undefined;
  private query = '';
  private turn = 0;
  private running = false;

  readonly results = this.resultsState.asReadonly();

  constructor(private readonly search: (query: string) => Promise<TextSearch>) {}

  ask(query: string): void {
    if (query === this.query) {
      return;
    }
    this.query = query;
    const turn = ++this.turn;
    clearTimeout(this.timer);
    if (query.length < MIN_TEXT_QUERY) {
      this.cancel();
      this.resultsState.set({ kind: 'short' });
      return;
    }
    this.resultsState.set({ kind: 'searching' });
    this.timer = setTimeout(() => void this.run(query, turn), DEBOUNCE_MS);
  }

  private async run(query: string, turn: number): Promise<void> {
    this.running = true;
    let results: TextResults | null = null;
    try {
      const found = await this.search(query);
      if (found.kind === 'finished') {
        results = { kind: 'done', matches: found.matches, cut: found.cut };
      }
    } catch (error) {
      results = { kind: 'failed', reason: String(error) };
    }
    if (turn === this.turn) {
      this.running = false;
      if (results) {
        this.resultsState.set(results);
      }
    }
  }

  private cancel(): void {
    if (this.running) {
      this.running = false;
      void this.search('').catch(() => undefined);
    }
  }
}
