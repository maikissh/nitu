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

import { openPreview } from '../../../../data/files/contents/preview';
import { fileName } from '../../../../data/values/paths/file-paths';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { failureText } from '../../../../texts/failures';
import { EditorDocument } from '../../logic/documents/contents/editor-document';
import { EditorDocuments } from '../../logic/documents/registry/editor-documents';
import { ViewKind } from '../../logic/view/setup/view-kind';
import { ImageView } from '../image-view/image-view';

@Component({
  selector: 'nt-file-preview',
  imports: [Icon, ImageView],
  templateUrl: './file-preview.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'file-preview' },
})
export class FilePreview {
  protected readonly texts = texts;
  private readonly documents = inject(EditorDocuments);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly address = signal<string | null>(null);

  readonly document = input.required<EditorDocument>();
  readonly kind = input.required<ViewKind>();
  readonly reloads = input.required<number>();

  private readonly failure = signal<{ error: unknown } | null>(null);
  protected readonly errorMessage = computed(() => {
    const failure = this.failure();
    return failure ? failureText(failure.error) : null;
  });
  private readonly url = computed(() => {
    const address = this.address();
    const version = `${this.reloads()}-${this.documents.writes()}-${this.document().revision()}`;
    return address === null ? null : `${address}?v=${version}`;
  });
  protected readonly page = computed(() => this.frameUrl('html'));
  protected readonly pdf = computed(() => this.frameUrl('pdf'));
  protected readonly image = computed(() => {
    const kind = this.kind();
    return kind === 'image' || kind === 'svg' ? this.url() : null;
  });
  protected readonly name = computed(() => fileName(this.document().path));

  constructor() {
    effect(() => {
      const { project, path } = this.document();
      untracked(() => void this.open(project, path));
    });
  }

  private frameUrl(kind: ViewKind): SafeResourceUrl | null {
    const url = this.url();
    return this.kind() !== kind || url === null
      ? null
      : this.sanitizer.bypassSecurityTrustResourceUrl(url);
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
      this.failure.set({ error });
    }
  }
}
