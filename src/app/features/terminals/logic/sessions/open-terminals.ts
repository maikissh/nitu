import { Injectable } from '@angular/core';

import { TerminalSession } from '../screen/terminal-session';

@Injectable({ providedIn: 'root' })
export class OpenTerminals {
  private readonly sessions = new Map<string, TerminalSession>();
  disposing: Promise<unknown> = Promise.resolve();

  all(): TerminalSession[] {
    return [...this.sessions.values()];
  }

  find(id: string): TerminalSession | null {
    return this.sessions.get(id) ?? null;
  }

  add(session: TerminalSession): void {
    this.sessions.set(session.id, session);
  }

  remove(id: string): void {
    this.sessions.delete(id);
  }
}
