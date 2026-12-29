import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

import { AgentId } from '../../data/models';

export type IconName =
  | 'arrow-right'
  | 'tauri'
  | 'angular'
  | 'rust'
  | 'bell'
  | 'info'
  | 'keyboard'
  | 'palette'
  | 'bot'
  | 'columns'
  | 'rows'
  | Exclude<AgentId, 'opencode2'>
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
  | 'pin'
  | 'pin-off'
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
  | 'x'
  | 'lang-typescript'
  | 'lang-javascript'
  | 'lang-html'
  | 'lang-css'
  | 'lang-scss'
  | 'lang-java'
  | 'lang-angular'
  | 'lang-spring-boot';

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
