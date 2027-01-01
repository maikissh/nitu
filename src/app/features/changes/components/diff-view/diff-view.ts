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
import { Language } from '@codemirror/language';
import { StateEffect } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { SettingsStore } from '../../../../data/store/settings-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { parseDiff } from '../../../../data/files/git/diff-text';
import { readFileDiff } from '../../../../data/files/git/git-changes';
import { fontSizeKey } from '../../../../data/settings/appearance/scale/font-sizes';
import { formatDiffMessage } from '../../../../data/terminals/agents/agent-message';
import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { systemFor } from '../../../../data/values/system/system';
import { captureKeydown, formatShortcutFor, shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { texts } from '../../../../texts/texts';
import { failureText } from '../../../../texts/failures';
import {
  EditorBehaviour,
  editorBehaviourEffects,
  viewerExtensions,
} from '../../../editor/logic/view/setup/editor-extensions';
import { loadLanguage } from '../../../editor/logic/view/setup/editor-languages';
import { EditorReveal } from '../../../editor/logic/view/panels/editor-reveal';
import { AgentSending } from '../../../terminals/logic/agents/agent-sending';
import { DiffResult, DiffViews } from '../../logic/diff-views';
import { ProjectChanges } from '../../logic/project-changes';
import { createDiffState, diffLabel, diffPassage, diffRelabel, diffUpdate } from './diff-state';

interface Target {
  key: string;
  project: string;
  path: string;
  previousPath: string | null;
}

@Component({
  selector: 'nt-diff-view',
  imports: [Button, ContextMenu],
  templateUrl: './diff-view.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'l-flex l-flex--column l-flex--fill',
    role: 'tabpanel',
    '[id]': 'panelId()',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[style.--code-editor-font-size]': 'fontSize()',
    '(contextmenu)': 'openMenu($event)',
  },
})
export class DiffView {
  private readonly settingsStore = inject(SettingsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly changes = inject(ProjectChanges);
  private readonly diffs = inject(DiffViews);
  private readonly reveal = inject(EditorReveal);
  private readonly sending = inject(AgentSending);
  private readonly injector = inject(EnvironmentInjector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly system = systemFor(navigator.userAgent);
  private readonly target = computed<Target>(
    () => {
      const project = this.project();
      const path = this.path();
      const previousPath = this.previousPath();
      return { key: JSON.stringify([project, path, previousPath]), project, path, previousPath };
    },
    { equal: (one, other) => one.key === other.key },
  );
  private readonly behaviour = computed<EditorBehaviour>(() => ({
    lineWrapping: this.settingsStore.lineWrapping(),
    tabSize: this.settingsStore.tabSize(),
  }));
  private view: EditorView | null = null;
  private shown: Target | null = null;
  private scroll: StateEffect<unknown> | null = null;
  private loading: string | null = null;
  private again = false;

  readonly project = input.required<string>();
  readonly path = input.required<string>();
  readonly previousPath = input.required<string | null>();
  readonly panelId = input.required<string>();
  readonly labelledBy = input.required<string | null>();

  protected readonly texts = texts;
  protected readonly menuItems = computed<readonly MenuItem[]>(() => [
    { id: 'copy', label: texts().editor.copy, icon: 'copy', shortcut: texts().common.copyKeys },
    {
      id: 'send',
      label: texts().shortcuts.labels['send-to-agent'],
      icon: 'bot',
      shortcut: formatShortcutFor('send-to-agent', this.settingsStore.shortcuts(), this.system),
      separated: true,
    },
  ]);
  protected readonly menu = signal<{ x: number; y: number } | null>(null);
  private readonly result = signal<DiffResult | null>(null);
  protected readonly counts = signal<{ added: number; removed: number } | null>(null);
  protected readonly canOpen = computed(() => this.result()?.deleted === false);
  protected readonly message = computed(() => {
    const result = this.result();
    if (!result) {
      return texts().common.loading;
    }
    switch (result.status) {
      case 'diff':
        return null;
      case 'failed':
        return failureText(result.error);
      default:
        return texts().changes.diffMessages[result.status];
    }
  });
  protected readonly fontSize = computed(
    () => `var(--nt-sys-font-size-${fontSizeKey(this.settingsStore.editorFontSize())})`,
  );

  constructor() {
    inject(DestroyRef).onDestroy(captureKeydown(this.host, (event) => this.onKeydown(event)));
    effect(() => {
      const target = this.target();
      untracked(() => this.switchTo(target));
    });
    effect(() => {
      this.changes.reads();
      untracked(() => void this.load());
    });
    effect(() => {
      texts();
      untracked(() => this.relabel());
    });
    effect(() => {
      const behaviour = this.behaviour();
      untracked(() => this.view?.dispatch({ effects: editorBehaviourEffects(behaviour) }));
    });
    afterRenderEffect(() => {
      this.fontSize();
      untracked(() => this.view?.requestMeasure());
    });
    afterRenderEffect(() => {
      const wanted = this.diffs.focusRequest();
      const result = this.result();
      untracked(() => {
        const shown = this.shown;
        if (!wanted || !result || shown?.project !== wanted.project || shown.path !== wanted.path) {
          return;
        }
        this.diffs.finishFocus();
        if (result.status === 'diff') {
          this.view?.focus();
        }
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.keep();
      this.shown = null;
      this.view?.destroy();
    });
  }

  protected openFile(): void {
    const project = this.project();
    const path = this.path();
    void this.tabsStore.openTab(project, path).then((opened) => {
      if (opened) {
        this.reveal.request({ project, path, position: null });
      }
    });
  }

  private onKeydown(event: KeyboardEvent): void {
    if (shortcutFor(event, this.settingsStore.shortcuts(), this.system)?.id !== 'send-to-agent') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat && this.view?.dom.isConnected) {
      this.send(this.view);
    }
  }

  protected openMenu(event: MouseEvent): void {
    const view = this.view;
    if (!view?.dom.isConnected || !view.scrollDOM.contains(event.target as Node)) {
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
    const { from, to } = view.state.selection.main;
    if (action === 'send') {
      this.send(view);
    } else if (from !== to) {
      await navigator.clipboard.writeText(view.state.sliceDoc(from, to));
    }
  }

  private send(view: EditorView): void {
    const lines = diffPassage(view.state);
    const project = this.project();
    if (lines.length) {
      void this.sending.send(project, formatDiffMessage(project, this.path(), lines));
    }
  }

  private switchTo(target: Target): void {
    this.keep();
    this.shown = target;
    this.menu.set(null);
    const kept = this.diffs.recall(target.project, target.key);
    this.result.set(kept?.result ?? null);
    this.counts.set(null);
    this.view?.dom.remove();
    if (kept?.state) {
      this.attach(kept.state);
      this.view!.dispatch({ effects: editorBehaviourEffects(this.behaviour()) });
      this.scroll = kept.scroll;
      this.relabel();
      if (this.scroll) {
        this.view!.dispatch({ effects: this.scroll });
      }
      this.count(kept.result);
    }
    void this.load();
  }

  private relabel(): void {
    if (!this.view || !this.shown || this.result()?.status !== 'diff') {
      return;
    }
    const spec = diffRelabel(this.view.state, fileName(this.shown.path));
    const transaction = this.view.state.update(spec);
    this.scroll = this.scroll?.map(transaction.changes) ?? null;
    this.view.dispatch(transaction);
  }

  private keep(): void {
    const result = this.result();
    if (!this.shown || !result) {
      return;
    }
    this.diffs.keep(this.shown.project, {
      target: this.shown.key,
      result,
      state: result.status === 'diff' ? (this.view?.state ?? null) : null,
      scroll: this.scroll,
    });
  }

  private attach(state: EditorView['state']): void {
    if (!this.view) {
      this.view = new EditorView({ state });
      this.view.scrollDOM.addEventListener('scroll', () => {
        if (this.view?.dom.isConnected) {
          this.scroll = this.view.scrollSnapshot();
        }
      });
    }
    this.host.append(this.view.dom);
    this.view.setState(state);
    this.scroll = null;
  }

  private async load(): Promise<void> {
    const target = this.shown;
    if (!target) {
      return;
    }
    if (this.loading === target.key) {
      this.again = true;
      return;
    }
    this.loading = target.key;
    do {
      this.again = false;
      const result = await readFileDiff(target.project, target.path, target.previousPath).catch(
        (error): DiffResult => ({ status: 'failed', error, deleted: false }),
      );
      if (this.shown !== target) {
        break;
      }
      await this.apply(target, result);
    } while (this.again && this.shown === target);
    if (this.loading === target.key) {
      this.loading = null;
    }
  }

  private async apply(target: Target, result: DiffResult): Promise<void> {
    if (JSON.stringify(result) === JSON.stringify(this.result())) {
      return;
    }
    if (result.status !== 'diff') {
      this.view?.dom.remove();
      this.scroll = null;
    } else {
      const extension = await loadLanguage(target.path).catch(() => []);
      if (this.shown !== target) {
        return;
      }
      const language = extension instanceof Language ? extension : null;
      const lines = parseDiff(result.text);
      if (this.view?.dom.isConnected && this.result()?.status === 'diff') {
        this.view.dispatch(diffUpdate(this.view.state, lines, language));
      } else {
        this.attach(
          createDiffState(lines, language, [
            viewerExtensions(this.behaviour()),
            diffLabel(fileName(target.path)),
          ]),
        );
      }
    }
    this.result.set(result);
    this.count(result);
  }

  private count(result: DiffResult): void {
    if (result.status !== 'diff') {
      this.counts.set(null);
      return;
    }
    const lines = parseDiff(result.text);
    this.counts.set({
      added: lines.filter((line) => line.type === 'added').length,
      removed: lines.filter((line) => line.type === 'removed').length,
    });
  }
}
