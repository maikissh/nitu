import { DiffTab, Tab, TerminalTab } from '../../models';

export const DIFF_TAB_KEY = 'diff';

export function isTerminalTab(tab: Tab): tab is TerminalTab {
  return typeof tab !== 'string' && tab.kind === 'terminal';
}

export function isDiffTab(tab: Tab): tab is DiffTab {
  return typeof tab !== 'string' && tab.kind === 'diff';
}

export function tabKey(tab: Tab): string {
  if (typeof tab === 'string') {
    return tab;
  }
  return tab.kind === 'diff' ? DIFF_TAB_KEY : tab.id;
}
