import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import { QuickCommand } from '../../../../data/models';
import { visibleQuickCommands } from '../../../../data/terminals/session/quick-commands';
import { Button } from '../../../../shared/button/button';
import { menuStart } from '../../../../shared/context-menu/menu-position';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { TerminalSessions } from '../../logic/sessions/terminal-sessions';
import { QuickCommandForm } from '../quick-command-form/quick-command-form';

@Component({
  selector: 'nt-quick-commands',
  imports: [Button, Icon, QuickCommandForm],
  templateUrl: './quick-commands.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'quick-commands',
    '(document:pointerdown)': 'onOutsidePress($event)',
  },
})
export class QuickCommands {
  private readonly terminalsStore = inject(TerminalsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly sessions = inject(TerminalSessions);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');
  private readonly toggler = viewChild.required<ElementRef<HTMLElement>>('toggler');

  protected readonly texts = texts;
  protected readonly position = signal<{ right: number; y: number } | null>(null);
  protected readonly editing = signal<QuickCommand | 'new' | null>(null);
  protected readonly failed = signal(false);
  protected readonly commands = computed(() =>
    visibleQuickCommands(this.terminalsStore.quickCommands(), this.owner()),
  );
  protected readonly main = computed(
    () =>
      this.commands().find((command) => command.id === this.terminalsStore.lastQuickCommand()) ??
      this.commands()[0],
  );

  constructor() {
    afterRenderEffect(() => {
      const menu = this.menu()?.nativeElement;
      const at = this.position();
      this.commands();
      if (!menu || !at) {
        return;
      }
      if (!menu.matches(':popover-open')) {
        menu.showPopover();
        menu.focus();
      }
      const { offsetWidth: width, offsetHeight: height } = menu;
      menu.style.setProperty(
        '--quick-commands-x',
        `${menuStart(Math.max(0, at.right - width), width, window.innerWidth)}px`,
      );
      menu.style.setProperty('--quick-commands-y', `${menuStart(at.y, height, window.innerHeight)}px`);
    });
  }

  protected toggle(): void {
    const { right, bottom } = this.element.getBoundingClientRect();
    this.position.update((position) => (position ? null : { right, y: bottom }));
  }

  protected onOutsidePress(event: Event): void {
    if (!this.element.contains(event.target as Node)) {
      this.position.set(null);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.position.set(null);
      this.toggler().nativeElement.focus();
    }
  }

  protected async run(command: QuickCommand): Promise<void> {
    this.position.set(null);
    const opened = await this.sessions.runCommand(this.project(), command);
    const remembered =
      command.id === this.terminalsStore.lastQuickCommand() ||
      (await this.terminalsStore.setLastQuickCommand(command.id));
    this.failed.set(!opened || !remembered);
  }

  protected edit(command: QuickCommand | 'new'): void {
    this.position.set(null);
    this.editing.set(command);
  }

  protected async duplicate(command: QuickCommand): Promise<void> {
    this.failed.set(!(await this.terminalsStore.duplicateQuickCommand(command.id, crypto.randomUUID())));
  }

  protected async remove(command: QuickCommand): Promise<void> {
    this.failed.set(!(await this.terminalsStore.deleteQuickCommand(command.id)));
  }

  protected owner(): string {
    return this.projectsStore.activeOriginal()?.path ?? '';
  }

  private project(): string {
    return this.projectsStore.activeProject()?.path ?? '';
  }
}
