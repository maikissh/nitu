import { isWebLink } from './web-links';

describe('isWebLink', () => {
  it('only accepts web addresses', () => {
    expect(isWebLink('https://example.com/a?b=1')).toBe(true);
    expect(isWebLink('HTTP://localhost:4200')).toBe(true);
    for (const url of [
      'file:///etc/passwd',
      'javascript:alert(1)',
      'ftp://example.com',
      'https://',
      'https://a b',
      ' https://example.com',
      'example.com',
    ]) {
      expect(isWebLink(url)).toBe(false);
    }
  });
});
