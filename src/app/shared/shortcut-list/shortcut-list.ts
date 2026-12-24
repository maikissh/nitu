import { ChangeDetectionStrategy, Component } from '@angular/core';

import { SHORTCUTS, formatShortcut, systemFor } from '../shortcuts/shortcuts';

@Component({
  selector: 'nt-shortcut-list',
  templateUrl: './shortcut-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShortcutList {
  private readonly system = systemFor(navigator.userAgent);

  protected readonly rows = SHORTCUTS.map((shortcut) => ({
    id: shortcut.id,
    label: shortcut.label,
    keys: formatShortcut(shortcut, this.system),
  }));
}
