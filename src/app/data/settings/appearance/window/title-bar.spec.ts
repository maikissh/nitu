import { createInitialData } from '../../../storage/initial-data';
import { needsRestartForTitleBar, parseTitleBar, setTitleBar, usesOwnTitleBar } from './title-bar';

describe('parseTitleBar', () => {
  it.each([
    ['nitu', 'nitu'],
    ['system', 'system'],
    ['other', 'system'],
    [undefined, 'system'],
  ])('reads %s as %s', (stored, expected) => {
    expect(parseTitleBar(stored)).toBe(expected);
  });
});

describe('usesOwnTitleBar', () => {
  it('always uses the one of the system on macOS', () => {
    expect(usesOwnTitleBar('macos', true, false)).toBe(false);
    expect(usesOwnTitleBar('macos', false, true)).toBe(false);
  });

  it('uses the one of Nitu on Windows except during onboarding', () => {
    expect(usesOwnTitleBar('windows', true, false)).toBe(true);
    expect(usesOwnTitleBar('windows', false, true)).toBe(false);
  });

  it('follows how the window was opened on Linux', () => {
    expect(usesOwnTitleBar('linux', true, false)).toBe(false);
    expect(usesOwnTitleBar('linux', false, false)).toBe(true);
    expect(usesOwnTitleBar('linux', false, true)).toBe(true);
  });
});

describe('needsRestartForTitleBar', () => {
  it('asks to restart only when the window was opened with the other bar', () => {
    expect(needsRestartForTitleBar('nitu', true)).toBe(true);
    expect(needsRestartForTitleBar('system', false)).toBe(true);
    expect(needsRestartForTitleBar('system', true)).toBe(false);
    expect(needsRestartForTitleBar('nitu', false)).toBe(false);
  });

  it('does not ask while the window is unknown', () => {
    expect(needsRestartForTitleBar('nitu', null)).toBe(false);
  });
});

describe('setTitleBar', () => {
  it('stores the choice without changing the input', () => {
    const data = createInitialData();

    expect(setTitleBar(data, 'nitu')?.titleBar).toBe('nitu');
    expect(data.titleBar).toBeUndefined();
  });

  it('does not store the default', () => {
    const data = { ...createInitialData(), titleBar: 'nitu' as const };

    expect(setTitleBar(data, 'system')).not.toHaveProperty('titleBar');
  });

  it('rejects an unknown bar', () => {
    expect(setTitleBar(createInitialData(), 'other' as never)).toBeNull();
  });
});
