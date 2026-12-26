import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { CommandBlock } from '../../components/command-block/command-block';
import { CommandSwap } from '../../components/command-swap/command-swap';

const DISTROS = [
  {
    id: 'arch',
    name: 'Arch',
    command:
      'sudo pacman -Syu --needed \\\n    webkit2gtk-4.1 libayatana-appindicator base-devel curl \\\n    wget file openssl librsvg \\\n    git rustup nodejs-lts-krypton npm &&\nrustup default stable &&\ngit clone -b develop https://github.com/ilymaiki/nitu.git &&\ncd nitu &&\nnpm ci &&\nnpm run install:local',
  },
  {
    id: 'debian',
    name: 'Debian y Ubuntu',
    command:
      'sudo apt update &&\nsudo apt install \\\n    libwebkit2gtk-4.1-dev build-essential curl wget \\\n    file libxdo-dev libssl-dev libayatana-appindicator3-dev \\\n    librsvg2-dev git &&\ncurl --proto \'=https\' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y &&\n. "$HOME/.cargo/env" &&\ncurl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash &&\n. "$HOME/.nvm/nvm.sh" &&\nnvm install 24 &&\ngit clone -b develop https://github.com/ilymaiki/nitu.git &&\ncd nitu &&\nnpm ci &&\nnpm run install:local',
  },
  {
    id: 'fedora',
    name: 'Fedora',
    command:
      'sudo dnf install \\\n    webkit2gtk4.1-devel openssl-devel curl wget \\\n    file libappindicator-gtk3-devel librsvg2-devel libxdo-devel \\\n    git &&\nsudo dnf group install "c-development" &&\ncurl --proto \'=https\' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y &&\n. "$HOME/.cargo/env" &&\ncurl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash &&\n. "$HOME/.nvm/nvm.sh" &&\nnvm install 24 &&\ngit clone -b develop https://github.com/ilymaiki/nitu.git &&\ncd nitu &&\nnpm ci &&\nnpm run install:local',
  },
];

@Component({
  imports: [CommandBlock, CommandSwap],
  templateUrl: './linux.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--narrow' },
})
export class Linux {
  protected readonly distros = DISTROS;
  protected readonly selected = signal(DISTROS[0].id);
  protected readonly graphicsFixes = [
    'env __NV_DISABLE_EXPLICIT_SYNC=1 ~/.local/share/nitu-app/nitu',
    'env WEBKIT_DISABLE_DMABUF_RENDERER=1 ~/.local/share/nitu-app/nitu',
    'env WEBKIT_DISABLE_COMPOSITING_MODE=1 ~/.local/share/nitu-app/nitu',
  ];
}
