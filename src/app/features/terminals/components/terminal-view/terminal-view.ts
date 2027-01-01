import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { TerminalSession } from '../../logic/sessions/terminal-session';
import { TerminalSessions } from '../../logic/sessions/terminal-sessions';

@Component({
  selector: 'nt-terminal-view',
  imports: [Icon],
  templateUrl: './terminal-view.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'terminal-view',
    role: 'tabpanel',
    '[id]': 'panelId()',
    '[attr.aria-labelledby]': 'labelledBy()',
  },
})
export class TerminalView {
  private readonly sessions = inject(TerminalSessions);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');

  protected readonly texts = texts;
  readonly project = input.required<string>();
  readonly terminal = input.required<string>();
  readonly panelId = input.required<string>();
  readonly labelledBy = input.required<string | null>();

  protected readonly session = signal<TerminalSession | null>(null);
  private readonly shown = computed(() => JSON.stringify([this.project(), this.terminal()]));

  constructor() {
    afterRenderEffect((onCleanup) => {
      const [project, id] = JSON.parse(this.shown()) as [string, string];
      this.sessions.restarts();
      const host = this.host().nativeElement;
      untracked(() => {
        this.session.set(null);
        void this.sessions
          .show(project, id, host)
          .then(() => this.session.set(this.sessions.find(this.terminal())));
      });
      onCleanup(() => this.sessions.hide(id, host));
    });
  }
}
