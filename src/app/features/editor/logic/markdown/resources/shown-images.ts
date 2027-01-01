import { DOMSerializer, Node } from '@milkdown/kit/prose/model';
import { Plugin } from '@milkdown/kit/prose/state';

export type ImageAddress = (source: string) => Promise<string | null>;

interface WrittenImage {
  source: string;
  text: string;
  width?: number;
}

export interface ShownImages {
  plugin: Plugin;
  settled(): Promise<unknown>;
}

const IMAGE_TAG = /^<img\s[^<>]*>$/i;

export function readImageTag(html: string): WrittenImage | null {
  if (!IMAGE_TAG.test(html.trim())) {
    return null;
  }
  const image = new DOMParser().parseFromString(html, 'text/html').querySelector('img');
  const source = image?.getAttribute('src');
  if (!image || !source) {
    return null;
  }
  const width = /^\d+$/.exec(image.getAttribute('width') ?? '');
  return {
    source,
    text: image.getAttribute('alt') ?? '',
    ...(width ? { width: Number(width[0]) } : {}),
  };
}

export function shownImages(addressOf: ImageAddress): ShownImages {
  const loads: Promise<void>[] = [];

  const show = (written: WrittenImage) => {
    const dom = document.createElement('span');
    dom.className = 'markdown-image';
    loads.push(load(dom, written, addressOf));
    return { dom };
  };

  return {
    plugin: new Plugin({
      props: {
        nodeViews: {
          image: ({ attrs }) => show({ source: attrs['src'], text: attrs['alt'] }),
          html: (node) => {
            const written = readImageTag(node.attrs['value']);
            return written ? show(written) : asWritten(node);
          },
        },
      },
    }),
    settled: () => Promise.all(loads),
  };
}

async function load(dom: HTMLElement, written: WrittenImage, addressOf: ImageAddress): Promise<void> {
  const address = await addressOf(written.source).catch(() => null);
  const image = address === null ? null : await loaded(dom, address, written);
  if (!image) {
    dom.classList.add('markdown-image--missing');
    dom.title = written.source;
    dom.textContent = written.text || written.source;
  }
}

function loaded(dom: HTMLElement, address: string, { text, width }: WrittenImage): Promise<boolean> {
  return new Promise((resolve) => {
    const image = document.createElement('img');
    image.alt = text;
    if (width) {
      image.width = width;
    }
    image.addEventListener('load', () => resolve(true));
    image.addEventListener('error', () => resolve(false));
    image.src = address;
    dom.replaceChildren(image);
  });
}

function asWritten(node: Node): { dom: HTMLElement } {
  const { dom } = DOMSerializer.renderSpec(document, node.type.spec.toDOM!(node));
  return { dom: dom as HTMLElement };
}
