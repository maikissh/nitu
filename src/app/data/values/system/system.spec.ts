import { systemFor } from './system';

describe('systemFor', () => {
  it('recognizes Windows and treats the rest as Linux', () => {
    expect(systemFor('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(systemFor('Mozilla/5.0 (X11; Linux x86_64)')).toBe('linux');
    expect(systemFor('')).toBe('linux');
  });
});
