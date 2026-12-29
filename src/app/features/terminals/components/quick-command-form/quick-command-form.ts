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

import { DataStore } from '../../../../data/data-store';
import { QuickCommand } from '../../../../data/models';
import { cleanQuickCommand } from '../../../../data/terminals/session/quick-commands';
import { projectName } from '../../../../data/projects/list/project-name';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-quick-command-form',
  imports: [Button, Dialog, Icon],
  templateUrl: './quick-command-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickCommandForm implements OnInit {
  private readonly store = inject(DataStore);

  protected readonly texts = texts;
  readonly command = input.required<QuickCommand | null>();
  readonly project = input.required<string>();
  readonly closed = output<void>();

  protected readonly label = signal('');
  protected readonly text = signal('');
  protected readonly enter = signal(true);
  protected readonly shared = signal(false);
  protected readonly saveFailed = signal(false);
  protected readonly advancedOpen = signal(false);
  protected readonly projectName = computed(() =>
    projectName(this.project(), this.store.projects().find((each) => each.path === this.project())),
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
    if (event.key === 'Enter' && event.ctrlKey) {
      event.preventDefault();
      void this.save();
    }
  }

  protected async save(): Promise<void> {
    if (!this.complete()) {
      return;
    }
    if (await this.store.saveQuickCommand(this.draft())) {
      this.closed.emit();
    } else {
      this.saveFailed.set(true);
    }
  }
}
