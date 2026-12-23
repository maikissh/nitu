import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  viewChild,
} from '@angular/core';

import { ChatService } from '../chat';
import { ClaudeService } from '../claude';
import { PrototypeState } from '../state';

@Component({
  selector: 'app-chat-pane',
  templateUrl: './chat-pane.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatPane {
  protected readonly chat = inject(ChatService);
  protected readonly claude = inject(ClaudeService);
  protected readonly state = inject(PrototypeState);
  protected readonly authors = { user: 'Tú', assistant: 'Claude', aviso: 'Aviso' };

  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  constructor() {
    // Siempre a la vista lo último.
    afterRenderEffect(() => {
      this.chat.messages();
      const list = this.list().nativeElement;
      list.scrollTop = list.scrollHeight;
    });
    afterRenderEffect(() => {
      if (this.chat.open()) {
        this.field().nativeElement.focus();
      }
    });
  }

  protected send(event: Event, field: HTMLInputElement): void {
    event.preventDefault();
    const text = field.value.trim();
    // Uno cada vez: hasta que conteste no se envía otro, y lo escrito se queda.
    if (text && this.chat.open() && this.state.claudeStatus() !== 'Trabajando') {
      field.value = '';
      void this.chat.send(text);
    }
  }
}
