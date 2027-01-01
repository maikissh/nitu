import { sendLanguageServer } from '../../../../../data/files/language/language-server';
import { LanguageClient } from '../../servers/protocol/language-client';
import { PlacedDiagnostics, placeDiagnostics } from '../diagnostics/java-diagnostics';
import { JavaSession } from './java-session';

export const JAVA_SETTINGS = {
  java: {
    autobuild: { enabled: true },
    configuration: { updateBuildConfiguration: 'automatic' },
    import: { generatesMetadataFilesAtProjectRoot: false },
  },
};

export interface JavaClientEvents {
  found: (uri: string, placed: PlacedDiagnostics) => void;
  projectStatus: (isHealthy: boolean) => void;
  ready: () => void;
}

export function createJavaClient(
  session: JavaSession,
  mirror: string,
  events: JavaClientEvents,
): LanguageClient {
  return new LanguageClient({
    root: mirror,
    settings: JAVA_SETTINGS,
    send: (message) =>
      void sendLanguageServer(session.id!, message).catch(() => undefined),
    diagnosed: () => undefined,
    published: (uri, diagnostics) => {
      const placed = placeDiagnostics(session.where!, uri, diagnostics);
      if (placed) {
        events.found(uri, placed);
      }
    },
    notified: (method, params) => {
      const { type, message } = (params ?? {}) as { type?: string; message?: string };
      if (method !== 'language/status') {
        return;
      }
      if (type === 'ProjectStatus') {
        events.projectStatus(message === 'OK');
      } else if (type === 'ServiceReady') {
        events.ready();
      }
    },
  });
}
