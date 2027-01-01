import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import { QuickCommand } from '../../../../data/models';
import { cleanQuickCommand } from '../../../../data/terminals/session/quick-commands';
import { projectName } from '../../../../data/projects/list/project-name';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { isCommandKeyHeld } from '../../../../data/values/shortcuts/command-key';
import { systemFor } from '../../../../data/values/system/system';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-quick-command-form',
  imports: [Button, Dialog],
  templateUrl: './quick-command-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickCommandForm implements OnInit {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly terminalsStore = inject(TerminalsStore);
  private readonly system = systemFor(navigator.userAgent);

  protected readonly texts = texts;
  protected readonly submitShortcut = systemFor(navigator.userAgent) === 'macos' ? 'Meta+Enter' : 'Control+Enter';
  readonly command = input.required<QuickCommand | null>();
  readonly project = input.required<string>();
  readonly closed = output<void>();

  protected readonly label = signal('');
  protected readonly text = signal('');
  protected readonly enter = signal(true);
  protected readonly shared = signal(false);
  protected readonly saveFailed = signal(false);
  protected readonly projectName = computed(() =>
    projectName(this.project(), originalProject(this.projectsStore.projects(), this.project())),
  );
  private readonly id = crypto.randomUUID();
  private readonly draft = computed<QuickCommand>(() => ({
    id: this.command()?.id ?? this.id,
    label: this.label(),
    command: this.text(),
    enter: this.enter(),
    project: this.shared() ? null : this.project(),
  }));
  protected readonly complete = computed(() => cleanQuickCommand(this.draft()) !== null);

  ngOnInit(): void {
    const command = this.command();
    if (command) {
      this.label.set(command.label);
      this.text.set(command.command);
      this.enter.set(command.enter);
      this.shared.set(command.project === null);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && isCommandKeyHeld(event, this.system)) {
      event.preventDefault();
      void this.save();
    }
  }

  protected async save(): Promise<void> {
    if (!this.complete()) {
      return;
    }
    if (await this.terminalsStore.saveQuickCommand(this.draft())) {
      this.closed.emit();
    } else {
      this.saveFailed.set(true);
    }
  }
}
