import { SHORTCUTS } from '../../../../data/values/shortcuts/default-shortcuts';
import { SHORTCUT_GROUPS } from './shortcut-settings-list-groups';

describe('SHORTCUT_GROUPS', () => {
  it('has every shortcut exactly once', () => {
    const grouped = SHORTCUT_GROUPS.flatMap(({ shortcuts }) => shortcuts);

    expect([...grouped].sort()).toEqual(SHORTCUTS.map(({ id }) => id).sort());
  });
});
