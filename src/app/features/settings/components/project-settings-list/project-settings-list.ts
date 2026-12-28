import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { ProjectColor, ProjectIcon } from '../../../../data/models';
import {
  DEFAULT_PROJECT_ICON,
  PROJECT_COLORS,
  PROJECT_ICONS,
  projectColorVar,
} from '../../../../data/projects/list/project-appearance';
import { errorCheckFor } from '../../../../data/projects/list/error-check';
import { MAX_PROJECT_NAME, projectName } from '../../../../data/projects/list/project-name';
import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { readIssueBoard, stageIssueBoard } from '../../logic/issue-board-draft';
import { SettingsDraft } from '../../logic/settings-draft';

const COLOR_NAMES: Record<ProjectColor, string> = {
  green: 'Verde',
  blue: 'Azul',
  cyan: 'Cian',
  magenta: 'Magenta',
  amber: 'Ámbar',
  orange: 'Naranja',
};

const ICON_NAMES: Record<ProjectIcon, string> = {
  code: 'Código',
  folder: 'Carpeta',
  terminal: 'Terminal',
  braces: 'Llaves',
  'git-branch': 'Rama de git',
  globe: 'Globo',
  server: 'Servidor',
  database: 'Base de datos',
  package: 'Paquete',
  book: 'Libro',
  rocket: 'Cohete',
  star: 'Estrella',
};

@Component({
  selector: 'nt-project-settings-list',
  imports: [Button, Icon],
  templateUrl: './project-settings-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'project-settings-list',
    '[class.project-settings-list--keyboard]': 'usingKeyboard()',
    '(keydown)': 'usingKeyboard.set(true)',
    '(pointerdown)': 'usingKeyboard.set(false)',
  },
})
export class ProjectSettingsList {
  private readonly store = inject(DataStore);
  private readonly draft = inject(SettingsDraft);
  readonly focused = input<string | null>(null);
  readonly boardRequested = output<string>();

  protected readonly usingKeyboard = signal(false);
  protected readonly maxName = MAX_PROJECT_NAME;

  protected readonly colors = [
    { id: null, name: 'Sin color', colorVar: null },
    ...PROJECT_COLORS.map((id) => ({ id, name: COLOR_NAMES[id], colorVar: projectColorVar(id) })),
  ];
  protected readonly icons = PROJECT_ICONS.map((id) => ({ id, name: ICON_NAMES[id] }));
  protected readonly projects = computed(() =>
    this.store.projects().map((project) => {
      const { path, color: stored = null, icon: storedIcon = DEFAULT_PROJECT_ICON } = project;
      const color = this.draft.read<ProjectColor | null>(`project.${path}.color`, stored);
      const typed = this.draft.read(`project.${path}.name`, project.name ?? '');
      return {
        path,
        folder: fileName(path),
        typed,
        name: typed.trim() || projectName(path),
        color,
        checkErrors: this.draft.read(
          `project.${path}.checkErrors`,
          errorCheckFor(project, this.store.askErrorCheck()) === true,
        ),
        icon: this.draft.read<ProjectIcon>(`project.${path}.icon`, storedIcon),
        colorVar: projectColorVar(color),
        board: readIssueBoard(this.draft, path, project.issueBoard ?? null),
      };
    }),
  );

  protected chooseName(path: string, name: string): void {
    const stored = this.project(path)?.name ?? '';
    this.draft.stage(`project.${path}.name`, name, stored, () => this.store.setProjectName(path, name));
  }

  protected chooseColor(path: string, color: ProjectColor | null): void {
    const stored = this.project(path)?.color ?? null;
    this.draft.stage(`project.${path}.color`, color, stored, () =>
      this.store.setProjectAppearance(path, { color }),
    );
  }

  protected chooseIcon(path: string, icon: ProjectIcon): void {
    const stored = this.project(path)?.icon ?? DEFAULT_PROJECT_ICON;
    this.draft.stage(`project.${path}.icon`, icon, stored, () =>
      this.store.setProjectAppearance(path, { icon }),
    );
  }

  protected chooseErrorCheck(path: string, checkErrors: boolean): void {
    const stored = errorCheckFor(this.project(path) ?? null, this.store.askErrorCheck()) === true;
    this.draft.stage(`project.${path}.checkErrors`, checkErrors, stored, () =>
      this.store.setErrorCheck(path, checkErrors),
    );
  }

  protected removeBoard(path: string): void {
    stageIssueBoard(this.draft, this.store, path, null);
  }

  private project(path: string) {
    return this.store.projects().find((project) => project.path === path);
  }
}
