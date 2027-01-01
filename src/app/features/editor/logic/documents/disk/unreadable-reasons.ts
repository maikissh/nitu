import { UnreadableReason } from '../../../../../data/models';
import { texts } from '../../../../../texts/texts';

export function formatUnreadableReason(reason: UnreadableReason | 'failed'): string {
  return texts().editor.unreadable[reason];
}
