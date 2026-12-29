import { failureCode, failureText } from './failures';
import { useLocale } from './texts';

describe('failureText', () => {
  afterEach(() => useLocale('es'));

  it('writes the sentence of a code with its data', () => {
    const failure = { code: 'nameTakenIn', name: 'a.ts', place: 'nitu' };

    expect(failureText(failure)).toBe('Ya hay un «a.ts» en nitu');
    useLocale('en');
    expect(failureText(failure)).toBe('There’s already a “a.ts” in nitu');
  });

  it('writes the sentence of a failure carried inside another one', () => {
    const failure = { code: 'saveFailed', cause: { code: 'notAFile' } };

    expect(failureText(failure)).toBe('No se ha podido guardar el archivo: esto no es un archivo');
    useLocale('en');
    expect(failureText(failure)).toBe('Couldn’t save the file: this isn’t a file');
  });

  it('keeps what the system says and lists as they come', () => {
    expect(failureText({ code: 'renameFailed', cause: { code: 'system', detail: 'EXDEV' } })).toBe(
      'No se ha podido renombrar: EXDEV',
    );
    expect(failureText({ code: 'programsNotFound', programs: ['pi', 'omp'] })).toBe(
      'No se ha encontrado «pi» ni «omp» en el PATH.',
    );
  });

  it('shows anything it does not know as it is', () => {
    expect(failureText('Ya existe algo')).toBe('Ya existe algo');
    expect(failureText(new Error('boom'))).toBe('Error: boom');
    expect(failureText({ code: 'toString' })).toBe('[object Object]');
    expect(failureText(null)).toBe('null');
    expect(failureText(undefined)).toBe('undefined');
  });
});

describe('failureCode', () => {
  it('gives the code only of a known failure', () => {
    expect(failureCode({ code: 'nameTaken' })).toBe('nameTaken');
    expect(failureCode({ code: 'nope' })).toBeNull();
    expect(failureCode('nameTaken')).toBeNull();
  });
});
