import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { Language } from '../../../../shared/language/language';
import { COMMAND_BLOCK_TEXTS } from './command-block.texts';

const COPIED_MS = 2000;

@Component({
  selector: 'nt-command-block',
  templateUrl: './command-block.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandBlock {
  readonly command = input.required<string>();

  private readonly text = inject(Language).texts(COMMAND_BLOCK_TEXTS);
  protected readonly copied = signal(false);
  protected readonly label = computed(() => (this.copied() ? this.text().copied : this.text().copy));

  private timer: ReturnType<typeof setTimeout> | undefined;

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.command());
    } catch {
      return;
    }
    this.copied.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copied.set(false), COPIED_MS);
  }
}
