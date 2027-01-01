import { Injectable, inject } from '@angular/core';

import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { JavaErrors } from '../../../errors/logic/java/java-errors';
import { ProjectErrors } from '../../../errors/logic/project/project-errors';
import { ServerErrors } from '../../../errors/logic/servers/server-errors';
import { TerminalSessions } from '../../../terminals/logic/sessions/terminal-sessions';
import { HeldFolders } from './held-folders';

@Injectable({ providedIn: 'root' })
export class FolderClosing {
  private readonly held = inject(HeldFolders);
  private readonly documents = inject(EditorDocuments);
  private readonly terminals = inject(TerminalSessions);
  private readonly server = inject(ServerErrors);
  private readonly java = inject(JavaErrors);
  private readonly errors = inject(ProjectErrors);

  async whileClosed<T>(folder: string, task: () => Promise<T>): Promise<T> {
    const release = this.held.hold(folder);
    try {
      await this.documents.settled();
      await Promise.all([this.server.stop(), this.java.stop(), this.errors.stop()]);
      await this.terminals.closeFolder(folder);
      return await task();
    } finally {
      release();
      this.terminals.restart();
    }
  }
}
