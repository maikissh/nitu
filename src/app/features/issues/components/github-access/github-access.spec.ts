import { TestBed } from '@angular/core/testing';

import { GithubProblem } from '../../../../data/issues/github-issues';
import { GithubAccess } from './github-access';

describe('GithubAccess', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { userAgent: 'Linux', clipboard: { writeText } });
  });

  afterEach(() => vi.unstubAllGlobals());

  async function render(problem: GithubProblem, checking = false) {
    const fixture = TestBed.createComponent(GithubAccess);
    fixture.componentRef.setInput('problem', problem);
    fixture.componentRef.setInput('checking', checking);
    let rechecks = 0;
    fixture.componentInstance.rechecked.subscribe(() => rechecks++);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const copyButton = () => element.querySelector<HTMLButtonElement>('.c-empty__command button');
    const press = async (button: HTMLButtonElement) => {
      button.click();
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const recheck = () => element.querySelector<HTMLButtonElement>('.c-empty__actions button')!;
    return { copyButton, press, recheck, rechecks: () => rechecks };
  }

  it('copies the command and says so', async () => {
    const { copyButton, press } = await render('no-scope');
    await press(copyButton()!);

    expect(writeText).toHaveBeenCalledWith('gh auth refresh -s project');
    expect(copyButton()!.getAttribute('aria-label')).toBe('Copiada');
  });

  it('says when the command cannot be copied', async () => {
    writeText.mockRejectedValue(new Error());
    const { copyButton, press } = await render('no-session');
    await press(copyButton()!);

    expect(copyButton()!.getAttribute('aria-label')).toBe('No se ha podido copiar.');
  });

  it('offers nothing to copy without a command', async () => {
    const { copyButton } = await render('no-repository');

    expect(copyButton()).toBeNull();
  });

  it('shows the check in its own button and does not repeat it', async () => {
    const { press, recheck, rechecks } = await render('no-scope', true);
    await press(recheck());

    expect(recheck().textContent).toContain('Comprobando…');
    expect(rechecks()).toBe(0);
  });
});
