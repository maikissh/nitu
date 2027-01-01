import { Injectable, inject } from '@angular/core';

import { OpenTerminals } from './open-terminals';
import { TerminalSession } from '../screen/terminal-session';

@Injectable({ providedIn: 'root' })
export class TerminalFocus {
  private readonly terminals = inject(OpenTerminals);
  private pendingFocus: string | null = null;

  focus(id: string): void {
    const session = this.terminals.find(id);
    if (session?.element.isConnected) {
      session.focus();
    } else {
      this.pendingFocus = id;
    }
  }

  onShown(session: TerminalSession, activeTab: boolean): void {
    const focused = document.activeElement;
    const idle = !focused || focused === document.body;
    if (this.pendingFocus === session.id || (idle && activeTab && this.pendingFocus === null)) {
      session.focus();
      this.pendingFocus = null;
    }
  }
}
