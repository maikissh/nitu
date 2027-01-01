import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { SettingsStore } from '../../../../data/store/settings-store';
import { ShortcutId } from '../../../../data/models';
import {
  ShortcutChanges,
  ShortcutProblem,
  currentShortcuts,
  factoryKeys,
  mergeShortcutChanges,
  validateShortcutKeys,
} from '../../../../data/settings/shortcuts/shortcut-settings';
import { NUMBER_KEY } from '../../../../data/values/shortcuts/default-shortcuts';
import { systemFor } from '../../../../data/values/system/system';
import { Button } from '../../../../shared/button/button';
import { formatShortcut, holdShortcuts } from '../../../../shared/shortcuts/shortcuts';
import { texts } from '../../../../texts/texts';
import { SettingsDraft } from '../../logic/settings-draft';
import { capturedKeys, changeShortcut, restoreShortcuts } from './shortcut-settings-list-changes';
import { SHORTCUT_GROUPS } from './shortcut-settings-list-groups';

const DRAFT_KEY = 'shortcuts';
const NO_CHANGES: ShortcutChanges = {};

@Component({
  selector: 'nt-shortcut-settings-list',
  imports: [Button],
  templateUrl: './shortcut-settings-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'shortcut-settings-list' },
})
export class ShortcutSettingsList {
  protected readonly texts = texts;
  private readonly settingsStore = inject(SettingsStore);
  private readonly draft = inject(SettingsDraft);
  private readonly system = systemFor(navigator.userAgent);
  private readonly firstKeys = viewChild<string, ElementRef<HTMLButtonElement>>('keys', { read: ElementRef });
  private release: (() => void) | null = null;

  protected readonly waiting = signal<ShortcutId | null>(null);
  private readonly problem = signal<{ id: ShortcutId; problem: ShortcutProblem } | null>(null);
  protected readonly announcement = signal('');

  private readonly pending = computed(() => this.draft.read(DRAFT_KEY, NO_CHANGES));
  private readonly custom = computed(() =>
    mergeShortcutChanges(this.settingsStore.customShortcuts(), this.pending(), this.system),
  );
  protected readonly anyChanged = computed(() => Object.keys(this.custom()).length > 0);
  private readonly rows = computed(() =>
    currentShortcuts(this.custom(), this.system).map((shortcut) => {
      const { id } = shortcut;
      const rejected = this.problem();
      return {
        id,
        label: texts().shortcuts.labels[id],
        keys: formatShortcut(shortcut, this.system),
        changed: id in this.custom(),
        pending: id in this.pending(),
        problem: rejected?.id === id ? this.reason(id, rejected.problem) : null,
      };
    }),
  );

  protected readonly groups = computed(() =>
    SHORTCUT_GROUPS.map(({ id, shortcuts }) => ({
      id,
      name: texts().shortcuts.groups[id],
      rows: shortcuts.map((shortcut) => this.rows().find((row) => row.id === shortcut)!),
    })),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.release?.());
  }

  protected start(id: ShortcutId, button: HTMLElement): void {
    if (this.waiting() !== id) {
      this.stopWaiting();
      this.release = holdShortcuts();
      this.waiting.set(id);
      this.problem.set(null);
      this.announce(id, texts().settings.shortcuts.pressKeys);
    }
    button.focus();
  }

  protected cancel(id: ShortcutId): void {
    if (this.waiting() === id) {
      this.stopWaiting();
      this.problem.set(null);
      this.announcement.set('');
    }
  }

  protected onKeydown(id: ShortcutId, event: KeyboardEvent): void {
    const leaving = event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey;
    if (this.waiting() !== id || leaving) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) {
      return;
    }
    if (event.key === 'Escape') {
      this.cancel(id);
      return;
    }
    const keys = capturedKeys(id, event, this.system);
    if (keys && this.assign(id, keys, keys)) {
      this.stopWaiting();
    }
  }

  protected restore(id: ShortcutId, button: HTMLElement): void {
    this.stopWaiting();
    if (this.assign(id, factoryKeys(id, this.system), null)) {
      button.focus();
    }
  }

  protected restoreAll(): void {
    this.stopWaiting();
    this.problem.set(null);
    this.announcement.set('');
    this.stage(restoreShortcuts(this.settingsStore.customShortcuts()));
    this.firstKeys()?.nativeElement.focus();
  }

  private assign(id: ShortcutId, keys: readonly string[], change: readonly string[] | null): boolean {
    const problem = validateShortcutKeys(this.custom(), id, keys, this.system);
    if (problem) {
      this.problem.set({ id, problem });
      this.announce(id, this.reason(id, problem));
      return false;
    }
    this.problem.set(null);
    this.stage(changeShortcut(this.settingsStore.customShortcuts(), this.pending(), id, change, this.system));
    this.announce(id, this.rows().find((row) => row.id === id)!.keys);
    return true;
  }

  private stage(changes: ShortcutChanges): void {
    const staged = Object.keys(changes).length ? changes : NO_CHANGES;
    this.draft.stage(DRAFT_KEY, staged, NO_CHANGES, () => this.settingsStore.setShortcuts(changes));
  }

  private stopWaiting(): void {
    this.release?.();
    this.release = null;
    this.waiting.set(null);
  }

  private announce(id: ShortcutId, message: string): void {
    this.announcement.set(texts().settings.shortcuts.named(texts().shortcuts.labels[id], message));
  }

  private reason(id: ShortcutId, problem: ShortcutProblem): string {
    const reasons = texts().settings.shortcuts;
    if (problem.kind === 'taken') {
      return reasons.taken(texts().shortcuts.labels[problem.by]);
    }
    if (problem.kind === 'not-allowed') {
      return factoryKeys(id, this.system).includes(NUMBER_KEY) ? reasons.needsNumber : reasons.notAllowed;
    }
    if (problem.kind === 'reserved') {
      return reasons.reserved;
    }
    return this.system === 'macos' ? reasons.needsModifierMac : reasons.needsModifier;
  }
}
