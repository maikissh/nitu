import { texts } from '../../../../texts/texts';
import { DocumentStatus } from '../../logic/documents/editor-document';
import { formatUnreadableReason } from '../../logic/documents/unreadable-reasons';

export function formatEditorProblem(status: DocumentStatus): string | null {
  return status === 'loading' || status === 'ready'
    ? null
    : texts().editor.cannotShow(formatUnreadableReason(status));
}
