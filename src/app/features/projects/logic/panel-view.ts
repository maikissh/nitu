import { Injectable, signal } from '@angular/core';

export type PanelViewName = 'files' | 'changes' | 'errors' | 'issues';

@Injectable({ providedIn: 'root' })
export class PanelView {
  private readonly viewState = signal<PanelViewName>('files');

  readonly view = this.viewState.asReadonly();

  show(view: PanelViewName): void {
    this.viewState.set(view);
  }

  toggle(view: PanelViewName): void {
    this.viewState.update((current) => (current === view ? 'files' : view));
  }
}
