import { HeldFolders } from './held-folders';

describe('HeldFolders', () => {
  it('holds a folder and what is inside until it is released', () => {
    const held = new HeldFolders();

    const release = held.hold('/code/w');

    expect([held.isHeld('/code/w'), held.isHeld('/code/w/app')]).toEqual([true, true]);
    expect([held.isHeld('/code'), held.isHeld('/code/w-other')]).toEqual([false, false]);
    expect([held.affects('/code'), held.affects('/code/w-other')]).toEqual([true, false]);
    release();
    expect([held.isHeld('/code/w'), held.affects('/code')]).toEqual([false, false]);
  });

  it('reads Windows paths without telling apart their letter case', () => {
    const held = new HeldFolders();

    held.hold('C:\\Code\\W');

    expect(held.isHeld('c:/code/w/app')).toBe(true);
  });
});
