import { TestBed } from '@angular/core/testing';

import { EditorViews } from './editor-views';

describe('EditorViews', () => {
  it('shows an svg as an image until its code is asked for', () => {
    const views = TestBed.inject(EditorViews);

    expect(views.isRendered('/p', '/p/logo.svg')).toBe(true);

    views.show('/p', '/p/logo.svg', false);

    expect(views.isRendered('/p', '/p/logo.svg')).toBe(false);
  });
});
