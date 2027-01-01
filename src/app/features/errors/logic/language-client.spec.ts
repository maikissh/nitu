import { Text } from '@codemirror/state';

import { LanguageClient } from './language-client';
import { Diagnostic } from './language-text';

interface Sent {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code: number };
}

const doc = (text: string) => Text.of(text.split('\n'));

const wrong: Diagnostic = {
  message: 'Mal',
  range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } },
};

describe('LanguageClient', () => {
  let sent: Sent[];
  let diagnosed: [string, string, readonly Diagnostic[]][];
  let client: LanguageClient;

  beforeEach(() => {
    sent = [];
    diagnosed = [];
    client = new LanguageClient({
      root: '/mi código',
      send: (message) => sent.push(JSON.parse(message) as Sent),
      diagnosed: (path, text, diagnostics) => diagnosed.push([path, text.toString(), diagnostics]),
    });
  });

  const receive = (message: object) => client.receive(JSON.stringify(message));
  const methods = () => sent.map((message) => message.method);
  const lastOf = (method: string) => sent.filter((message) => message.method === method).at(-1)!;

  function start(pulls: boolean): void {
    client.start({ option: true });
    receive({
      id: sent[0].id,
      result: { capabilities: pulls ? { diagnosticProvider: {} } : {} },
    });
  }

  it('opens what was asked for before the server answered, with its last text', () => {
    client.start({ option: true });
    client.open('/mi código/a.ts', 'typescript', doc('a'));
    client.change('/mi código/a.ts', doc('ab'));
    client.filesChanged([{ path: '/mi código/b.ts', kind: 'changed' }]);
    expect(methods()).toEqual(['initialize']);
    expect(sent[0].params).toMatchObject({
      rootUri: 'file:///mi%20c%C3%B3digo',
      initializationOptions: { option: true },
    });

    receive({ id: sent[0].id, result: { capabilities: {} } });

    expect(methods()).toEqual(['initialize', 'initialized', 'textDocument/didOpen']);
    expect(lastOf('textDocument/didOpen').params).toEqual({
      textDocument: {
        uri: 'file:///mi%20c%C3%B3digo/a.ts',
        languageId: 'typescript',
        version: 2,
        text: 'ab',
      },
    });
  });

  it('sends each change with its version and only what changed', () => {
    start(false);
    client.open('/a.ts', 'typescript', doc('uno\ndos'));
    client.change('/a.ts', doc('uno\ndoce'));
    client.change('/a.ts', doc('uno\ndoce'));
    client.save('/a.ts');
    client.close('/a.ts');
    client.save('/a.ts');

    expect(methods().slice(2)).toEqual([
      'textDocument/didOpen',
      'textDocument/didChange',
      'textDocument/didSave',
      'textDocument/didClose',
    ]);
    expect(lastOf('textDocument/didChange').params).toEqual({
      textDocument: { uri: 'file:///a.ts', version: 2 },
      contentChanges: [
        {
          range: { start: { line: 1, character: 2 }, end: { line: 1, character: 3 } },
          text: 'ce',
        },
      ],
    });
  });

  it('takes the errors a server sends and drops those of an old version', () => {
    start(false);
    client.open('/a.ts', 'typescript', doc('a'));
    client.change('/a.ts', doc('b'));
    const publish = (version: number | undefined, uri = 'file:///a.ts') =>
      receive({
        method: 'textDocument/publishDiagnostics',
        params: { uri, version, diagnostics: [wrong] },
      });

    publish(1);
    publish(undefined, 'file:///other.ts');
    expect(diagnosed).toEqual([]);
    publish(2);
    publish(undefined);

    expect(diagnosed).toEqual([
      ['/a.ts', 'b', [wrong]],
      ['/a.ts', 'b', [wrong]],
    ]);
  });

  it('takes the errors of a Windows file written with other capitals', () => {
    start(false);
    client.open('C:\\Mi App\\src\\Á.ts', 'typescript', doc('a'));

    receive({
      method: 'textDocument/publishDiagnostics',
      params: { uri: 'file:///c%3A/mi%20app/SRC/%C3%A1.ts', diagnostics: [wrong] },
    });

    expect(diagnosed).toEqual([['C:\\Mi App\\src\\Á.ts', 'a', [wrong]]]);
  });

  it('asks for the errors of every open file after anything changes, if the server wants that', () => {
    start(true);
    client.open('/a.ts', 'typescript', doc('a'));
    const first = lastOf('textDocument/diagnostic');
    client.change('/a.ts', doc('b'));
    const second = lastOf('textDocument/diagnostic');

    receive({ id: first.id, result: { kind: 'full', items: [wrong] } });
    expect(diagnosed).toEqual([]);
    receive({ id: second.id, result: { kind: 'full', items: [wrong] } });
    expect(diagnosed).toEqual([['/a.ts', 'b', [wrong]]]);

    sent = [];
    client.filesChanged([{ path: '/b.ts', kind: 'deleted' }]);
    expect(sent[0].params).toEqual({ changes: [{ uri: 'file:///b.ts', type: 3 }] });
    expect(methods()).toEqual(['workspace/didChangeWatchedFiles', 'textDocument/diagnostic']);
  });

  it('answers everything the server asks so that it does not wait', () => {
    start(true);
    client.open('/a.ts', 'typescript', doc('a'));
    sent = [];

    receive({ id: 'w', method: 'client/registerCapability', params: {} });
    receive({ id: 7, method: 'workspace/configuration', params: {} });
    receive({ id: 8, method: 'workspace/diagnostic/refresh' });
    receive({ method: 'window/logMessage', params: {} });
    client.receive('not json');

    expect(sent[0]).toMatchObject({ id: 'w', result: null });
    expect(sent[1]).toMatchObject({ id: 7, error: { code: -32601 } });
    expect(sent[2]).toMatchObject({ id: 8, result: null });
    expect(methods().slice(3)).toEqual(['textDocument/diagnostic']);
  });
});
