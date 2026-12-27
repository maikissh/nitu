import { declaresAngular } from './errors-list-manifest';

describe('declaresAngular', () => {
  it('tells an Angular project by what its package.json declares', () => {
    expect(declaresAngular('{"dependencies":{"@angular/core":"22.3.4"}}')).toBe(true);
    expect(declaresAngular('{"devDependencies":{"@angular/core":"~15.0"}}')).toBe(true);
    expect(declaresAngular('{"dependencies":{"@angular/cdk":"1"}}')).toBe(false);
    expect(['{}', 'null', '{ broken'].map(declaresAngular)).toEqual([false, false, false]);
  });
});
