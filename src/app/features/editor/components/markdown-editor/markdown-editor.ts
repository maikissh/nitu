import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { EditorDocument } from '../../logic/documents/editor-document';
import { EditorDocuments } from '../../logic/documents/editor-documents';
import { splitFrontMatter } from '../../logic/markdown/front-matter';
import {
  FormatAction,
  MarkdownDocument,
  createMarkdownDocument,
} from '../../logic/markdown/markdown-document';

interface Tool {
  action: FormatAction;
  label: string;
  text?: string;
  icon?: IconName;
  starts?: boolean;
}

const TOOLS: readonly Tool[] = [
  { action: 'paragraph', label: 'Texto normal', text: '¶' },
  { action: 'heading-1', label: 'Título 1', text: 'H1' },
  { action: 'heading-2', label: 'Título 2', text: 'H2' },
  { action: 'heading-3', label: 'Título 3', text: 'H3' },
  { action: 'bold', label: 'Negrita', text: 'N', starts: true },
  { action: 'italic', label: 'Cursiva', text: 'K' },
  { action: 'strike', label: 'Tachado', text: 'S' },
  { action: 'code', label: 'Código', icon: 'code' },
  { action: 'bullet-list', label: 'Lista', icon: 'list', starts: true },
  { action: 'ordered-list', label: 'Lista numerada', icon: 'list-ordered' },
  { action: 'task-list', label: 'Lista de tareas', icon: 'list-checks' },
  { action: 'quote', label: 'Cita', icon: 'quote', starts: true },
];

@Component({
  selector: 'nt-markdown-editor',
  imports: [Button, Icon],
  templateUrl: './markdown-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'markdown-editor' },
})
export class MarkdownEditor {
  private readonly documents = inject(EditorDocuments);
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  private view: MarkdownDocument | null = null;
  private shown: EditorDocument | null = null;
  private build = 0;

  readonly document = input.required<EditorDocument>();

  protected readonly tools = TOOLS;
  protected readonly failed = signal(false);

  constructor() {
    afterRenderEffect(() => {
      const document = this.document();
      document.revision();
      untracked(() => void this.render(document));
    });
    inject(DestroyRef).onDestroy(() => {
      this.build++;
      void this.view?.destroy();
    });
  }

  protected format(action: FormatAction): void {
    this.view?.format(action);
  }

  protected keepHere(event: Event): void {
    if ((event.target as HTMLElement).closest('a')) {
      event.preventDefault();
    }
  }

  protected keepScroll(): void {
    if (this.shown) {
      this.shown.formattedScroll = this.page().nativeElement.scrollTop;
    }
  }

  private async render(document: EditorDocument): Promise<void> {
    const build = ++this.build;
    const page = this.page().nativeElement;
    this.shown = null;
    await this.view?.destroy();
    this.view = null;
    if (build !== this.build || !document.state) {
      return;
    }
    page.replaceChildren();
    const root = page.appendChild(window.document.createElement('div'));
    const { head, body } = splitFrontMatter(document.state.doc.toString());
    try {
      const view = await createMarkdownDocument(
        root,
        body,
        `Contenido de ${fileName(document.path)}`,
        (text) => {
          if (build === this.build) {
            this.documents.edit(document, head + text);
          }
        },
      );
      if (build !== this.build) {
        await view.destroy();
        return;
      }
      this.view = view;
      this.failed.set(false);
      page.scrollTop = document.formattedScroll;
      this.shown = document;
    } catch {
      this.failed.set(true);
    }
  }
}
