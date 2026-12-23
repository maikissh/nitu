import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';

import { EditorService } from '../editor';

@Component({
  selector: 'app-editor-pane',
  templateUrl: './editor-pane.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditorPane {
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');

  constructor() {
    const editor = inject(EditorService);

    afterNextRender(() => editor.attach(this.host().nativeElement));
    inject(DestroyRef).onDestroy(() => editor.destroy());
  }
}
