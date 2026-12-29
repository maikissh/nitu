import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  output,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { ZoneNode } from '../../../../data/models';
import { diffTab, DIFF_TAB_KEY, findTerminal } from '../../../../data/projects/workspace/tabs';
import {
  MAIN_ZONE,
  MAX_ZONE_SIZE,
  MIN_ZONE_SIZE,
  ZoneBorder,
  activeZone,
  resizeZones,
  zoneLayout,
  zonesOf,
} from '../../../../data/projects/workspace/zones';
import { ResizeHandle } from '../../../../shared/resize-handle/resize-handle';
import { EmptyZone } from '../empty-zone/empty-zone';
import { DiffView } from '../../../changes/components/diff-view/diff-view';
import { EditorTabs } from '../../../editor/components/editor-tabs/editor-tabs';
import { EditorView } from '../../../editor/components/editor-view/editor-view';
import { editorPanelId, editorTabId } from '../../../editor/logic/tabs/editor-panel-ids';
import { TabDrag } from '../../../editor/logic/tabs/tab-drag';
import { TerminalView } from '../../../terminals/components/terminal-view/terminal-view';
import { texts } from '../../../../texts/texts';

const EMPTY_ZONE: ZoneNode = { id: MAIN_ZONE, tabs: [], active: null };

@Component({
  selector: 'nt-zone-grid',
  imports: [DiffView, EditorTabs, EditorView, EmptyZone, ResizeHandle, TerminalView],
  templateUrl: './zone-grid.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'zone-grid' },
})
export class ZoneGrid {
  protected readonly texts = texts;
  private readonly store = inject(DataStore);
  private readonly drag = inject(TabDrag);

  readonly agentSettingsChosen = output<void>();
  readonly fileCreated = output<void>();
  readonly saveFailed = output<boolean>();

  protected readonly minSize = MIN_ZONE_SIZE;
  protected readonly maxSize = MAX_ZONE_SIZE;
  private readonly root = linkedSignal<ZoneNode>(() => {
    const project = this.store.activeProject();
    return project ? (project.zones ?? zonesOf(project)[0]) : EMPTY_ZONE;
  });
  private readonly layout = computed(() => zoneLayout(this.root()));
  protected readonly borders = computed(() =>
    this.layout().borders.map((border) => {
      const across = border.direction === 'right';
      const taken = border.size / 100;
      return {
        ...border,
        across,
        span: (across ? border.width : border.height) / 100,
        left: across ? border.x + border.width * taken : border.x,
        top: across ? border.y : border.y + border.height * taken,
      };
    }),
  );
  protected readonly zones = computed(() => {
    const project = this.store.activeProject();
    const areas = this.layout().zones;
    const active = project ? activeZone(project).id : MAIN_ZONE;
    return areas.map(({ zone, x, y, width, height }, index) => {
      const terminal =
        project && zone.active !== null
          ? findTerminal(this.store.projects(), project.path, zone.active)
          : null;
      const drop = this.drag.dragged()?.drop;
      const diff = project && zone.active === DIFF_TAB_KEY ? diffTab(project) : null;
      return {
        id: zone.id,
        drop: drop?.zone === zone.id ? (drop.split ?? null) : null,
        x,
        y,
        width,
        height,
        project: project?.path ?? '',
        terminal: terminal?.id ?? null,
        diff,
        file: terminal || diff ? null : zone.active,
        active: areas.length > 1 && zone.id === active,
        label: areas.length > 1 ? texts().projects.zone(index + 1) : texts().settings.sections.editor,
        panelId: editorPanelId(zone.id),
        labelledBy:
          zone.active === null ? null : editorTabId(zone.id, zone.tabs.indexOf(zone.active)),
      };
    });
  });

  protected async activate(zone: string): Promise<void> {
    const project = this.store.activeProject();
    if (project) {
      await this.store.activateZone(project.path, zone);
    }
  }

  protected onSize({ path }: ZoneBorder, size: number): void {
    this.root.update((root) => resizeZones(root, path, size));
  }

  protected async save({ path }: ZoneBorder, size: number): Promise<void> {
    const project = this.store.activeProject();
    if (!project) {
      return;
    }
    const saved = await this.store.resizeZoneBorder(project.path, path, size);
    this.saveFailed.emit(!saved);
    if (!saved) {
      this.root.set(this.store.activeProject()?.zones ?? EMPTY_ZONE);
    }
  }
}
