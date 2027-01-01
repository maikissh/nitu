import { signal } from '@angular/core';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { ILinkHandler } from '@xterm/xterm';

import { isWebLink, openWebLink } from '../../../../data/terminals/session/web-links';
import { isCommandKeyHeld } from '../../../../data/values/shortcuts/command-key';
import { systemFor } from '../../../../data/values/system/system';

export class TerminalLinks {
  readonly link = signal<string | null>(null);
  readonly handler: ILinkHandler = {
    activate: (event, url) => this.follow(event, url),
    hover: (_event, url) => this.show(url),
    leave: () => this.link.set(null),
  };

  constructor(private readonly failed: (error: unknown) => void) {}

  addon(): WebLinksAddon {
    return new WebLinksAddon((event, url) => this.follow(event, url), {
      hover: (_event, url) => this.show(url),
      leave: () => this.link.set(null),
    });
  }

  private show(url: string): void {
    this.link.set(isWebLink(url) ? url : null);
  }

  private follow(event: MouseEvent, url: string): void {
    if (isCommandKeyHeld(event, systemFor(navigator.userAgent))) {
      void openWebLink(url).catch(this.failed);
    }
  }
}
