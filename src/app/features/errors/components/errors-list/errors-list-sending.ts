import { Injectable, inject } from '@angular/core';

import { readTextFile } from '../../../../data/files/contents/text-files';
import { DraftsStore } from '../../../../data/store/drafts-store';
import { formatErrorMessage } from '../../../../data/terminals/agents/agent-message';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { AgentSending } from '../../../terminals/logic/agents/agent-sending';
import { errorFileContent } from './errors-list-content';
import { ErrorRow } from './errors-list-rows';

@Injectable({ providedIn: 'root' })
export class ErrorsListSending {
  private readonly draftsStore = inject(DraftsStore);
  private readonly documents = inject(EditorDocuments);
  private readonly sending = inject(AgentSending);

  async send(project: string, { path, error }: ErrorRow): Promise<void> {
    const edited = this.documents
      .openTexts()
      .find((open) => isSamePath(open.project, project) && isSamePath(open.path, path));
    const content = await errorFileContent(
      edited?.text.toString() ?? null,
      this.draftsStore.draftFor(project, path)?.text ?? null,
      () => readTextFile(path),
    );
    await this.sending.send(project, formatErrorMessage(project, path, error, content));
  }
}
