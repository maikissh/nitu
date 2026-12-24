import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { EditorView } from '@codemirror/view';

import { DataStore } from '../../../../data/data-store';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { Icon } from '../../../../shared/icon/icon';
import { EditorDocument, EditorDocuments } from '../../logic/editor-documents';
import { EDITOR_PANEL_ID, editorTabId } from '../../logic/editor-panel-ids';
import { EditorReveal, RevealTarget, revealOffset } from '../../logic/editor-reveal';
import { formatEditorProblem } from './code-editor-problem';

@Component({
  selector: 'nt-code-editor',
  imports: [Icon],
  templateUrl: './code-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'l-flex l-flex--column l-flex--fill',
    role: 'tabpanel',
    '[id]': 'panelId',
    '[attr.aria-labelledby]': 'labelledBy()',
  },
})
export class CodeEditor {
  private readonly store = inject(DataStore);
  private readonly documents = inject(EditorDocuments);
  private readonly reveal = inject(EditorReveal);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly current = signal<EditorDocument | null>(null);
  private view: EditorView | null = null;
  private shown: EditorDocument | null = null;
  private lostFocus = false;

  protected readonly panelId = EDITOR_PANEL_ID;
  protected readonly labelledBy = computed(() => {
    const project = this.store.activeProject();
    return project?.activeTab ? editorTabId(project.tabs.indexOf(project.activeTab)) : null;
  });
  protected readonly problem = computed(() => {
    const document = this.current();
    return document && formatEditorProblem(document.status());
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
    afterRenderEffect(() => {
      const document = this.current();
      const status = document?.status();
      const target = this.reveal.target();
      untracked(() => {
        this.show(status === 'ready' ? document : null);
        if (target) {
          this.revealTarget(document, target);
        }
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.attach(null);
      this.view?.destroy();
    });
  }

  private show(document: EditorDocument | null): void {
    if (document === this.shown && (!document || document.state === this.view?.state)) {
      return;
    }
    this.attach(null);
    this.shown = document;
    if (!document?.state) {
      this.lostFocus ||= !!this.view?.dom.contains(window.document.activeElement);
      this.view?.dom.remove();
      return;
    }
    const { state, scroll } = document;
    this.view ??= new EditorView({ state });
    if (this.view.dom.parentElement !== this.host) {
      this.host.append(this.view.dom);
    }
    this.view.setState(state);
    this.attach(this.view);
    if (scroll) {
      this.view.dispatch({ effects: scroll });
    } else {
      this.view.scrollDOM.scrollTop = 0;
      this.view.scrollDOM.scrollLeft = 0;
    }
    if (this.lostFocus && window.document.activeElement === window.document.body) {
      this.view.focus();
    }
    this.lostFocus = false;
  }

  private revealTarget(document: EditorDocument | null, target: RevealTarget): void {
    const project = this.store.activeProject();
    if (project?.path !== target.project || !isSamePath(project.activeTab ?? '', target.path)) {
      this.reveal.finish();
      return;
    }
    if (document?.project !== target.project || !isSamePath(document.path, target.path)) {
      return;
    }
    const status = document.status();
    if (status === 'loading') {
      return;
    }
    this.reveal.finish();
    if (status !== 'ready' || !this.view) {
      return;
    }
    if (target.position) {
      const anchor = revealOffset(this.view.state.doc, target.position);
      this.view.dispatch({
        selection: { anchor },
        effects: EditorView.scrollIntoView(anchor, { y: 'center' }),
      });
      this.view.coordsAtPos(anchor);
    }
    this.view.focus();
    this.lostFocus = false;
  }

  private attach(view: EditorView | null): void {
    if (this.shown) {
      this.shown.view = view;
    }
  }
}
