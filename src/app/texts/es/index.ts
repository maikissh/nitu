import { changes } from './changes';
import { common } from './common';
import { editor } from './editor';
import { errors } from './errors';
import { failures } from './failures';
import { files } from './files';
import { issues } from './issues';
import { languages } from './languages';
import { notices } from './notices';
import { projects } from './projects';
import { search } from './search';
import { settings } from './settings';
import { shortcuts } from './shortcuts';
import { terminals } from './terminals';
import { tray } from './tray';
import { webProblems } from './web-problems';
import { welcome } from './welcome';

export const es = { changes, common, editor, errors, failures, files, issues, languages, notices, projects, search, settings, shortcuts, terminals, tray, webProblems, welcome };

export type Texts = typeof es;
