import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { TerminalShell } from '../../../../data/models';
import { createEntry } from '../../../../data/files/actions/new-entry';
import { offeredAgents } from '../../../../data/terminals/agents/agents';
import { systemFor } from '../../../../data/values/system/system';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { menuStart } from '../../../../shared/context-menu/menu-position';
import { EditorReveal } from '../../../editor/logic/view/panels/editor-reveal';
import { AgentAvailability } from '../../logic/agents/agent-availability';
import { TerminalSessions } from '../../logic/sessions/terminal-sessions';
import { Button } from '../../../../shared/button/button';
import { texts } from '../../../../texts/texts';
import { failureCode, failureText } from '../../../../texts/failures';

const MAX_NEW_FILES = 100;

interface MenuOption {
  id: string;
  label: string;
  icon: IconName;
  end?: boolean;
  run: () => Promise<boolean>;
}

interface MenuGroup {
  label: string;
  kind: 'icons' | 'list';
  options: MenuOption[];
}

let menuCount = 0;

@Component({
  selector: 'nt-new-tab-menu',
  imports: [Button, Icon],
  templateUrl: './new-tab-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'new-tab-menu',
    popover: 'manual',
    '[style.--new-tab-menu-x]': "x() + 'px'",
    '[style.--new-tab-menu-y]': "y() + 'px'",
    '(document:pointerdown)': 'onOutsidePress($event)',
    '(window:blur)': 'closed.emit()',
  },
})
export class NewTabMenu {
  private readonly settingsStore = inject(SettingsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly sessions = inject(TerminalSessions);
  private readonly reveal = inject(EditorReveal);
  private readonly availability = inject(AgentAvailability);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly system = systemFor(navigator.userAgent);

  readonly x = input.required<number>();
  readonly y = input.required<number>();
  readonly closed = output<void>();
  readonly agentSettingsChosen = output<void>();
  readonly fileCreated = output<void>();

  protected readonly texts = texts;
  protected readonly listId = `new-tab-menu-${++menuCount}`;
  protected readonly failure = signal<{ error?: unknown } | null>(null);
  protected readonly failureText = computed(() => {
    const failure = this.failure();
    if (!failure) {
      return null;
    }
    return failure.error === undefined ? texts().projects.notOpened : failureText(failure.error);
  });
  protected readonly groups = computed(() => this.start());
  protected readonly options = computed(() => this.groups().flatMap((group) => group.options));
  protected readonly selected = signal(0);
  protected readonly selectedIndex = computed(() =>
    Math.min(this.selected(), this.options().length - 1),
  );
  protected readonly selectedId = computed(() => this.options()[this.selectedIndex()].id);

  private opener: HTMLElement | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.element.contains(document.activeElement)) {
        this.opener?.focus();
      }
    });
    afterNextRender(() => {
      this.opener = document.activeElement as HTMLElement | null;
      this.element.showPopover();
      this.keepInside();
      this.list().nativeElement.focus();
      void this.availability.refresh();
    });
  }

  protected onOutsidePress(event: Event): void {
    const target = event.target as Element;
    if (!this.element.contains(target) && !target.closest('[aria-haspopup][aria-expanded="true"]')) {
      this.closed.emit();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.options().length;
    const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight';
    const back = event.key === 'ArrowUp' || event.key === 'ArrowLeft';
    if (forward || back) {
      event.preventDefault();
      this.selected.set((this.selectedIndex() + (forward ? 1 : -1) + count) % count);
      this.element.querySelector(`#${this.selectedId()}`)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      void this.choose(this.options()[this.selectedIndex()]);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      event.stopPropagation();
      this.opener?.focus();
      this.closed.emit();
    }
  }

  protected async choose(option: MenuOption): Promise<void> {
    this.failure.set(null);
    try {
      if (await option.run()) {
        this.closed.emit();
      } else {
        this.failure.set({});
      }
    } catch (error) {
      this.failure.set({ error });
    }
  }

  private start(): MenuGroup[] {
    const agents = offeredAgents(this.settingsStore.agentSettings(), this.availability.installed());
    const { newTab } = texts().terminals;
    const windows = this.system === 'windows';
    const groups: MenuGroup[] = [
      {
        label: newTab.actions,
        kind: 'icons',
        options: [
          ...(windows
            ? this.windowsShells()
            : [this.shellOption('terminal', texts().shortcuts.labels['new-terminal'])]),
          this.option('file', newTab.markdownFile, 'markdown', () => this.createFile()),
          { ...this.settingsOption('settings', newTab.agentSettings), end: true },
        ],
      },
      {
        label: texts().common.agents,
        kind: 'list',
        options: agents.map((agent) =>
          this.option(`agent-${agent.id}`, agent.name, agent.icon, async () =>
            (await this.sessions.openAgent(this.project(), agent.id)) !== null,
          ),
        ),
      },
      {
        label: texts().settings.title,
        kind: 'list',
        options: [this.settingsOption('agent-settings', newTab.agentSettings)],
      },
    ];
    return groups.filter((group) => group.options.length > 0);
  }

  private windowsShells(): MenuOption[] {
    const { powerShell, commandPrompt } = texts().terminals.newTab;
    return [
      this.shellOption('terminal', powerShell),
      this.shellOption('cmd', commandPrompt, 'cmd', 'square-terminal'),
    ];
  }

  private shellOption(
    id: string,
    label: string,
    shell?: TerminalShell,
    icon: IconName = 'terminal',
  ): MenuOption {
    return this.option(id, label, icon, () => this.sessions.openShell(this.project(), shell));
  }

  private settingsOption(id: string, label: string): MenuOption {
    return this.option(id, label, 'settings', () => {
      this.agentSettingsChosen.emit();
      return Promise.resolve(true);
    });
  }

  private option(id: string, label: string, icon: IconName, run: MenuOption['run']): MenuOption {
    return { id: `${this.listId}-${id}`, label, icon, run };
  }

  private project(): string {
    return this.projectsStore.activeProject()?.path ?? '';
  }

  private async openFile(path: string): Promise<boolean> {
    const project = this.project();
    if (!(await this.tabsStore.openTab(project, path))) {
      return false;
    }
    this.reveal.request({ project, path, position: null });
    return true;
  }

  private async createFile(): Promise<boolean> {
    const project = this.project();
    for (let number = 1; number <= MAX_NEW_FILES; number++) {
      const name = texts().terminals.newTab.untitled(number);
      try {
        const path = await createEntry(project, name, false);
        this.fileCreated.emit();
        await this.tabsStore.markNewFile(path);
        return await this.openFile(path);
      } catch (error) {
        if (failureCode(error) !== 'nameTaken') {
          throw error;
        }
      }
    }
    return false;
  }

  private keepInside(): void {
    const { width, height } = this.element.getBoundingClientRect();
    const left = menuStart(this.x(), width, window.innerWidth);
    const top = menuStart(this.y(), height, window.innerHeight);
    this.element.style.setProperty('--new-tab-menu-x', `${left}px`);
    this.element.style.setProperty('--new-tab-menu-y', `${top}px`);
  }
}
