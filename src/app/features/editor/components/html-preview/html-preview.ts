import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { openPreview } from '../../../../data/files/preview';
import { Icon } from '../../../../shared/icon/icon';
import { EditorDocument, EditorDocuments } from '../../logic/editor-documents';

@Component({
  selector: 'nt-html-preview',
  imports: [Icon],
  templateUrl: './html-preview.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'html-preview' },
})
export class HtmlPreview {
  private readonly documents = inject(EditorDocuments);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly address = signal<string | null>(null);

  readonly document = input.required<EditorDocument>();
  readonly reloads = input.required<number>();

  protected readonly failure = signal<string | null>(null);
  protected readonly source = computed<SafeResourceUrl | null>(() => {
    const address = this.address();
    const version = `${this.reloads()}-${this.documents.writes()}-${this.document().revision()}`;
    return address === null
      ? null
      : this.sanitizer.bypassSecurityTrustResourceUrl(`${address}?v=${version}`);
  });

  constructor() {
    effect(() => {
      const { project, path } = this.document();
      untracked(() => void this.open(project, path));
    });
  }

  private async open(project: string, path: string): Promise<void> {
    this.address.set(null);
    this.failure.set(null);
    try {
      const address = await openPreview(project, path);
      if (this.document().path === path) {
        this.address.set(address);
      }
    } catch (error) {
      this.failure.set(String(error));
    }
  }
}
