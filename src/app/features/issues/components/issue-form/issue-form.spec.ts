import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { Issue } from '../../../../data/issues/github-issues';
import { IssueForm } from './issue-form';

const target = {
  project: '/code',
  repository: { owner: 'me', name: 'app' },
  destination: { board: 'B', field: 'F', column: '1' },
};
const issue: Issue = {
  number: 7,
  title: 'One',
  body: '',
  url: 'https://github.com/me/app/issues/7',
  closed: false,
  closedAt: null,
  labels: ['enhancement'],
  assignees: ['me'],
  status: '1',
};
const ready = (value: unknown) => ({ status: 'ready', repository: target.repository, value });
const created = (item: string | null, failure: string | null) =>
  ready({ result: 'created', id: 'I', issue, placement: { item, failure } });

describe('IssueForm', () => {
  let calls: { command: string; args: Record<string, unknown> }[];
  let answers: unknown[];

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  beforeEach(() => {
    calls = [];
    answers = [];
    mockIPC((command, args) => {
      calls.push({ command, args: args as Record<string, unknown> });
      const answer = answers.shift();
      return typeof answer === 'string' ? Promise.reject(answer) : answer;
    });
  });

  afterEach(() => clearMocks());

  async function render() {
    const fixture = TestBed.createComponent(IssueForm);
    fixture.componentRef.setInput('target', target);
    const done: unknown[] = [];
    let closed = 0;
    fixture.componentInstance.created.subscribe((value) => done.push(value));
    fixture.componentInstance.closed.subscribe(() => closed++);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const write = async (selector: string, value: string) => {
      const field = element.querySelector<HTMLInputElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await settle();
    };
    const button = (text: string) =>
      [...element.querySelectorAll('button')].find((each) => each.textContent!.trim() === text);
    const press = async (text: string) => {
      button(text)!.click();
      await settle();
    };
    return { element, write, button, press, settle, done, closed: () => closed };
  }

  it('creates with Ctrl + Enter only once while it works', async () => {
    answers.push(created('IT', null));
    const { element, write, done, settle } = await render();
    await write('input[type="text"]', '  One  ');
    const enter = () =>
      element.querySelector('dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));

    enter();
    enter();
    await settle();

    expect(calls.map(({ args }) => [args['draft'], args['check']])).toEqual([
      [{ title: 'One', body: '', kind: 'feature' }, false],
    ]);
    expect(done).toEqual([issue]);
  });

  it('asks for a title before creating', async () => {
    const { element, press } = await render();

    await press('Crear');

    expect(element.textContent).toContain('Escribe un título.');
    expect(calls).toEqual([]);
  });

  it('keeps what is written when it fails and checks first after a doubt', async () => {
    answers.push('Sin red', ready({ result: 'unknown', message: 'Tarde.' }), created('IT', null));
    const { element, write, press, done } = await render();
    await write('input[type="text"]', 'One');
    await write('textarea', 'text');

    await press('Crear');
    expect(element.textContent).toContain('Sin red');
    await press('Crear');
    expect(element.textContent).toContain('No se sabe si la issue se ha creado');
    expect(element.querySelector('textarea')!.value).toBe('text');
    await press('Crear');

    expect(calls.map(({ args }) => args['check'])).toEqual([false, false, true]);
    expect(done).toEqual([issue]);
  });

  it('retries only what is left and does not create another one', async () => {
    answers.push(created('IT', 'Sin red.'), ready({ item: 'IT', failure: null }));
    const { element, write, press, button, done } = await render();
    await write('input[type="text"]', 'One');

    await press('Crear');
    expect(element.textContent).toContain('#7 se ha creado');
    expect(button('Crear')).toBeUndefined();
    expect(button('Ver en GitHub')).toBeDefined();
    await press('Reintentar');

    expect(calls[1]).toEqual({
      command: 'place_github_issue',
      args: { project: '/code', destination: target.destination, issue: 'I', item: 'IT' },
    });
    expect(done).toEqual([issue]);
  });

  it('only checks the access when asked to check again', async () => {
    answers.push({ status: 'no-gh' }, ready(null));
    const { element, write, press, settle } = await render();
    await write('input[type="text"]', 'One');
    await press('Crear');

    element.querySelector<HTMLButtonElement>('[aria-label="Volver a comprobar"]')!.click();
    await settle();

    expect(calls[1]).toEqual({ command: 'github_access', args: { project: '/code', searchAgain: true } });
    expect(calls).toHaveLength(2);
    expect(element.querySelector('nt-github-access')).toBeNull();
  });

  it('warns before losing what is written', async () => {
    const { element, write, press, closed } = await render();
    await press('Cancelar');
    expect(closed()).toBe(1);

    await write('textarea', 'text');
    await press('Cancelar');
    expect(element.textContent).toContain('se pierde lo que has escrito');
    expect(closed()).toBe(1);
    await press('Seguir escribiendo');
    await press('Cancelar');
    await press('Descartar');

    expect(closed()).toBe(2);

    for (let times = 0; times < 2; times++) {
      const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
      element.querySelector('dialog')!.dispatchEvent(escape);
      expect(escape.defaultPrevented).toBe(true);
    }
    expect(closed()).toBe(2);
  });
});
