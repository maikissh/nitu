import { AppData, System, TitleBar } from '../../../models';

export const DEFAULT_TITLE_BAR: TitleBar = 'system';

export const TITLE_BARS: readonly TitleBar[] = ['system', 'nitu'];

export function parseTitleBar(value: unknown): TitleBar {
  return TITLE_BARS.find((titleBar) => titleBar === value) ?? DEFAULT_TITLE_BAR;
}

export function usesOwnTitleBar(system: System, decorated: boolean, onboarding: boolean): boolean {
  if (system === 'macos') {
    return false;
  }
  return system === 'windows' ? !onboarding : !decorated;
}

export function needsRestartForTitleBar(titleBar: TitleBar, decorated: boolean | null): boolean {
  return decorated !== null && (titleBar === 'nitu') === decorated;
}

export function setTitleBar(data: AppData, titleBar: TitleBar): AppData | null {
  if (!TITLE_BARS.includes(titleBar)) {
    return null;
  }
  const { titleBar: _, ...rest } = data;
  return titleBar === DEFAULT_TITLE_BAR ? rest : { ...rest, titleBar };
}
