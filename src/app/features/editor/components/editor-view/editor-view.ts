import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { EditorDocument, EditorDocuments } from '../../logic/editor-documents';
import { EDITOR_PANEL_ID, editorTabId } from '../../logic/editor-panel-ids';
import { EditorReveal } from '../../logic/editor-reveal';
import { EditorViews } from '../../logic/editor-views';
import { viewKindOf } from '../../logic/view-kind';
import { CodeEditor } from '../code-editor/code-editor';
import { HtmlPreview } from '../html-preview/html-preview';
import { MarkdownEditor } from '../markdown-editor/markdown-editor';

const COPIED_MS = 1500;

@Component({
  selector: 'nt-editor-view',
  imports: [Button, CodeEditor, HtmlPreview, Icon, MarkdownEditor],
  templateUrl: './editor-view.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'l-flex l-flex--column l-flex--fill',
    role: 'tabpanel',
    '[id]': 'panelId',
    '[attr.aria-labelledby]': 'labelledBy()',
  },
})
export class EditorView {
  private readonly store = inject(DataStore);
  private readonly documents = inject(EditorDocuments);
  private readonly views = inject(EditorViews);
  private readonly reveal = inject(EditorReveal);

  protected readonly current = signal<EditorDocument | null>(null);
  protected readonly reloads = signal(0);
  protected readonly copied = signal<string | null>(null);
  protected readonly unsaved = computed(() => {
    const document = this.current();
    return !!document && this.store.hasDraft(document.project, document.path);
  });
  protected readonly panelId = EDITOR_PANEL_ID;
  protected readonly labelledBy = computed(() => {
    const project = this.store.activeProject();
    return project?.activeTab ? editorTabId(project.tabs.indexOf(project.activeTab)) : null;
  });
  protected readonly kind = computed(() => {
    const document = this.current();
    return document && viewKindOf(document.path);
  });
  protected readonly rendered = computed(() => {
    const document = this.current();
    return !!document && !!this.kind() && this.views.isRendered(document.project, document.path);
  });
  protected readonly renderedDocument = computed(() => {
    const document = this.current();
    return this.rendered() && document?.status() === 'ready' ? document : null;
  });

  constructor() {
    const target = computed(() => {
      const project = this.store.activeProject();
      return project?.activeTab ? JSON.stringify([project.path, project.activeTab]) : null;
    });
    effect(() => {
      const key = target();
      untracked(() => {
        const [project, path] = key === null ? [] : (JSON.parse(key) as [string, string]);
        this.current.set(key === null ? null : this.documents.open(project!, path!));
      });
    });
    effect(() => {
      const request = this.reveal.target();
      untracked(() => {
        if (!request) {
          return;
        }
        if (request.position) {
          this.views.show(request.project, request.path, false);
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

  protected show(rendered: boolean): void {
    const document = this.current();
    if (document) {
      this.views.show(document.project, document.path, rendered);
    }
  }
}
