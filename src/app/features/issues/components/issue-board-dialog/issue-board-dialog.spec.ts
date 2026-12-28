import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { Board } from '../../../../data/issues/github-issues';
import { IssueBoard } from '../../../../data/models';
import { IssueBoardDialog } from './issue-board-dialog';

const repository = { owner: 'me', name: 'app' };
const options = (...names: string[]) => names.map((name, index) => ({ id: `${index + 1}`, name }));
const board = (id: string, changes: Partial<Board> = {}): Board => ({
  id,
  number: 1,
  title: id,
  url: 'u',
  linked: true,
  canEdit: true,
  field: { id: 'F', options: options('Todo', 'In Progress', 'Done') },
  ...changes,
});

describe('IssueBoardDialog', () => {
  const { showModal, close } = HTMLDialogElement.prototype;
  let calls: string[];
  let linkFails: boolean;

  beforeEach(() => {
    calls = [];
    linkFails = false;
    HTMLElement.prototype.showPopover ??= () => undefined;
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
    clearMocks();
  });

  async function render(boards: Board[]) {
    mockIPC((command) => {
      calls.push(command);
      if (command === 'github_boards') {
        return { status: 'ready', repository, value: boards };
      }
      if (command === 'link_github_board') {
        if (linkFails) {
          throw 'Sin red';
        }
        return { status: 'ready', repository, value: null };
      }
      return {
        status: 'ready',
        repository,
        value: { board: board('New', { linked: false }), linkFailure: 'Sin red', public: false },
      };
    });
    const fixture = TestBed.createComponent(IssueBoardDialog);
    fixture.componentRef.setInput('project', '/code');
    const chosen: IssueBoard[] = [];
    fixture.componentInstance.chosen.subscribe((value) => chosen.push(value));
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      await fixture.whenStable();
    };
    await settle();
    const radio = (name: string) =>
      [...element.querySelectorAll('label.c-choice')]
        .find((label) => label.textContent!.includes(name))!
        .querySelector('input')!;
    const primary = () => element.querySelector<HTMLButtonElement>('button.button--primary')!;
    const click = async (control: HTMLElement) => {
      control.click();
      await settle();
    };
    return { element, radio, primary, click, settle, chosen };
  }

  it('asks nothing about the columns of GitHub and links an unlinked board', async () => {
    const { element, radio, primary, click, chosen } = await render([board('One', { linked: false })]);
    expect(primary().getAttribute('aria-disabled')).toBe('true');

    await click(radio('One'));
    expect(element.querySelector('nt-select')).toBeNull();
    expect(element.textContent).toContain('Al confirmar se enlaza en GitHub con me/app');
    expect(primary().textContent!.trim()).toBe('Enlazar y elegir');
    await click(primary());

    expect(calls).toEqual(['github_boards', 'link_github_board']);
    expect(chosen).toEqual([{ id: 'One', title: 'One', todo: '1', doing: '2', done: '3' }]);
  });

  it('asks which column is each one, without repeating', async () => {
    const custom = board('Team', { field: { id: 'F', options: options('Backlog', 'Doing', 'Shipped') } });
    const { element, radio, primary, click, chosen } = await render([custom]);

    await click(radio('Team'));
    const selects = () => [...element.querySelectorAll<HTMLButtonElement>('nt-select button')];
    const listed = () => [...element.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(selects()).toHaveLength(3);
    for (const [index, label] of ['Backlog', 'Doing', 'Shipped'].entries()) {
      await click(selects()[index]);
      await click(listed().find((option) => option.textContent!.trim() === label)!);
    }
    await click(selects()[1]);
    expect(
      listed()
        .filter((option) => option.getAttribute('aria-disabled') === 'true')
        .map((option) => option.textContent!.trim()),
    ).toEqual(['Backlog', 'Shipped']);
    await click(selects()[1]);
    await click(primary());

    expect(calls).toEqual(['github_boards']);
    expect(chosen).toEqual([{ id: 'Team', title: 'Team', todo: '1', doing: '2', done: '3' }]);
  });

  it('disables the boards that cannot be used, with the reason', async () => {
    const { element, radio } = await render([
      board('Locked', { canEdit: false }),
      board('Plain', { field: null }),
      board('Short', { field: { id: 'F', options: options('A', 'B') } }),
    ]);

    expect([radio('Locked'), radio('Plain'), radio('Short')].map((input) => input.disabled)).toEqual([true, true, true]);
    expect(element.textContent).toContain('No tienes permiso para editarlo');
    expect(element.textContent).toContain('No tiene el campo «Status»');
    expect(element.textContent).toContain('menos de tres columnas');
  });

  it('says when a new board is not linked and retries only the link', async () => {
    const { element, primary, click, chosen } = await render([]);
    expect(element.querySelector<HTMLInputElement>('input[type="text"]')!.value).toBe('app');

    linkFails = true;
    await click(primary());
    expect(element.textContent).toContain('se ha creado, pero no se ha podido enlazar. Sin red');
    expect(primary().textContent!.trim()).toBe('Reintentar el enlace');
    linkFails = false;
    await click(primary());

    expect(calls).toEqual(['github_boards', 'create_github_board', 'link_github_board']);
    expect(chosen.map(({ id }) => id)).toEqual(['New']);
  });
});
