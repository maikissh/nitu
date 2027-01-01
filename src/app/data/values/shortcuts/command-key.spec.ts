import { isCommandKeyHeld } from './command-key';

describe('isCommandKeyHeld', () => {
  const ctrl = { ctrlKey: true, metaKey: false };
  const cmd = { ctrlKey: false, metaKey: true };

  it('is Cmd on macOS and Ctrl elsewhere', () => {
    expect(isCommandKeyHeld(cmd, 'macos')).toBe(true);
    expect(isCommandKeyHeld(ctrl, 'macos')).toBe(false);
    expect(isCommandKeyHeld(ctrl, 'linux')).toBe(true);
    expect(isCommandKeyHeld(cmd, 'windows')).toBe(false);
  });
});
