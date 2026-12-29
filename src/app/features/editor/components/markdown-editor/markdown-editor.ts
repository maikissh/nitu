import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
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
  glyph?: string;
  icon?: IconName;
  starts?: boolean;
}

const TOOLS: readonly Tool[] = [
  { action: 'paragraph', glyph: '¶' },
  { action: 'heading-1', glyph: 'H1' },
  { action: 'heading-2', glyph: 'H2' },
  { action: 'heading-3', glyph: 'H3' },
  { action: 'bold', starts: true },
  { action: 'italic' },
  { action: 'strike', glyph: 'S' },
  { action: 'code', icon: 'code' },
  { action: 'bullet-list', icon: 'list', starts: true },
  { action: 'ordered-list', icon: 'list-ordered' },
  { action: 'task-list', icon: 'list-checks' },
  { action: 'quote', icon: 'quote', starts: true },
];

function toolTexts(tool: Tool): Tool & { label: string; text?: string } {
  const { code, tools, boldGlyph, italicGlyph } = texts().editor;
  const label = tool.action === 'code' ? code : tools[tool.action];
  const glyphs: Partial<Record<FormatAction, string>> = { bold: boldGlyph, italic: italicGlyph };
  return { ...tool, label, text: tool.glyph ?? glyphs[tool.action] };
}

@Component({
  selector: 'nt-markdown-editor',
  imports: [Button, Icon],
  templateUrl: './markdown-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'markdown-editor' },
})
export class MarkdownEditor {
  protected readonly texts = texts;
  private readonly documents = inject(EditorDocuments);
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  private view: MarkdownDocument | null = null;
  private shown: EditorDocument | null = null;
  private build = 0;

  readonly document = input.required<EditorDocument>();

  protected readonly tools = computed(() => TOOLS.map(toolTexts));
  private readonly label = computed(() =>
    texts().editor.contentOf(fileName(this.document().path)),
  );
  protected readonly failed = signal(false);

  constructor() {
    afterRenderEffect(() => {
      const document = this.document();
      document.revision();
      untracked(() => void this.render(document));
    });
    effect(() => {
      const label = this.label();
      untracked(() => this.view?.setLabel(label));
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
        untracked(this.label),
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
      view.setLabel(untracked(this.label));
      this.failed.set(false);
      page.scrollTop = document.formattedScroll;
      this.shown = document;
    } catch {
      this.failed.set(true);
    }
  }
}
