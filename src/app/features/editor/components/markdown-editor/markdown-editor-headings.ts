import { headingAt } from '../../logic/markdown/blocks/heading-anchor';

export function scrollToHeading(page: HTMLElement, anchor: string): void {
  const headings = [...page.querySelectorAll('h1, h2, h3, h4, h5, h6')];
  const heading = headings[headingAt(headings.map(({ textContent }) => textContent ?? ''), anchor)];
  if (heading) {
    page.scrollTop += heading.getBoundingClientRect().top - page.getBoundingClientRect().top;
  }
}
