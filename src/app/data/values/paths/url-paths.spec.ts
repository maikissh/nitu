import { toUrlPath } from './url-paths';

describe('toUrlPath', () => {
  it('keeps the folders apart and encodes each name', () => {
    expect(toUrlPath('/a b/#1/index.html')).toBe('a%20b/%231/index.html');
    expect(toUrlPath('C:\\web\\año.html')).toBe('C%3A/web/a%C3%B1o.html');
  });
});
