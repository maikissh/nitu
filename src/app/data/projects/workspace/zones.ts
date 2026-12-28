import { Project, SplitDirection, Tab, TerminalTab, Zone, ZoneNode, ZoneSplit } from '../../models';
import { isTerminalTab, tabKey } from './tab-kinds';

export const MAIN_ZONE = 'main';
export const MAX_ZONES = 4;
export const MIN_ZONE_SIZE = 20;
export const MAX_ZONE_SIZE = 80;
export const DEFAULT_ZONE_SIZE = 50;

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ZoneArea extends Area {
  zone: Zone;
}

export interface ZoneBorder extends Area {
  path: string;
  direction: SplitDirection;
  size: number;
}

export function isZoneSplit(node: ZoneNode): node is ZoneSplit {
  return 'direction' in node;
}

export function zonesOf(project: Project): Zone[] {
  return project.zones
    ? leaves(project.zones)
    : [{ id: MAIN_ZONE, tabs: project.tabs.map(tabKey), active: project.activeTab }];
}

export function zoneOf(project: Project, key: string): Zone | null {
  return zonesOf(project).find((zone) => zone.tabs.includes(key)) ?? null;
}

export function activeZone(project: Project): Zone {
  const active = project.activeTab === null ? null : zoneOf(project, project.activeTab);
  return active ?? zonesOf(project)[0];
}

export function visibleTabs(project: Project): string[] {
  return zonesOf(project).flatMap((zone) => (zone.active === null ? [] : [zone.active]));
}

export function placeTab(project: Project, key: string, zoneId: string): Project {
  if (!project.zones) {
    return { ...project, activeTab: key };
  }
  const zones = mapZone(project.zones, zoneId, (zone) => ({
    ...zone,
    tabs: [...zone.tabs, key],
    active: key,
  }));
  return { ...project, zones: zones as ZoneSplit, activeTab: key };
}

export function showTab(project: Project, key: string): Project {
  const zone = project.zones && zoneOf(project, key);
  if (!zone) {
    return { ...project, activeTab: key };
  }
  const zones = mapZone(project.zones!, zone.id, (found) => ({ ...found, active: key }));
  return { ...project, zones: zones as ZoneSplit, activeTab: key };
}

export function dropTab(project: Project, key: string): Project {
  const zone = zoneOf(project, key);
  if (!zone) {
    return project;
  }
  const tabs = project.tabs.filter((tab) => tabKey(tab) !== key);
  const left = withoutTab(zone, key);
  if (!project.zones) {
    return { ...project, tabs, activeTab: left.active };
  }
  const root = left.tabs.length
    ? mapZone(project.zones, zone.id, () => left)
    : removeZone(project.zones, zone.id);
  const next = left.tabs.length ? left : neighborZone(project.zones, zone.id);
  const activeTab = project.activeTab === key ? next.active : project.activeTab;
  return withZones({ ...project, tabs, activeTab }, root);
}

export function splitZone(
  project: Project,
  zoneId: string,
  direction: SplitDirection,
  newZoneId: string,
  key: string,
): Project | null {
  const zones = zonesOf(project);
  const target = zones.find((zone) => zone.id === zoneId);
  const source = zones.find((zone) => zone.tabs.includes(key));
  const emptied = source?.tabs.length === 1;
  if (
    !target ||
    !newZoneId ||
    zones.some((zone) => zone.id === newZoneId) ||
    (source === target && emptied) ||
    zones.length + (emptied ? 0 : 1) > MAX_ZONES
  ) {
    return null;
  }
  const taken = takeTab(project.zones ?? zones[0], source, key);
  const root = mapZone(taken, zoneId, (first) => ({
    direction,
    size: DEFAULT_ZONE_SIZE,
    first,
    second: { id: newZoneId, tabs: [key], active: key },
  }));
  return withZones({ ...project, activeTab: key }, root);
}

export function moveTab(
  project: Project,
  key: string,
  zoneId: string,
  index: number,
): Project | null {
  const zones = zonesOf(project);
  const source = zones.find((zone) => zone.tabs.includes(key));
  const target = zones.find((zone) => zone.id === zoneId);
  if (!source || !target) {
    return null;
  }
  const others = target.tabs.filter((other) => other !== key);
  const at = allowedIndex(project.tabs, others, key, index);
  const tabs = [...others.slice(0, at), key, ...others.slice(at)];
  if (!project.zones) {
    const byKey = new Map(project.tabs.map((tab) => [tabKey(tab), tab]));
    return { ...project, tabs: tabs.map((each) => byKey.get(each)!), activeTab: key };
  }
  const taken = source === target ? project.zones : takeTab(project.zones, source, key);
  const root = mapZone(taken, zoneId, (zone) => ({ ...zone, tabs, active: key }));
  return withZones({ ...project, activeTab: key }, root);
}

export function allowedIndex(
  tabs: readonly Tab[],
  others: readonly string[],
  key: string,
  index: number,
): number {
  const pinned = new Set(tabs.filter((tab) => isTerminalTab(tab) && tab.pinned).map(tabKey));
  const count = others.filter((other) => pinned.has(other)).length;
  const [first, last] = pinned.has(key) ? [0, count] : [count, others.length];
  return Math.min(Math.max(index, first), last);
}

export function pinTab(project: Project, key: string, pinned: boolean): Project | null {
  const tab = project.tabs.find((each) => tabKey(each) === key);
  const zone = zoneOf(project, key);
  if (!tab || !isTerminalTab(tab) || !zone || !!tab.pinned === pinned) {
    return null;
  }
  const { pinned: _, ...loose } = tab;
  const changed: TerminalTab = pinned ? { ...loose, pinned } : loose;
  const tabs = project.tabs.map((each) => (each === tab ? changed : each));
  const moved = moveTab({ ...project, tabs }, key, zone.id, pinned ? zone.tabs.length : 0)!;
  const zones = moved.zones && mapZone(moved.zones, zone.id, (found) => ({ ...found, active: zone.active }));
  return { ...moved, ...(zones ? { zones: zones as ZoneSplit } : {}), activeTab: project.activeTab };
}

export function resizeZones(node: ZoneNode, path: string, size: number): ZoneNode {
  if (!isZoneSplit(node)) {
    return node;
  }
  if (path === '') {
    return { ...node, size: Math.min(MAX_ZONE_SIZE, Math.max(MIN_ZONE_SIZE, size)) };
  }
  const side = path[0] === '0' ? 'first' : 'second';
  return { ...node, [side]: resizeZones(node[side], path.slice(1), size) };
}

export function zoneLayout(root: ZoneNode): { zones: ZoneArea[]; borders: ZoneBorder[] } {
  const zones: ZoneArea[] = [];
  const borders: ZoneBorder[] = [];
  const visit = (node: ZoneNode, area: Area, path: string) => {
    if (!isZoneSplit(node)) {
      zones.push({ ...area, zone: node });
      return;
    }
    const { direction, size, first, second } = node;
    const across = direction === 'right';
    const taken = ((across ? area.width : area.height) * size) / 100;
    borders.push({ ...area, path, direction, size });
    visit(first, across ? { ...area, width: taken } : { ...area, height: taken }, `${path}0`);
    visit(
      second,
      across
        ? { ...area, x: area.x + taken, width: area.width - taken }
        : { ...area, y: area.y + taken, height: area.height - taken },
      `${path}1`,
    );
  };
  visit(root, { x: 0, y: 0, width: 100, height: 100 }, '');
  return { zones, borders };
}

export function parseZones(stored: unknown, project: Project): Project {
  const keys = project.tabs.map(tabKey);
  const free = new Set(keys);
  const ids = new Set<string>();
  const found: Zone[] = [];
  const parse = (node: unknown, depth: number): ZoneNode | null => {
    if (!isRecord(node) || depth > keys.length) {
      return null;
    }
    const direction = node['direction'];
    if (direction === 'right' || direction === 'down') {
      const first = parse(node['first'], depth + 1);
      const second = parse(node['second'], depth + 1);
      if (!first || !second) {
        return first ?? second;
      }
      const size = node['size'];
      const valid = typeof size === 'number' && size >= MIN_ZONE_SIZE && size <= MAX_ZONE_SIZE;
      return { direction, size: valid ? size : DEFAULT_ZONE_SIZE, first, second };
    }
    const stored = Array.isArray(node['tabs']) ? node['tabs'] : [];
    const tabs = stored.filter((key): key is string => typeof key === 'string' && free.delete(key));
    if (tabs.length === 0) {
      return null;
    }
    if (found.length === MAX_ZONES) {
      found[MAX_ZONES - 1].tabs.push(...tabs);
      return null;
    }
    let id = typeof node['id'] === 'string' && /^[\w-]{1,64}$/.test(node['id']) ? node['id'] : '';
    for (let number = 1; !id || ids.has(id); number++) {
      id = `zone-${number}`;
    }
    ids.add(id);
    const active = tabs.includes(node['active'] as string) ? (node['active'] as string) : tabs[0];
    const zone: Zone = { id, tabs, active };
    found.push(zone);
    return zone;
  };
  const root = parse(stored, 0);
  if (!root || !isZoneSplit(root)) {
    return project;
  }
  found[0].tabs.push(...keys.filter((key) => free.has(key)));
  return { ...project, zones: root };
}

function leaves(node: ZoneNode): Zone[] {
  return isZoneSplit(node) ? [...leaves(node.first), ...leaves(node.second)] : [node];
}

function withoutTab(zone: Zone, key: string): Zone {
  const index = zone.tabs.indexOf(key);
  const tabs = zone.tabs.filter((tab) => tab !== key);
  const active = zone.active === key ? (tabs[index] ?? tabs[index - 1] ?? null) : zone.active;
  return { ...zone, tabs, active };
}

function takeTab(root: ZoneNode, source: Zone | undefined, key: string): ZoneNode {
  if (!source) {
    return root;
  }
  const left = withoutTab(source, key);
  return left.tabs.length ? mapZone(root, source.id, () => left) : removeZone(root, source.id);
}

function mapZone(node: ZoneNode, id: string, change: (zone: Zone) => ZoneNode): ZoneNode {
  if (!isZoneSplit(node)) {
    return node.id === id ? change(node) : node;
  }
  const first = mapZone(node.first, id, change);
  const second = mapZone(node.second, id, change);
  return first === node.first && second === node.second ? node : { ...node, first, second };
}

function removeZone(node: ZoneNode, id: string): ZoneNode {
  if (!isZoneSplit(node)) {
    return node;
  }
  if (!isZoneSplit(node.first) && node.first.id === id) {
    return node.second;
  }
  if (!isZoneSplit(node.second) && node.second.id === id) {
    return node.first;
  }
  return { ...node, first: removeZone(node.first, id), second: removeZone(node.second, id) };
}

function neighborZone(root: ZoneSplit, id: string): Zone {
  const zones = leaves(root);
  const index = zones.findIndex((zone) => zone.id === id);
  return zones[index - 1] ?? zones[index + 1];
}

function withZones(project: Project, root: ZoneNode): Project {
  if (isZoneSplit(root)) {
    return { ...project, zones: root };
  }
  const { zones: _, ...single } = project;
  const byKey = new Map(project.tabs.map((tab) => [tabKey(tab), tab]));
  return { ...single, tabs: root.tabs.map((key) => byKey.get(key)!), activeTab: root.active };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
