import { ListFacts, errorsListState } from './errors-list-state';

describe('errorsListState', () => {
  const facts: ListFacts = {
    setup: 'ready',
    installed: new Set(['typescript']),
    checksJava: false,
    isPreparingJava: false,
    isDetectingLanguages: false,
    isChecking: false,
    hasFiles: false,
    hasOffer: false,
    hasFailure: false,
    hasServerFailures: false,
  };

  it('says which languages have no errors', () => {
    expect(errorsListState(facts)).toBe('noTypeScriptErrors');
    expect(errorsListState({ ...facts, installed: new Set(['angular', 'typescript']) })).toBe(
      'noneAtAll',
    );
  });

  it('says nothing when there are errors to list', () => {
    expect(errorsListState({ ...facts, hasFiles: true })).toBeNull();
  });

  it('says what is missing to check TypeScript', () => {
    expect(errorsListState({ ...facts, setup: 'no-config' })).toBe('noTypeScriptConfig');
    expect(errorsListState({ ...facts, setup: 'no-node' })).toBe('noNode');
  });

  it('has nothing to check without languages', () => {
    expect(errorsListState({ ...facts, installed: new Set() })).toBe('nothingToCheck');
  });
});
