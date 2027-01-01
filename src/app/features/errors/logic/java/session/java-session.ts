import { OpenText } from '../../../../editor/logic/documents/contents/editor-document';
import { LanguageClient, DiskChange } from '../../servers/protocol/language-client';
import { Mirror, PlacedDiagnostics } from '../diagnostics/java-diagnostics';

export interface JavaSession {
  root: string;
  id: number | null;
  client: LanguageClient | null;
  where: Mirror | null;
  isReady: boolean;
  isSettled: boolean;
  hasWarnings: boolean;
  found: Map<string, PlacedDiagnostics>;
  open: Map<string, OpenText>;
  waiting: DiskChange[];
}

export function createJavaSession(root: string): JavaSession {
  return {
    root,
    id: null,
    client: null,
    where: null,
    isReady: false,
    isSettled: false,
    hasWarnings: false,
    found: new Map(),
    open: new Map(),
    waiting: [],
  };
}
