import { SplitDirection, Zone } from '../../../../../data/models';
import { TabsStore } from '../../../../../data/store/tabs-store';
import { TerminalSessions } from '../../../../terminals/logic/sessions/terminal-sessions';

export interface MoveStores {
  tabs: TabsStore;
  sessions: TerminalSessions;
}

export async function moveTabByMenu(
  stores: MoveStores,
  project: { path: string },
  zones: readonly Zone[],
  zone: string,
  key: string,
  action: string,
): Promise<boolean> {
  const at = zones.findIndex((each) => each.id === zone);
  let saved: boolean;
  if (action === 'next') {
    const next = zones[(at + 1) % zones.length];
    saved = await stores.tabs.moveTab(project.path, key, next.id, next.tabs.length);
  } else {
    const direction = action as SplitDirection;
    saved =
      zones[at].tabs.length > 1
        ? await stores.tabs.splitWithTab(project.path, zone, direction, crypto.randomUUID(), key)
        : await stores.sessions.splitShell(project.path, zone, direction);
  }
  return saved;
}
