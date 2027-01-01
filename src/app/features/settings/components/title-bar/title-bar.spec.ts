import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { TitleBar } from './title-bar';

describe('TitleBar', () => {
  afterEach(() => clearMocks());

  it('minimizes, maximizes and closes the window', async () => {
    const commands: string[] = [];
    mockWindows('main');
    mockIPC((command) => {
      commands.push(command);
      return command === 'plugin:window|is_maximized' ? false : 1;
    }, { shouldMockEvents: true });
    const fixture = TestBed.createComponent(TitleBar);
    await fixture.whenStable();
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];

    buttons.forEach((button) => button.click());
    await fixture.whenStable();

    expect(commands).toContain('plugin:window|minimize');
    expect(commands).toContain('plugin:window|toggle_maximize');
    expect(commands).toContain('plugin:window|close');

    // Deja de escuchar mientras la ventana simulada sigue ahí.
    fixture.destroy();
    await new Promise((resolve) => setTimeout(resolve));
  });
});
