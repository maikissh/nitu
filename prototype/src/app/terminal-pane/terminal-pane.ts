import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';

import { TerminalService } from '../terminal';

@Component({
  selector: 'app-terminal-pane',
  templateUrl: './terminal-pane.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TerminalPane {
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');

  constructor() {
    const terminal = inject(TerminalService);
    const observer = new ResizeObserver(() => terminal.fit());

    afterNextRender(() => {
      const host = this.host().nativeElement;
      terminal.attach(host);
      observer.observe(host);
    });

    inject(DestroyRef).onDestroy(() => {
      observer.disconnect();
      void terminal.close();
    });
  }
}
