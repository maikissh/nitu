import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { ProjectColor, ProjectIcon } from '../../../../data/models';
import {
  DEFAULT_PROJECT_ICON,
  PROJECT_COLORS,
  PROJECT_ICONS,
  projectColorVar,
} from '../../../../data/projects/list/project-appearance';
import { errorCheckFor } from '../../../../data/projects/list/error-check';
import { MAX_PROJECT_NAME, projectName } from '../../../../data/projects/list/project-name';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { readIssueBoard, stageIssueBoard } from '../../logic/issue-board-draft';
import { SettingsDraft } from '../../logic/settings-draft';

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
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly draft = inject(SettingsDraft);
  readonly focused = input<string | null>(null);
  readonly boardRequested = output<string>();

  protected readonly texts = texts;
  protected readonly usingKeyboard = signal(false);
  protected readonly maxName = MAX_PROJECT_NAME;

  protected readonly colors = computed(() => {
    const { noColor, colors } = texts().settings.projects;
    return [
      { id: null, name: noColor, colorVar: null },
      ...PROJECT_COLORS.map((id) => ({ id, name: colors[id], colorVar: projectColorVar(id) })),
    ];
  });
  protected readonly icons = computed(() =>
    PROJECT_ICONS.map((id) => ({ id, name: texts().settings.projects.icons[id] })),
  );
  protected readonly focusedProject = computed(() => {
    const path = this.focused();
    return path === null ? null : originalProject(this.projectsStore.projects(), path)?.path;
  });
  protected readonly projects = computed(() =>
    this.projectsStore.projects().filter((project) => !project.worktreeOf).map((project) => {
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
          errorCheckFor(project, this.settingsStore.askErrorCheck()) === true,
        ),
        icon: this.draft.read<ProjectIcon>(`project.${path}.icon`, storedIcon),
        colorVar: projectColorVar(color),
        board: readIssueBoard(this.draft, path, project.issueBoard ?? null),
      };
    }),
  );

  protected chooseName(path: string, name: string): void {
    const stored = this.project(path)?.name ?? '';
    this.draft.stage(`project.${path}.name`, name, stored, () => this.projectsStore.setProjectName(path, name));
  }

  protected chooseColor(path: string, color: ProjectColor | null): void {
    const stored = this.project(path)?.color ?? null;
    this.draft.stage(`project.${path}.color`, color, stored, () =>
      this.projectsStore.setProjectAppearance(path, { color }),
    );
  }

  protected chooseIcon(path: string, icon: ProjectIcon): void {
    const stored = this.project(path)?.icon ?? DEFAULT_PROJECT_ICON;
    this.draft.stage(`project.${path}.icon`, icon, stored, () =>
      this.projectsStore.setProjectAppearance(path, { icon }),
    );
  }

  protected chooseErrorCheck(path: string, checkErrors: boolean): void {
    const stored = errorCheckFor(this.project(path), this.settingsStore.askErrorCheck()) === true;
    this.draft.stage(`project.${path}.checkErrors`, checkErrors, stored, () =>
      this.projectsStore.setErrorCheck(path, checkErrors),
    );
  }

  protected removeBoard(path: string): void {
    stageIssueBoard(this.draft, this.projectsStore, path, null);
  }

  private project(path: string) {
    return originalProject(this.projectsStore.projects(), path);
  }
}
