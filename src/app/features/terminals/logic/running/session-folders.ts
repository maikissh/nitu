import { Injectable, inject } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { OpenTerminals } from '../sessions/open-terminals';
import { TerminalSession } from '../screen/terminal-session';

@Injectable({ providedIn: 'root' })
export class SessionFolders {
  private readonly dataStore = inject(DataStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly terminals = inject(OpenTerminals);

  constructor() {
    this.dataStore.beforeClosing(() =>
      Promise.all(this.terminals.all().map((session) => this.save(session))),
    );
  }

  async save(session: TerminalSession): Promise<void> {
    if (session.runsAgent) {
      return;
    }
    const { folder } = await session.readState();
    if (folder) {
      await this.tabsStore.setTerminalFolder(session.project, session.id, folder);
    }
  }
}
