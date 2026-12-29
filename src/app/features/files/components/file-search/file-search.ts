import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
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

import { DataStore } from '../../../../data/data-store';
import { listProjectFiles } from '../../../../data/search/project-search';
import { sortFilesByQuery } from '../../../../data/search/file-name-search';
import { fileName, joinPath } from '../../../../data/values/paths/file-paths';
import { Icon } from '../../../../shared/icon/icon';
import { EditorReveal } from '../../../editor/logic/view/editor-reveal';
import { texts } from '../../../../texts/texts';
import { failureText } from '../../../../texts/failures';

type Failure = { kind: 'not-opened' } | { kind: 'error'; error: unknown };

@Component({
  selector: 'nt-file-search',
  imports: [Icon],
  templateUrl: './file-search.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'file-search' },
})
export class FileSearch {
  protected readonly texts = texts;
  private readonly store = inject(DataStore);
  private readonly reveal = inject(EditorReveal);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly files = signal<string[]>([]);

  readonly root = input.required<string | null>();
  readonly typed = output<boolean>();

  protected readonly query = signal('');
  private readonly failure = signal<Failure | null>(null);
  protected readonly errorMessage = computed(() => {
    const failure = this.failure();
    if (!failure) {
      return null;
    }
    return failure.kind === 'not-opened' ? texts().files.notOpened : failureText(failure.error);
  });
  protected readonly results = computed(() => {
    if (!this.query().trim()) {
      return [];
    }
    return sortFilesByQuery(this.files(), this.query()).map(({ path }) => {
      const name = fileName(path);
      return { path, name, folder: path.slice(0, -name.length - 1) };
    });
  });
  protected readonly selected = linkedSignal({ source: this.query, computation: () => 0 });

  constructor() {
    effect(() => {
      this.root();
      untracked(() => {
        this.files.set([]);
        this.write('');
      });
    });
  }

  focus(): void {
    this.field().nativeElement.focus();
  }

  clear(): void {
    this.write('');
  }

  protected close(): void {
    this.write('');
    this.field().nativeElement.blur();
  }

  protected write(query: string): void {
    this.failure.set(null);
    this.query.set(query);
    this.typed.emit(!!query.trim());
  }

  protected move(event: Event, step: number): void {
    event.preventDefault();
    const last = this.results().length - 1;
    this.selected.update((index) => Math.min(Math.max(index + step, 0), Math.max(last, 0)));
  }

  protected async open(relative: string | undefined): Promise<void> {
    const project = this.root();
    if (relative === undefined || project === null) {
      return;
    }
    const path = joinPath(project, relative);
    if (!(await this.store.openTab(project, path))) {
      this.failure.set({ kind: 'not-opened' });
      return;
    }
    this.write('');
    this.reveal.request({ project, path, position: null });
  }

  protected async load(): Promise<void> {
    const root = this.root();
    if (root === null) {
      return;
    }
    try {
      const files = await listProjectFiles(root);
      if (root === this.root()) {
        this.files.set(files);
      }
    } catch (error) {
      this.failure.set({ kind: 'error', error });
    }
  }
}
