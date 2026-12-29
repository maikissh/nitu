import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { EditorView, closeHoverTooltips } from '@codemirror/view';

import { DataStore } from '../../../../data/data-store';
import { fontSizeKey } from '../../../../data/settings/appearance/font-sizes';
import { formatAgentMessage, formatErrorMessage } from '../../../../data/terminals/agents/agent-message';
import { visibleTabs } from '../../../../data/projects/workspace/zones';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Icon } from '../../../../shared/icon/icon';
import { shortcutFor, systemFor } from '../../../../shared/shortcuts/shortcuts';
import { texts } from '../../../../texts/texts';
import { AgentSending } from '../../../terminals/logic/agent-sending';
import { EditorDocument } from '../../logic/documents/editor-document';
import { EditorDocuments } from '../../logic/documents/editor-documents';
import { EditorProblem, SEND_PROBLEM_EVENT, problemLines } from '../../logic/view/editor-problems';
import { EditorReveal, RevealTarget, revealOffset } from '../../logic/view/editor-reveal';
import { selectedPassage } from '../../logic/view/selected-passage';
import { formatEditorProblem } from './code-editor-problem';

function menuItems(): MenuItem[] {
  const { files, editor, shortcuts } = texts();
  return [
    { id: 'cut', label: files.menu.cut, icon: 'cut', shortcut: 'Ctrl+X' },
    { id: 'copy', label: editor.copy, icon: 'copy', shortcut: 'Ctrl+C' },
    { id: 'paste', label: files.menu.paste, icon: 'paste', shortcut: 'Ctrl+V' },
    { id: 'send', label: shortcuts.labels['send-to-agent'], icon: 'bot', shortcut: 'Ctrl+L', separated: true },
  ];
}

@Component({
  selector: 'nt-code-editor',
  imports: [ContextMenu, Icon],
  templateUrl: './code-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'l-flex l-flex--column l-flex--fill',
    '[style.--code-editor-font-size]': 'fontSize()',
    '(keydown)': 'onKeydown($event)',
    '(contextmenu)': 'openMenu($event)',
    [`(${SEND_PROBLEM_EVENT})`]: 'sendProblem($event)',
  },
})
export class CodeEditor {
  private readonly store = inject(DataStore);
  private readonly documents = inject(EditorDocuments);
  private readonly reveal = inject(EditorReveal);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly current = signal<EditorDocument | null>(null);
  private readonly sending = inject(AgentSending);
  private readonly injector = inject(EnvironmentInjector);
  private readonly system = systemFor(navigator.userAgent);
  private view: EditorView | null = null;
  private shown: EditorDocument | null = null;
  private lostFocus = false;

  readonly project = input.required<string>();
  readonly path = input.required<string>();

  protected readonly menuItems = computed(menuItems);
  protected readonly menu = signal<{ x: number; y: number } | null>(null);

  protected readonly fontSize = computed(
    () => `var(--nt-sys-font-size-${fontSizeKey(this.store.editorFontSize())})`,
  );

  protected readonly problem = computed(() => {
    const document = this.current();
    return document && formatEditorProblem(document.status());
  });

  constructor() {
    const shown = computed(() => JSON.stringify([this.project(), this.path()]));
    effect(() => {
      const [project, path] = JSON.parse(shown()) as [string, string];
      untracked(() => this.current.set(this.documents.open(project, path)));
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
    afterRenderEffect(() => {
      this.fontSize();
      untracked(() => this.view?.requestMeasure());
    });
    inject(DestroyRef).onDestroy(() => {
      this.attach(null);
      this.view?.destroy();
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (shortcutFor(event, this.system)?.id !== 'send-to-agent') {
      return;
    }
    event.preventDefault();
    if (!event.repeat && this.view?.dom.isConnected) {
      this.send(this.view);
    }
  }

  protected sendProblem(event: Event): void {
    const view = this.view;
    if (!view?.dom.isConnected) {
      return;
    }
    const { from, to, ...problem } = (event as CustomEvent<EditorProblem>).detail;
    const { doc } = view.state;
    const project = this.project();
    const error = { ...problemLines(doc, from, to), ...problem };
    view.focus();
    view.dispatch({ effects: closeHoverTooltips });
    void this.sending.send(
      project,
      formatErrorMessage(project, this.path(), error, doc.toString()),
    );
  }

  protected openMenu(event: MouseEvent): void {
    const view = this.view;
    if (!view || !view.scrollDOM.contains(event.target as Node)) {
      return;
    }
    event.preventDefault();
    const at = event.clientX ? null : view.coordsAtPos(view.state.selection.main.head);
    this.menu.set({ x: at?.left ?? event.clientX, y: at?.bottom ?? event.clientY });
  }

  protected chooseInMenu(action: string): void {
    this.menu.set(null);
    afterNextRender(() => void this.runMenuAction(action), { injector: this.injector });
  }

  private async runMenuAction(action: string): Promise<void> {
    const view = this.view;
    if (!view?.dom.isConnected) {
      return;
    }
    view.focus();
    if (action === 'send') {
      this.send(view);
    } else if (action === 'paste') {
      const text = await navigator.clipboard.readText().catch(() => '');
      if (text) {
        view.dispatch(view.state.replaceSelection(text), { scrollIntoView: true, userEvent: 'input.paste' });
      }
    } else {
      const { from, to } = view.state.selection.main;
      if (from === to) {
        return;
      }
      await navigator.clipboard.writeText(view.state.sliceDoc(from, to));
      if (action === 'cut') {
        view.dispatch({ changes: { from, to }, userEvent: 'delete.cut' });
      }
    }
  }

  private send(view: EditorView): void {
    const project = this.project();
    void this.sending.send(
      project,
      formatAgentMessage(project, this.path(), selectedPassage(view.state)),
    );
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
    const visible = project ? visibleTabs(project) : [];
    if (project?.path !== target.project || !visible.some((key) => isSamePath(key, target.path))) {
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
    if (this.shown && (view || this.shown.view === this.view)) {
      this.shown.view = view;
    }
  }
}
