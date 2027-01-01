import { FolderEntry } from '../../../../../data/models';
import { useLocale } from '../../../../../texts/texts';
import { FileTreeListings } from './file-tree-listings';

const entry = (name: string): FolderEntry => ({
  name,
  path: `/a/${name}`,
  isFolder: false,
  ignored: false,
});

describe('FileTreeListings', () => {
  function setup(viewed = () => true) {
    const answers: { resolve: (entries: FolderEntry[]) => void; reject: (e: string) => void }[] =
      [];
    const listings = new FileTreeListings(
      () => new Promise((resolve, reject) => answers.push({ resolve, reject })),
      viewed,
    );
    return { listings, answers };
  }

  it('keeps what a folder holds, sorted', async () => {
    const { listings, answers } = setup();
    const load = listings.load('/a');
    expect(listings.isLoading('/a')).toBe(true);
    answers[0].resolve([entry('b'), entry('a')]);
    await load;

    expect(listings.isLoading('/a')).toBe(false);
    expect(listings.byPath().get('/a')).toEqual({
      kind: 'loaded',
      entries: [entry('a'), entry('b')],
    });
  });

  it('reorders what is already loaded when the language changes', async () => {
    const { listings, answers } = setup();
    const load = listings.load('/a');
    answers[0].resolve([entry('ña'), entry('nz')]);
    await load;
    expect(listings.byPath().get('/a')).toEqual({
      kind: 'loaded',
      entries: [entry('nz'), entry('ña')],
    });

    useLocale('en');
    expect(listings.byPath().get('/a')).toEqual({
      kind: 'loaded',
      entries: [entry('ña'), entry('nz')],
    });
    useLocale('es');
  });

  it('keeps the reason when a folder cannot be read', async () => {
    const { listings, answers } = setup();
    const load = listings.load('/a');
    answers[0].reject('Sin permiso');
    await load;

    expect(listings.byPath().get('/a')).toEqual({ kind: 'failed', reason: 'Sin permiso' });
  });

  it('drops the answer of a folder that is no longer viewed', async () => {
    let viewed = true;
    const { listings, answers } = setup(() => viewed);
    const load = listings.load('/a');
    viewed = false;
    answers[0].resolve([entry('a')]);
    await load;

    expect(listings.byPath().has('/a')).toBe(false);
  });

  it('drops an older answer that arrives after a newer one', async () => {
    const { listings, answers } = setup();
    const first = listings.load('/a');
    const second = listings.load('/a');
    answers[1].resolve([entry('new')]);
    answers[0].resolve([entry('old')]);
    await Promise.all([first, second]);

    expect(listings.byPath().get('/a')).toEqual({ kind: 'loaded', entries: [entry('new')] });
  });

  it('forgets the folders that are not kept', async () => {
    const { listings, answers } = setup();
    const load = listings.load('/a');
    answers[0].resolve([]);
    await load;
    listings.keep(() => false);

    expect(listings.byPath().size).toBe(0);
  });
});
