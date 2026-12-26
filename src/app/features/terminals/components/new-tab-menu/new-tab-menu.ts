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

import { DataStore } from '../../../../data/data-store';
import { createEntry } from '../../../../data/files/new-entry';
import { WORKING_AGENTS } from '../../../../data/terminals/agents';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { menuStart } from '../../../../shared/context-menu/menu-position';
import { EditorReveal } from '../../../editor/logic/editor-reveal';
import { AgentAvailability } from '../../logic/agent-availability';
import { TerminalSessions } from '../../logic/terminal-sessions';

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
  imports: [Icon],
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
  private readonly store = inject(DataStore);
  private readonly sessions = inject(TerminalSessions);
  private readonly reveal = inject(EditorReveal);
  private readonly availability = inject(AgentAvailability);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');

  readonly x = input.required<number>();
  readonly y = input.required<number>();
  readonly closed = output<void>();
  readonly agentSettingsChosen = output<void>();
  readonly fileCreated = output<void>();

  protected readonly listId = `new-tab-menu-${++menuCount}`;
  protected readonly failure = signal<string | null>(null);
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
        this.failure.set('No se ha podido abrir.');
      }
    } catch (error) {
      this.failure.set(String(error));
    }
  }

  private start(): MenuGroup[] {
    const settings = this.store.agentSettings();
    const installed = this.availability.installed();
    const agents = WORKING_AGENTS.filter(
      (agent) => !settings[agent.id]?.hidden && (installed === null || installed.has(agent.program)),
    );
    const groups: MenuGroup[] = [
      {
        label: 'Acciones',
        kind: 'icons',
        options: [
          this.option('terminal', 'Nueva terminal', 'terminal', () =>
            this.sessions.openShell(this.project()),
          ),
          this.option('file', 'Nuevo archivo Markdown', 'markdown', () => this.createFile()),
          { ...this.settingsOption('settings', 'Ajustes de agentes'), end: true },
        ],
      },
      {
        label: 'Agentes',
        kind: 'list',
        options: agents.map((agent) =>
          this.option(`agent-${agent.id}`, agent.name, agent.icon, () =>
            this.sessions.openAgent(this.project(), agent.id),
          ),
        ),
      },
      {
        label: 'Ajustes',
        kind: 'list',
        options: [this.settingsOption('agent-settings', 'Ajustes de agentes')],
      },
    ];
    return groups.filter((group) => group.options.length > 0);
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
    return this.store.activeProject()?.path ?? '';
  }

  private async openFile(path: string): Promise<boolean> {
    const project = this.project();
    if (!(await this.store.openTab(project, path))) {
      return false;
    }
    this.reveal.request({ project, path, position: null });
    return true;
  }

  private async createFile(): Promise<boolean> {
    const project = this.project();
    for (let number = 1; number <= MAX_NEW_FILES; number++) {
      const name = number === 1 ? 'sin-titulo.md' : `sin-titulo-${number}.md`;
      try {
        const path = await createEntry(project, name, false);
        this.fileCreated.emit();
        await this.store.markNewFile(path);
        return await this.openFile(path);
      } catch (error) {
        if (!String(error).startsWith('Ya existe')) {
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
