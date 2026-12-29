import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

import { texts } from '../../texts/texts';
import { SHORTCUTS, formatShortcut, systemFor } from '../shortcuts/shortcuts';

@Component({
  selector: 'nt-shortcut-list',
  templateUrl: './shortcut-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShortcutList {
  readonly full = input(false, { transform: booleanAttribute });

  protected readonly texts = texts;
  private readonly system = systemFor(navigator.userAgent);

  protected readonly rows = computed(() =>
    SHORTCUTS.map((shortcut) => ({
      id: shortcut.id,
      label: texts().shortcuts.labels[shortcut.id],
      keys: formatShortcut(shortcut, this.system),
    })),
  );
}
