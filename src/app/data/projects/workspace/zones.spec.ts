import { Project, ZoneSplit } from '../../models';
import {
  MAIN_ZONE,
  activeZone,
  dropTab,
  moveTab,
  parseZones,
  placeTab,
  resizeZones,
  showTab,
  splitZone,
  visibleTabs,
  zoneLayout,
  zonesOf,
} from './zones';

const project = (keys: string[], activeTab: string | null = keys[0] ?? null): Project => ({
  path: '/p',
  tabs: keys.map((key) => `/p/${key}`),
  activeTab: activeTab && `/p/${activeTab}`,
});

const tabs = (...keys: string[]) => keys.map((key) => `/p/${key}`);

function split(): Project {
  return splitZone(project(['a', 'b', 'c']), MAIN_ZONE, 'right', 'side', '/p/c')!;
}

describe('zonesOf', () => {
  it('has a single zone with every tab while nothing is split', () => {
    const single = project(['a', 'b'], 'b');

    expect(zonesOf(single)).toEqual([{ id: MAIN_ZONE, tabs: tabs('a', 'b'), active: '/p/b' }]);
    expect(visibleTabs(single)).toEqual(tabs('b'));
    expect(visibleTabs(project([]))).toEqual([]);
  });
});

describe('splitZone', () => {
  it('moves the tab to a new zone and shows both', () => {
    const result = split();

    expect(zonesOf(result)).toEqual([
      { id: MAIN_ZONE, tabs: tabs('a', 'b'), active: '/p/a' },
      { id: 'side', tabs: tabs('c'), active: '/p/c' },
    ]);
    expect(result.activeTab).toBe('/p/c');
    expect(visibleTabs(result)).toEqual(tabs('a', 'c'));
    expect(activeZone(result).id).toBe('side');
  });

  it('rejects what would leave an empty, repeated or unknown zone', () => {
    expect(splitZone(project(['a']), MAIN_ZONE, 'right', 'side', '/p/a')).toBeNull();
    expect(splitZone(split(), 'gone', 'right', 'other', '/p/a')).toBeNull();
    expect(splitZone(split(), MAIN_ZONE, 'right', 'side', '/p/a')).toBeNull();
    expect(splitZone(split(), MAIN_ZONE, 'right', '', '/p/a')).toBeNull();
  });

  it('stops at four zones but lets a lonely tab move', () => {
    let result = splitZone(project(['a', 'b', 'c', 'd', 'e']), MAIN_ZONE, 'right', 'z2', '/p/b')!;
    result = splitZone(result, MAIN_ZONE, 'down', 'z3', '/p/c')!;
    result = splitZone(result, MAIN_ZONE, 'down', 'z4', '/p/d')!;

    expect(splitZone(result, MAIN_ZONE, 'down', 'z5', '/p/e')).toBeNull();
    expect(splitZone(result, MAIN_ZONE, 'down', 'z5', '/p/b')).not.toBeNull();
  });
});

describe('placeTab and showTab', () => {
  it('shows the tab in its zone without changing what the others show', () => {
    const placed = placeTab({ ...split(), tabs: tabs('a', 'b', 'c', 'd') }, '/p/d', 'side');

    expect(zonesOf(placed)[1]).toEqual({ id: 'side', tabs: tabs('c', 'd'), active: '/p/d' });
    expect(visibleTabs(showTab(placed, '/p/b'))).toEqual(tabs('b', 'd'));
  });
});

describe('dropTab', () => {
  it('joins the zones again when one is emptied, keeping every other tab', () => {
    const result = dropTab(split(), '/p/c');

    expect(result).toEqual(project(['a', 'b']));
    expect(result).not.toHaveProperty('zones');
  });

  it('keeps the zones while they have tabs', () => {
    const result = dropTab(split(), '/p/a');

    expect(zonesOf(result)[0]).toEqual({ id: MAIN_ZONE, tabs: tabs('b'), active: '/p/b' });
    expect(result.activeTab).toBe('/p/c');
    expect(result.tabs).toEqual(tabs('b', 'c'));
  });
});

describe('moveTab', () => {
  it('reorders a single zone, also with a position out of range', () => {
    expect(moveTab(project(['a', 'b', 'c']), '/p/a', MAIN_ZONE, 99)?.tabs).toEqual(
      tabs('b', 'c', 'a'),
    );
    expect(moveTab(project(['a', 'b', 'c']), '/p/c', MAIN_ZONE, -4)?.tabs).toEqual(
      tabs('c', 'a', 'b'),
    );
  });

  it('takes a tab to another zone', () => {
    const result = moveTab(split(), '/p/a', 'side', 0)!;

    expect(zonesOf(result).map((zone) => zone.tabs)).toEqual([tabs('b'), tabs('a', 'c')]);
    expect(result.activeTab).toBe('/p/a');
  });

  it('rejects an unknown tab or zone', () => {
    expect(moveTab(split(), '/p/x', 'side', 0)).toBeNull();
    expect(moveTab(split(), '/p/a', 'gone', 0)).toBeNull();
  });
});

describe('resizeZones and zoneLayout', () => {
  it('changes one border, within its limits, and places the zones', () => {
    const nested = splitZone(split(), 'side', 'down', 'low', '/p/b')!.zones!;
    const resized = resizeZones(resizeZones(nested, '', 25), '1', 95) as ZoneSplit;

    expect(zoneLayout(resized).zones.map(({ zone, x, y, width, height }) => [zone.id, x, y, width, height])).toEqual([
      [MAIN_ZONE, 0, 0, 25, 100],
      ['side', 25, 0, 75, 80],
      ['low', 25, 80, 75, 20],
    ]);
    expect(zoneLayout(resized).borders.map((border) => border.path)).toEqual(['', '1']);
    expect((resizeZones(nested, '', 1) as ZoneSplit).size).toBe(20);
  });
});

describe('parseZones', () => {
  const base = project(['a', 'b', 'c']);
  const zone = (id: unknown, ...keys: unknown[]) => ({ id, tabs: keys, active: keys[0] });
  const node = (first: unknown, second: unknown, size: unknown = 30) => ({
    direction: 'right',
    size,
    first,
    second,
  });

  it('keeps the stored zones', () => {
    const stored = split();

    expect(parseZones(stored.zones, { ...base, activeTab: '/p/c' })).toEqual({
      ...base,
      activeTab: '/p/c',
      zones: stored.zones,
    });
  });

  it('ignores garbage', () => {
    for (const stored of [
      undefined,
      null,
      'zones',
      3,
      [],
      {},
      node(null, 'x'),
      node(zone('a', '/p/gone'), zone('b', 7)),
      zone('only', '/p/a'),
      node(zone('a', '/p/a'), { direction: 'up' }),
    ]) {
      expect(parseZones(stored, base)).toBe(base);
    }
    let deep: unknown = zone('z', '/p/a');
    for (let level = 0; level < 10_000; level++) {
      deep = node(deep, zone('y', '/p/b'));
    }
    expect(parseZones(deep, base)).toBe(base);
  });

  it('repairs sizes, ids, repeated tabs and tabs left out', () => {
    const result = parseZones(node(zone('bad id!', '/p/a', '/p/a'), zone('zone-1', '/p/a', '/p/b'), 99), base);

    expect(result.zones?.size).toBe(50);
    expect(zonesOf(result)).toEqual([
      { id: 'zone-1', tabs: tabs('a', 'c'), active: '/p/a' },
      { id: 'zone-2', tabs: tabs('b'), active: '/p/b' },
    ]);
  });

  it('puts the tabs of a fifth zone in the fourth', () => {
    const many = project(['a', 'b', 'c', 'd', 'e']);
    const [a, b, c, d, e] = many.tabs.map((tab, index) => zone(`z${index}`, tab));
    const result = parseZones(node(node(a, b), node(c, node(d, e))), many);

    expect(zonesOf(result).map((found) => found.tabs)).toEqual([
      tabs('a'),
      tabs('b'),
      tabs('c'),
      tabs('d', 'e'),
    ]);
  });
});
