import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';

import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { nextImageZoom } from '../../logic/view/setup/image-zoom';

@Component({
  selector: 'nt-image-view',
  imports: [Icon],
  templateUrl: './image-view.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'image-view' },
})
export class ImageView {
  protected readonly texts = texts;
  private readonly injector = inject(Injector);
  private readonly picture = viewChild<ElementRef<HTMLImageElement>>('picture');

  readonly url = input.required<string>();
  readonly file = input.required<string>();
  readonly name = input.required<string>();

  protected readonly broken = linkedSignal({ source: this.url, computation: () => false });
  protected readonly view = linkedSignal({ source: this.file, computation: () => ({ zoom: 1, fitted: 0 }) });

  protected readonly isLastZoom = computed(() => nextImageZoom(this.view().zoom) < this.view().zoom);

  protected zoomAt(event: MouseEvent): void {
    const picture = this.picture()?.nativeElement;
    const canvas = event.currentTarget as HTMLElement;
    if (!picture) {
      return;
    }
    const before = picture.getBoundingClientRect();
    const fromKeyboard = event.detail === 0;
    const x = fromKeyboard ? before.left + before.width / 2 : event.clientX;
    const y = fromKeyboard ? before.top + before.height / 2 : event.clientY;
    const across = fraction(x - before.left, before.width);
    const down = fraction(y - before.top, before.height);
    const { zoom, fitted } = this.view();
    this.view.set({ zoom: nextImageZoom(zoom), fitted: zoom === 1 ? before.width : fitted });
    afterNextRender(
      () => {
        const after = picture.getBoundingClientRect();
        canvas.scrollBy(after.left + across * after.width - x, after.top + down * after.height - y);
      },
      { injector: this.injector },
    );
  }
}

function fraction(distance: number, size: number): number {
  return size > 0 ? Math.min(1, Math.max(0, distance / size)) : 0.5;
}
