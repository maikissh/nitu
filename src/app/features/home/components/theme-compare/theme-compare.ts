import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'nt-theme-compare',
  templateUrl: './theme-compare.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeCompare {
  protected readonly cut = signal(50);

  protected onCut(event: Event): void {
    this.cut.set((event.target as HTMLInputElement).valueAsNumber);
  }
}
