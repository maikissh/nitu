import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

import { ICON_FILES } from './icon-files';
import { IconName } from './icon-name';

export type { IconName } from './icon-name';

const OWN_COLORS: readonly IconName[] = ['antigravity', 'gemini', 'kimi', 'muse'];

@Component({
  selector: 'nt-icon',
  templateUrl: './icon.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'icon', '[class.icon--small]': 'small()', '[class.icon--claude]': "name() === 'claude'", 'aria-hidden': 'true' },
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly small = input(false, { transform: booleanAttribute });

  protected readonly file = computed(() => `icons/${ICON_FILES[this.name()]}`);
  protected readonly ownColors = computed(() => OWN_COLORS.includes(this.name()));
}
