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

import { DraftsStore } from '../../../../data/store/drafts-store';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { DocumentSaving } from '../../logic/documents/disk/document-saving';
import { EditorDocument } from '../../logic/documents/contents/editor-document';
import { EditorDocuments } from '../../logic/documents/registry/editor-documents';
import { EditorReveal } from '../../logic/view/panels/editor-reveal';
import { EditorViews } from '../../logic/view/setup/editor-views';
import { viewKindOf } from '../../logic/view/setup/view-kind';
import { CodeEditor } from '../code-editor/code-editor';
import { FilePreview } from '../file-preview/file-preview';
import { MarkdownEditor } from '../markdown-editor/markdown-editor';

const COPIED_MS = 1500;

@Component({
  selector: 'nt-editor-view',
  imports: [Button, CodeEditor, FilePreview, Icon, MarkdownEditor],
  templateUrl: './editor-view.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'l-flex l-flex--column l-flex--fill',
    role: 'tabpanel',
    '[id]': 'panelId()',
    '[attr.aria-labelledby]': 'labelledBy()',
  },
})
export class EditorView {
  protected readonly texts = texts;
  private readonly draftsStore = inject(DraftsStore);
  private readonly documents = inject(EditorDocuments);
  private readonly views = inject(EditorViews);
  private readonly saving = inject(DocumentSaving);
  private readonly reveal = inject(EditorReveal);

  readonly project = input.required<string>();
  readonly path = input.required<string>();
  readonly panelId = input.required<string>();
  readonly labelledBy = input.required<string | null>();

  protected readonly current = signal<EditorDocument | null>(null);
  protected readonly reloads = signal(0);
  protected readonly copied = signal<string | null>(null);
  protected readonly unsaved = computed(() => {
    const document = this.current();
    return !!document && this.draftsStore.hasDraft(document.project, document.path);
  });
  protected readonly changedOnDisk = computed(
    () => this.unsaved() && !!this.current()?.changedOnDisk(),
  );
  protected readonly kind = computed(() => {
    const document = this.current();
    return document && viewKindOf(document.path);
  });
  protected readonly rendered = computed(() => {
    const document = this.current();
    const kind = this.kind();
    if (!document || !kind) {
      return false;
    }
    return kind === 'image' || kind === 'pdf' || this.views.isRendered(document.project, document.path);
  });
  protected readonly renderedDocument = computed(() => {
    const document = this.current();
    const needsText = this.kind() === 'markdown' || this.kind() === 'html';
    return this.rendered() && (!needsText || document?.status() === 'ready') ? document : null;
  });

  constructor() {
    const shown = computed(() => JSON.stringify([this.project(), this.path()]));
    effect(() => {
      const [project, path] = JSON.parse(shown()) as [string, string];
      untracked(() => this.current.set(this.documents.open(project, path)));
    });
    effect(() => {
      const request = this.reveal.target();
      untracked(() => {
        if (!request) {
          return;
        }
        if (request.position) {
          this.views.showCodeOnce(request.project, request.path);
        } else if (this.views.isRendered(request.project, request.path)) {
          this.reveal.finish();
        }
      });
    });
  }

  protected async copyPath(path: string): Promise<void> {
    await navigator.clipboard.writeText(path);
    this.copied.set(path);
    setTimeout(() => this.copied.set(null), COPIED_MS);
  }

  protected reload(): void {
    void this.documents.refresh();
    this.reloads.update((count) => count + 1);
  }

  protected loadFromDisk({ project, path, view }: EditorDocument): void {
    view?.focus();
    void this.saving.takeDisk(project, path);
  }

  protected keepMine(document: EditorDocument): void {
    this.documents.keepMine(document);
    document.view?.focus();
  }

  protected show(rendered: boolean): void {
    const document = this.current();
    if (document) {
      this.views.show(document.project, document.path, rendered);
    }
  }
}
