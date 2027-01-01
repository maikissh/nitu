import { ChangeDetectionStrategy, Component, signal, inject } from '@angular/core';
import { Language } from '../../../../shared/language/language';
import { THEME_COMPARE_TEXTS } from './theme-compare.texts';

@Component({
  selector: 'nt-theme-compare',
  templateUrl: './theme-compare.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeCompare {
  protected readonly text = inject(Language).texts(THEME_COMPARE_TEXTS);
  protected readonly cut = signal(50);

  protected onCut(event: Event): void {
    this.cut.set((event.target as HTMLInputElement).valueAsNumber);
  }
}
