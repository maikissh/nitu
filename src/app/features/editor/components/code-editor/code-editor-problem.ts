import { DocumentStatus } from '../../logic/editor-documents';
import { formatUnreadableReason } from '../../logic/unreadable-reasons';

export function formatEditorProblem(status: DocumentStatus): string | null {
  return status === 'loading' || status === 'ready'
    ? null
    : `Este archivo no se puede mostrar. ${formatUnreadableReason(status)}`;
}
