import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { FolderEntry } from '../../../../data/models';
import { FileTree } from './file-tree';

describe('FileTree', () => {
  let created: unknown[];
  let entries: FolderEntry[];

  beforeEach(() => {
    created = [];
    entries = [{ name: 'vacia', path: '/p/vacia', isFolder: true, ignored: false, empty: true }];
    HTMLElement.prototype.showPopover = () => undefined;
    mockIPC((command, args) => {
      if (command === 'read_data_file') {
        return { kind: 'found', data: { version: 1, projects: [{ path: '/p', tabs: [] }], activeProject: '/p' } };
      }
      if (command === 'read_drafts') {
        return { drafts: [], damaged: [] };
      }
      if (command === 'list_folder') {
        return (args as { path: string }).path === '/p' ? entries : [];
      }
      if (command === 'create_entry') {
        created.push(args);
        return '/p/nueva';
      }
      return [];
    });
  });

  afterEach(() => {
    clearMocks();
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  });

  async function render() {
    await TestBed.inject(DataStore).load();
    const fixture = TestBed.createComponent(FileTree);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const rows = () => [...element.querySelectorAll<HTMLElement>('[role="treeitem"]')];
    await vi.waitFor(() => expect(rows().map((row) => row.title)).toEqual(['vacia']));
    const startFile = async () => {
      element.querySelector('.file-tree')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
      await fixture.whenStable();
      [...element.querySelectorAll('button')].find((item) => item.textContent!.includes('Nuevo archivo'))!.click();
      await fixture.whenStable();
      return element.querySelector<HTMLInputElement>('.file-tree__field')!;
    };
    return { element, fixture, rows, startFile };
  }

  it('marks what git ignores with an I', async () => {
    entries = [{ name: 'vacia', path: '/p/vacia', isFolder: true, ignored: true, empty: true }];
    const { rows } = await render();

    expect(rows()[0].querySelector('.file-tree__change')!.textContent).toBe('I');
  });

  it('creates the new file when the person clicks somewhere else', async () => {
    const { element, fixture, startFile } = await render();
    const field = await startFile();
    field.value = 'nueva';

    field.blur();
    await fixture.whenStable();

    await vi.waitFor(() => expect(created).toHaveLength(1));
    await vi.waitFor(() => expect(element.querySelector('.file-tree__field')).toBeNull());
  });

  it('forgets a name left empty', async () => {
    const { element, fixture, startFile } = await render();
    const field = await startFile();

    field.blur();
    await fixture.whenStable();

    expect(created).toEqual([]);
    expect(element.querySelector('.file-tree__field')).toBeNull();
  });

  it('opens an empty folder without saying anything inside', async () => {
    const { element, fixture, rows } = await render();

    rows()[0].click();

    await vi.waitFor(() => expect(rows()[0].getAttribute('aria-expanded')).toBe('true'));
    await fixture.whenStable();
    expect(rows()).toHaveLength(1);
    expect(element.querySelector('.file-tree__marker nt-icon')).not.toBeNull();
  });
});
