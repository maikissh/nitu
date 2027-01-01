import { createInitialData } from '../../storage/initial-data';
import { parseTitleBar, setTitleBar, usesOwnTitleBar } from './title-bar';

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
  it('always uses the one of Nitu on Windows', () => {
    expect(usesOwnTitleBar('system', 'windows')).toBe(true);
  });

  it('follows the choice on Linux', () => {
    expect(usesOwnTitleBar('system', 'linux')).toBe(false);
    expect(usesOwnTitleBar('nitu', 'linux')).toBe(true);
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
