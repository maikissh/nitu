import { Text } from '@codemirror/state';

import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { pathToUri, uriToPath } from '../../../../../data/values/paths/file-uris';
import { texts } from '../../../../../texts/texts';
import { Diagnostic, contentChange } from './language-text';

export type DiskChangeKind = 'created' | 'changed' | 'deleted';

export interface DiskChange {
  path: string;
  kind: DiskChangeKind;
}

export interface ClientOptions {
  root: string;
  send: (message: string) => void;
  diagnosed: (path: string, text: Text, diagnostics: readonly Diagnostic[]) => void;
  settings?: Record<string, unknown>;
  published?: (uri: string, diagnostics: readonly Diagnostic[]) => void;
  notified?: (method: string, params: unknown) => void;
}

interface Document {
  path: string;
  languageId: string;
  version: number;
  text: Text;
}

interface Incoming {
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
}

const CHANGE_TYPES: Record<DiskChangeKind, number> = { created: 1, changed: 2, deleted: 3 };

const ACCEPTED_REQUESTS = [
  'client/registerCapability',
  'client/unregisterCapability',
  'window/workDoneProgress/create',
  'workspace/diagnostic/refresh',
];

const CAPABILITIES = {
  general: { positionEncodings: ['utf-16'] },
  textDocument: {
    synchronization: { didSave: true },
    publishDiagnostics: { versionSupport: true },
    diagnostic: { dynamicRegistration: false, relatedDocumentSupport: false },
  },
  workspace: {
    didChangeWatchedFiles: { dynamicRegistration: true },
    diagnostics: { refreshSupport: true },
  },
};

const SETTINGS_CAPABILITIES = {
  general: { positionEncodings: ['utf-16'] },
  textDocument: { synchronization: { didSave: true }, publishDiagnostics: {} },
  window: { workDoneProgress: true },
  workspace: {
    configuration: true,
    workspaceFolders: true,
    didChangeWatchedFiles: { dynamicRegistration: true },
  },
};

export class LanguageClient {
  private readonly documents = new Map<string, Document>();
  private readonly waiting = new Map<number, (result: unknown) => void>();
  private lastId = 0;
  private ready = false;
  private pulls = false;

  constructor(private readonly options: ClientOptions) {}

  start(initializationOptions: unknown): void {
    this.request(
      'initialize',
      {
        processId: null,
        rootUri: pathToUri(this.options.root),
        capabilities: this.options.settings ? SETTINGS_CAPABILITIES : CAPABILITIES,
        initializationOptions,
      },
      (result) => {
        const { capabilities } = (result ?? {}) as { capabilities?: { diagnosticProvider?: unknown } };
        this.pulls = !!capabilities?.diagnosticProvider;
        this.ready = true;
        this.notify('initialized', {});
        if (this.options.settings) {
          this.notify('workspace/didChangeConfiguration', { settings: this.options.settings });
        }
        for (const [uri, document] of this.documents) {
          this.notifyOpen(uri, document);
        }
        this.pull();
      },
    );
  }

  open(path: string, languageId: string, text: Text): void {
    const uri = pathToUri(path);
    const document = { path, languageId, version: 1, text };
    this.documents.set(uri, document);
    if (this.ready) {
      this.notifyOpen(uri, document);
      this.pull();
    }
  }

  change(path: string, text: Text): void {
    const uri = pathToUri(path);
    const document = this.documents.get(uri);
    if (!document || document.text.eq(text)) {
      return;
    }
    const before = document.text;
    document.text = text;
    document.version += 1;
    if (this.ready) {
      this.notify('textDocument/didChange', {
        textDocument: { uri, version: document.version },
        contentChanges: [contentChange(before, text)],
      });
      this.pull();
    }
  }

  save(path: string): void {
    const uri = pathToUri(path);
    if (this.ready && this.documents.has(uri)) {
      this.notify('textDocument/didSave', { textDocument: { uri } });
    }
  }

  close(path: string): void {
    const uri = pathToUri(path);
    if (this.documents.delete(uri) && this.ready) {
      this.notify('textDocument/didClose', { textDocument: { uri } });
      this.pull();
    }
  }

  filesChanged(changes: readonly DiskChange[]): void {
    if (!this.ready || !changes.length) {
      return;
    }
    this.notify('workspace/didChangeWatchedFiles', {
      changes: changes.map(({ path, kind }) => ({ uri: pathToUri(path), type: CHANGE_TYPES[kind] })),
    });
    this.pull();
  }

  ask(method: string, params: unknown): Promise<unknown> {
    return new Promise((resolve) => this.request(method, params, resolve));
  }

  tell(method: string, params: unknown): void {
    this.notify(method, params);
  }

  receive(text: string): void {
    let message: Incoming;
    try {
      message = JSON.parse(text) as Incoming;
    } catch {
      return;
    }
    const { id, method, params, result } = message;
    if (method !== undefined && id !== undefined) {
      this.answer(id, method, params);
    } else if (method === 'textDocument/publishDiagnostics') {
      this.published(params as { uri: string; version?: number; diagnostics: Diagnostic[] });
    } else if (method === undefined && typeof id === 'number') {
      const resolve = this.waiting.get(id);
      this.waiting.delete(id);
      resolve?.(result);
    } else if (method !== undefined) {
      this.options.notified?.(method, params);
    }
  }

  private answer(id: number | string, method: string, params: unknown): void {
    const { settings } = this.options;
    if (settings && method === 'workspace/configuration') {
      const { items } = params as { items: { section?: string }[] };
      this.write({ id, result: items.map(({ section }) => settings[section ?? ''] ?? null) });
      return;
    }
    this.write(
      ACCEPTED_REQUESTS.includes(method)
        ? { id, result: null }
        : { id, error: { code: -32601, message: texts().errors.requestNotSupported } },
    );
    if (method === 'workspace/diagnostic/refresh') {
      this.pull();
    }
  }

  private published({
    uri,
    version,
    diagnostics,
  }: {
    uri: string;
    version?: number;
    diagnostics: Diagnostic[];
  }): void {
    if (this.options.published) {
      this.options.published(uri, diagnostics);
      return;
    }
    const path = uriToPath(uri);
    const document = path === null ? undefined : this.documentAt(path);
    const outdated = typeof version === 'number' && version !== document?.version;
    if (document && !this.pulls && !outdated) {
      this.options.diagnosed(document.path, document.text, diagnostics);
    }
  }

  private documentAt(path: string): Document | undefined {
    return (
      this.documents.get(pathToUri(path)) ??
      [...this.documents.values()].find((document) => isSamePath(document.path, path))
    );
  }

  private pull(): void {
    if (!this.ready || !this.pulls) {
      return;
    }
    for (const [uri, document] of this.documents) {
      const { version, text } = document;
      this.request('textDocument/diagnostic', { textDocument: { uri } }, (result) => {
        const items = (result as { items?: Diagnostic[] } | undefined)?.items;
        if (items && this.documents.get(uri) === document && document.version === version) {
          this.options.diagnosed(document.path, text, items);
        }
      });
    }
  }

  private notifyOpen(uri: string, { languageId, version, text }: Document): void {
    this.notify('textDocument/didOpen', {
      textDocument: { uri, languageId, version, text: text.toString() },
    });
  }

  private request(method: string, params: unknown, resolve: (result: unknown) => void): void {
    this.lastId += 1;
    this.waiting.set(this.lastId, resolve);
    this.write({ id: this.lastId, method, params });
  }

  private notify(method: string, params: unknown): void {
    this.write({ method, params });
  }

  private write(message: object): void {
    this.options.send(JSON.stringify({ jsonrpc: '2.0', ...message }));
  }
}
