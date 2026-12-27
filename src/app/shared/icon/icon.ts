import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

export type IconName =
  | 'arrow-right'
  | 'bell'
  | 'info'
  | 'keyboard'
  | 'palette'
  | 'bot'
  | 'columns'
  | 'rows'
  | 'claude'
  | 'opencode'
  | 'check'
  | 'circle-alert'
  | 'circle-check'
  | 'circle-dot'
  | 'loader'
  | 'message-question'
  | 'chevron-down'
  | 'chevron-right'
  | 'code'
  | 'eye'
  | 'list'
  | 'list-checks'
  | 'list-ordered'
  | 'quote'
  | 'copy'
  | 'cut'
  | 'paste'
  | 'duplicate'
  | 'external-link'
  | 'pencil'
  | 'trash'
  | 'file'
  | 'file-plus'
  | 'file-diff'
  | 'file-code'
  | 'file-braces'
  | 'file-text'
  | 'folder'
  | 'folder-open'
  | 'folder-plus'
  | 'house'
  | 'panel-left'
  | 'panel-right'
  | 'plus'
  | 'play'
  | 'refresh'
  | 'search'
  | 'settings'
  | 'terminal'
  | 'markdown'
  | 'triangle-alert'
  | 'braces'
  | 'git-branch'
  | 'globe'
  | 'server'
  | 'database'
  | 'package'
  | 'book'
  | 'rocket'
  | 'star'
  | 'x';

@Component({
  selector: 'nt-icon',
  templateUrl: './icon.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'icon', '[class.icon--small]': 'small()', '[class.icon--claude]': "name() === 'claude'", 'aria-hidden': 'true' },
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly small = input(false, { transform: booleanAttribute });
}
