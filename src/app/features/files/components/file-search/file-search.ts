import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { listProjectFiles } from '../../../../data/search/project-search';
import { sortFilesByQuery } from '../../../../data/search/file-name-search';
import { fileName, joinPath } from '../../../../data/values/paths/file-paths';
import { Icon } from '../../../../shared/icon/icon';
import { EditorReveal } from '../../../editor/logic/editor-reveal';

@Component({
  selector: 'nt-file-search',
  imports: [Icon],
  templateUrl: './file-search.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'file-search' },
})
export class FileSearch {
  private readonly store = inject(DataStore);
  private readonly reveal = inject(EditorReveal);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly files = signal<string[]>([]);

  readonly root = input.required<string>();
  readonly typed = output<boolean>();
  readonly closed = output<void>();

  protected readonly query = signal('');
  protected readonly failure = signal<string | null>(null);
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
    afterNextRender(() => {
      this.field().nativeElement.focus();
      void this.load();
    });
  }

  protected write(query: string): void {
    this.query.set(query);
    this.typed.emit(!!query.trim());
  }

  protected move(event: Event, step: number): void {
    event.preventDefault();
    const last = this.results().length - 1;
    this.selected.update((index) => Math.min(Math.max(index + step, 0), Math.max(last, 0)));
  }

  protected async open(relative: string | undefined): Promise<void> {
    if (relative === undefined) {
      return;
    }
    const project = this.root();
    const path = joinPath(project, relative);
    if (!(await this.store.openTab(project, path))) {
      this.failure.set('No se ha podido abrir el archivo.');
      return;
    }
    this.closed.emit();
    this.reveal.request({ project, path, position: null });
  }

  private async load(): Promise<void> {
    try {
      this.files.set(await listProjectFiles(this.root()));
    } catch (error) {
      this.failure.set(String(error));
    }
  }
}
