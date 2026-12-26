import { TestBed } from '@angular/core/testing';

import { CommandBlock } from './command-block';

describe('CommandBlock', () => {
  async function render(command: string) {
    const fixture = TestBed.createComponent(CommandBlock);
    fixture.componentRef.setInput('command', command);
    await fixture.whenStable();
    return fixture;
  }

  it('copies the whole command', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const fixture = await render('cd nitu &&\n  npm ci');
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;

    button.click();
    await fixture.whenStable();

    expect(writeText).toHaveBeenCalledWith('cd nitu &&\n  npm ci');
    expect(button.getAttribute('aria-label')).toBe('Copiado');
  });
});
