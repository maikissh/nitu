import { Text } from '@codemirror/state';

import { ErrorSource } from '../../../../data/models';
import { EditorProblem } from '../../../editor/logic/view/panels/editor-problems';
import { LanguageClient } from './protocol/language-client';
import { ServerKind } from './server-kinds';

export interface Link {
  kind: ServerKind;
  installation: string | null;
  session: Session | null;
  result: { text: Text; problems: EditorProblem[] } | null;
}

export interface OpenFile {
  path: string;
  text: Text;
  change: number;
  links: Map<ErrorSource, Link>;
}

export interface Session {
  key: string;
  kind: ServerKind;
  id: number | null;
  client: LanguageClient;
  files: Set<OpenFile>;
}
