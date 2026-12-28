import { parseProgramStatus } from './program-status';

const encode = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

describe('parseProgramStatus', () => {
  it('reads the state and its details, with texts in UTF-8', () => {
    const data = `state=blocked:kind=permission:id=ses_1:app=opencode:msg=${encode('¿Sigo?')}:title=${encode('Año nuevo')}`;

    expect(parseProgramStatus(data)).toEqual({
      state: 'blocked',
      kind: 'permission',
      id: 'ses_1',
      app: 'opencode',
      message: '¿Sigo?',
      title: 'Año nuevo',
    });
  });

  it('drops what it does not know or cannot decode', () => {
    expect(parseProgramStatus('state=idle:kind=other:x=1:=2:title=%%%:id=')).toEqual({ state: 'idle' });
  });

  it('rejects a report without a known state or too long', () => {
    expect(parseProgramStatus('')).toBeNull();
    expect(parseProgramStatus('kind=question')).toBeNull();
    expect(parseProgramStatus('state=sleeping')).toBeNull();
    expect(parseProgramStatus(`state=idle:msg=${'a'.repeat(8192)}`)).toBeNull();
  });
});
