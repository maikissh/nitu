import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

const COPIED_MS = 2000;

@Component({
  selector: 'nt-command-block',
  templateUrl: './command-block.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandBlock {
  readonly command = input.required<string>();

  protected readonly copied = signal(false);
  protected readonly label = computed(() => (this.copied() ? 'Copiado' : 'Copiar'));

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
