import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { ChatService } from '../chat';
import { ClaudeService } from '../claude';
import { EditorService } from '../editor';
import { MeasureService } from '../measure';
import { PrototypeState } from '../state';
import { TerminalService } from '../terminal';

@Component({
  selector: 'app-toolbar',
  templateUrl: './toolbar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Toolbar {
  protected readonly state = inject(PrototypeState);
  protected readonly switchLabel = computed(() =>
    this.state.leftView() === 'chat' ? 'Volver a la CLI' : 'Pasar a chat',
  );
  protected readonly chat = inject(ChatService);
  /** No se cambia mientras Claude trabaja o espera, ni sin un primer mensaje. */
  protected readonly switchDisabled = computed(
    () =>
      this.chat.switching() ||
      this.state.measuring() ||
      ['Trabajando', 'Esperando'].includes(this.state.claudeStatus()) ||
      (this.state.leftView() === 'terminal' && !this.claude.hasMessage()),
  );
  protected readonly editor = inject(EditorService);
  protected readonly measures = inject(MeasureService);
  protected readonly claude = inject(ClaudeService);
  private readonly terminal = inject(TerminalService);

  protected async switchMode(): Promise<void> {
    if (this.state.leftView() === 'chat') {
      await this.chat.toCli();
      this.terminal.xterm.focus();
    } else {
      await this.chat.toChat();
    }
  }

  protected async openClaude(): Promise<void> {
    await this.chat.leave();
    await this.claude.start();
    this.terminal.xterm.focus();
  }

  protected async openShell(): Promise<void> {
    await this.chat.leave();
    // Si falla, la terminal ya muestra por qué.
    await this.terminal.start({ cwd: this.state.workdir() }).catch(() => undefined);
    this.terminal.xterm.focus();
  }
}
