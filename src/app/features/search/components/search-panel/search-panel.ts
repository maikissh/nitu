import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterEveryRender,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { TextMatch } from '../../../../data/models';
import { sortFilesByQuery } from '../../../../data/search/file-name-search';
import { listProjectFiles, searchText } from '../../../../data/search/project-search';
import { Icon } from '../../../../shared/icon/icon';
import { scrollTopShowing, visibleIndexes } from '../../../../shared/list-window/list-window';
import { SearchMode } from '../../logic/search-requests';
import { searchKeyTarget } from './search-panel-keys';
import { SearchRow, buildFileRows, buildTextRows } from './search-panel-rows';
import { SearchPanelText } from './search-panel-text';
import { texts } from '../../../../texts/texts';
import { failureText } from '../../../../texts/failures';
import { Button } from '../../../../shared/button/button';

@Component({
  selector: 'nt-search-panel',
  imports: [Button, Icon],
  templateUrl: './search-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'search-panel' },
})
export class SearchPanel {
  readonly root = input.required<string>();
  readonly mode = input.required<SearchMode>();
  readonly modeChange = output<SearchMode>();
  readonly fileChosen = output<string>();
  readonly matchChosen = output<TextMatch>();

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly files = signal<string[] | null>(null);
  private readonly filesFailure = signal<{ error: unknown } | null>(null);
  private readonly text = new SearchPanelText((query) => searchText(this.root(), query));
  private readonly scrollTop = signal(0);
  private readonly viewportSize = signal(0);
  private readonly rowSize = signal(0);
  private listing = false;

  protected readonly texts = texts;
  protected readonly modes = computed<readonly { id: SearchMode; label: string }[]>(() => [
    { id: 'name', label: texts().search.byName },
    { id: 'text', label: texts().search.byText },
  ]);
  protected readonly query = signal('');
  private readonly fileMatches = computed(() => {
    const files = this.files();
    return files ? sortFilesByQuery(files, this.query()) : [];
  });
  private readonly textMatches = computed(() => {
    const results = this.text.results();
    return results.kind === 'done' ? results.matches : [];
  });
  protected readonly rows = computed(() =>
    this.mode() === 'name' ? buildFileRows(this.fileMatches()) : buildTextRows(this.textMatches()),
  );
  private readonly optionRows = computed(() =>
    this.rows().flatMap((row, index) => (row.kind === 'header' ? [] : [index])),
  );
  protected readonly optionCount = computed(() => this.optionRows().length);
  protected readonly selected = linkedSignal({ source: this.rows, computation: () => 0 });
  protected readonly activeId = computed(() =>
    this.optionCount() ? `search-option-${this.selected()}` : null,
  );
  protected readonly shown = computed(() => {
    const rows = this.rows();
    return visibleIndexes(
      rows.length,
      this.rowSize(),
      this.scrollTop(),
      this.viewportSize(),
      this.optionRows()[this.selected()] ?? -1,
    ).map((index) => ({ index, row: rows[index] }));
  });
  protected readonly failure = computed(() => {
    const results = this.text.results();
    const failed =
      this.mode() === 'name'
        ? this.filesFailure()
        : results.kind === 'failed'
          ? { error: results.reason }
          : null;
    return failed === null ? null : texts().search.failed(failureText(failed.error));
  });
  protected readonly message = computed(() => {
    if (this.failure() !== null) {
      return null;
    }
    if (this.mode() === 'name') {
      if (this.files() === null) {
        return texts().search.searching;
      }
      return this.optionCount() ? null : texts().search.nothingFound;
    }
    const results = this.text.results();
    if (results.kind === 'short') {
      return texts().search.tooShort;
    }
    if (results.kind === 'searching') {
      return texts().search.searching;
    }
    if (results.kind !== 'done') {
      return null;
    }
    if (results.cut) {
      return results.cut === 'matches' ? texts().search.tooManyMatches : texts().search.tookTooLong;
    }
    return results.matches.length ? null : texts().search.nothingFound;
  });

  constructor() {
    effect(() => {
      const mode = this.mode();
      const query = this.query();
      untracked(() => {
        this.text.ask(mode === 'text' ? query : '');
        if (mode === 'name') {
          void this.listFiles();
        }
      });
    });
    effect(() => {
      this.mode();
      untracked(() => this.field().nativeElement.focus());
    });
    afterRenderEffect(() => {
      this.rows();
      untracked(() => {
        this.list().nativeElement.scrollTop = 0;
        this.scrollTop.set(0);
      });
    });
    afterEveryRender(() => {
      const row = this.list().nativeElement.querySelector<HTMLElement>('.search-panel__row');
      if (row?.offsetHeight) {
        this.rowSize.set(row.offsetHeight);
      }
    });

    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.text.ask(''));
    afterNextRender(() => {
      const observer = new ResizeObserver(() =>
        this.viewportSize.set(this.list().nativeElement.clientHeight),
      );
      observer.observe(this.list().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected chooseMode(mode: SearchMode): void {
    this.modeChange.emit(mode);
    this.field().nativeElement.focus();
  }

  protected onQuery(): void {
    this.query.set(this.field().nativeElement.value);
  }

  protected onScroll(): void {
    this.scrollTop.set(this.list().nativeElement.scrollTop);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.isComposing) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      this.choose(this.selected());
      return;
    }
    const page = Math.max(1, Math.floor(this.viewportSize() / (this.rowSize() || 1)) - 1);
    const target = searchKeyTarget(this.optionCount(), this.selected(), event.key, page);
    if (target === null) {
      return;
    }
    event.preventDefault();
    this.selected.set(target);
    this.reveal(this.optionRows()[target]);
  }

  protected choose(option: number): void {
    if (this.mode() === 'name') {
      const match = this.fileMatches()[option];
      if (match) {
        this.fileChosen.emit(match.path);
      }
    } else {
      const match = this.textMatches()[option];
      if (match) {
        this.matchChosen.emit(match);
      }
    }
  }

  protected optionId(row: SearchRow): string | null {
    return row.kind === 'header' ? null : `search-option-${row.option}`;
  }

  private async listFiles(): Promise<void> {
    if (this.listing) {
      return;
    }
    this.listing = true;
    try {
      this.files.set(await listProjectFiles(this.root()));
    } catch (error) {
      this.filesFailure.set({ error });
    }
  }

  private reveal(index: number | undefined): void {
    if (index === undefined) {
      return;
    }
    const element = this.list().nativeElement;
    const rows = this.rows();
    for (const shown of rows[index - 1]?.kind === 'header' ? [index - 1, index] : [index]) {
      element.scrollTop = scrollTopShowing(
        shown,
        this.rowSize(),
        element.scrollTop,
        element.clientHeight,
      );
    }
    this.scrollTop.set(element.scrollTop);
  }
}
