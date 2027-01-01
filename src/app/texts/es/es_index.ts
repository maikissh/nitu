import { appMenu } from './general/es_app-menu';
import { changes } from './code/es_changes';
import { common } from './general/es_common';
import { editor } from './code/es_editor';
import { errors } from './code/es_errors';
import { failures } from './general/es_failures';
import { files } from './code/es_files';
import { issues } from './workspace/es_issues';
import { languages } from './settings/es_languages';
import { notices } from './general/es_notices';
import { projects } from './workspace/es_projects';
import { search } from './code/es_search';
import { settings } from './settings/es_settings';
import { shortcuts } from './settings/es_shortcuts';
import { terminals } from './workspace/es_terminals';
import { tray } from './general/es_tray';
import { webProblems } from './code/es_web-problems';
import { welcome } from './workspace/es_welcome';

export const es = { appMenu, changes, common, editor, errors, failures, files, issues, languages, notices, projects, search, settings, shortcuts, terminals, tray, webProblems, welcome };

export type Texts = typeof es;
