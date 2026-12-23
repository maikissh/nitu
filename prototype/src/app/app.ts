import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ChatPane } from './chat-pane/chat-pane';
import { EditorPane } from './editor-pane/editor-pane';
import { PrototypeState } from './state';
import { TerminalPane } from './terminal-pane/terminal-pane';
import { Toolbar } from './toolbar/toolbar';

@Component({
  selector: 'app-root',
  imports: [Toolbar, TerminalPane, ChatPane, EditorPane],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly state = inject(PrototypeState);
}
