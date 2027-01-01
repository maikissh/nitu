import { signal } from '@angular/core';
import { Text } from '@codemirror/state';

import {
  ServerEvent,
  sendLanguageServer,
  stopLanguageServer,
} from '../../../../data/files/language/language-server';
import { ErrorSource, LanguageId } from '../../../../data/models';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { PendingTasks } from '../timing/pending-tasks';
import { LanguageClient } from './protocol/language-client';
import { Diagnostic } from './protocol/language-text';
import { Link, OpenFile, Session } from './server-files';
import { ServerKind } from './server-kinds';

const MAX_CRASHES = 2;

type Trouble = { kind: ServerKind } & ({ what: 'crashed' } | { what: 'failed'; reason: unknown });

export interface SessionsHost {
  root: () => string | null;
  installed: () => ReadonlySet<LanguageId>;
  diagnosed: (session: Session, path: string, text: Text, diagnostics: readonly Diagnostic[]) => void;
  changed: (file: OpenFile) => void;
  publish: () => void;
}

export class ServerSessions {
  private readonly sessions = new Map<string, Session>();
  private readonly crashes = new Map<string, number>();
  private readonly troubles = signal<ReadonlyMap<ErrorSource, Trouble>>(new Map());
  readonly pending = new PendingTasks();

  constructor(private readonly host: SessionsHost) {}

  failures(): string[] {
    return [...this.troubles().values()].map((trouble) =>
      trouble.what === 'crashed'
        ? texts().errors.serverCrashed(trouble.kind.name)
        : texts().errors.serverFailed(trouble.kind.name, failureText(trouble.reason)),
    );
  }

  all(): Session[] {
    return [...this.sessions.values()];
  }

  endAll(): void {
    for (const session of this.all()) {
      this.end(session);
    }
  }

  forgetFailures(): void {
    this.crashes.clear();
    this.troubles.set(new Map());
  }

  join(file: OpenFile, link: Link): void {
    const { kind } = link;
    const installation = link.installation!;
    const key = `${kind.source}\n${installation}`;
    if ((this.crashes.get(key) ?? 0) >= MAX_CRASHES) {
      return;
    }
    const session = this.sessions.get(key) ?? this.start(key, kind, installation);
    link.session = session;
    session.files.add(file);
    session.client.open(file.path, kind.languageIdFor(file.path, this.host.installed())!, file.text);
  }

  private start(key: string, kind: ServerKind, installation: string): Session {
    const session: Session = {
      key,
      kind,
      id: null,
      files: new Set(),
      client: new LanguageClient({
        root: installation,
        send: (message) => {
          if (session.id !== null) {
            void sendLanguageServer(session.id, message).catch(() => undefined);
          }
        },
        diagnosed: (path, text, diagnostics) => this.host.diagnosed(session, path, text, diagnostics),
      }),
    };
    this.sessions.set(key, session);
    const listen = (event: ServerEvent) => {
      if (event.kind === 'message') {
        session.client.receive(event.message);
      } else {
        this.lost(session, { kind, what: 'crashed' });
      }
    };
    this.pending.add(
      kind.start(this.host.root()!, installation, listen).then(
        ({ id, options }) => {
          if (this.sessions.get(key) !== session) {
            this.pending.add(stopLanguageServer(id));
            return;
          }
          session.id = id;
          session.client.start(options);
        },
        (reason) => this.lost(session, { kind, what: 'failed', reason }),
      ),
    );
    return session;
  }

  private lost(session: Session, trouble: Trouble): void {
    const { key, kind, files } = session;
    if (this.sessions.get(key) !== session) {
      return;
    }
    this.end(session);
    const crashes = (this.crashes.get(key) ?? 0) + 1;
    this.crashes.set(key, crashes);
    if (crashes >= MAX_CRASHES) {
      this.troubles.update((troubles) => new Map(troubles).set(kind.source, trouble));
    }
    for (const file of files) {
      const link = file.links.get(kind.source)!;
      link.session = null;
      link.result = null;
      this.host.changed(file);
      this.join(file, link);
    }
    this.host.publish();
  }

  end(session: Session): void {
    this.sessions.delete(session.key);
    if (session.id !== null) {
      this.pending.add(stopLanguageServer(session.id));
    }
  }

  leave(file: OpenFile, { session }: Link): void {
    if (!session) {
      return;
    }
    session.files.delete(file);
    session.client.close(file.path);
    if (!session.files.size) {
      this.end(session);
    }
  }
}
