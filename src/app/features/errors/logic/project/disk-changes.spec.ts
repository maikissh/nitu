import { diskChanges } from './disk-changes';

describe('diskChanges', () => {
  it('tells new, changed and deleted files apart and lists those it no longer follows', () => {
    const found = (modified: string) => ({ kind: 'found' as const, modified, size: 1 });

    expect(
      diskChanges(
        [
          ['/same', found('1')],
          ['/changed', found('1')],
          ['/deleted', found('1')],
          ['/gone', found('1')],
        ],
        [
          ['/same', found('1')],
          ['/changed', found('2')],
          ['/deleted', { kind: 'missing' }],
          ['/new', found('1')],
        ],
      ),
    ).toEqual({
      changes: [
        { path: '/changed', kind: 'changed' },
        { path: '/deleted', kind: 'deleted' },
        { path: '/new', kind: 'created' },
      ],
      gone: ['/gone'],
    });
  });
});
