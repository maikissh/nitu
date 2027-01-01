import { FileMatch } from '../models';

export const MAX_FILE_RESULTS = 50;

const MATCH_SCORE = 1;
const WORD_START_SCORE = 6;
const RUN_SCORE = 8;
const IN_NAME_SCORE = 3;
const WHOLE_IN_NAME_SCORE = 10_000;
const BACKSLASH = '\\'.charCodeAt(0);
const WORD_SEPARATORS = new Set(Array.from('/._- ', (separator) => separator.charCodeAt(0)));

const comparableFiles = new WeakMap<readonly string[], string[]>();

interface ScoredFile extends FileMatch {
  score: number;
}

export function sortFilesByQuery(files: readonly string[], query: string): FileMatch[] {
  const wanted = comparableText(query.replace(/\s+/g, ''));
  const positions = new Array<number>(wanted.length);
  const latest = new Array<number>(wanted.length);
  const best: ScoredFile[] = [];
  const texts = comparableTexts(files);
  for (let file = 0; file < files.length; file++) {
    const path = files[file];
    const text = texts[file];
    const nameStart = text.lastIndexOf('/') + 1;
    if (!findLatestPositions(wanted, text, latest)) {
      continue;
    }
    const inName = wanted === '' || latest[0] >= nameStart;
    placePositions(wanted, text, path, inName ? nameStart : 0, positions, latest);
    const score =
      scorePositions(positions, text, path, nameStart) + (inName ? WHOLE_IN_NAME_SCORE : 0);
    keepBest(best, path, score, positions);
  }
  return best.map(({ path, positions: matched }) => ({ path, positions: matched }));
}

function comparableTexts(files: readonly string[]): string[] {
  let texts = comparableFiles.get(files);
  if (!texts) {
    texts = files.map(comparableText);
    comparableFiles.set(files, texts);
  }
  return texts;
}

function comparableText(text: string): string {
  const slashed = text.replaceAll('\\', '/');
  const lower = slashed.toLowerCase();
  if (lower.length === slashed.length) {
    return lower;
  }
  return slashed.replace(/./gu, (character) => {
    const lowered = character.toLowerCase();
    return lowered.length === character.length ? lowered : character;
  });
}

function findLatestPositions(wanted: string, text: string, latest: number[]): boolean {
  let pending = wanted.length - 1;
  for (let index = text.length - 1; index >= 0 && pending >= 0; index--) {
    if (text.charCodeAt(index) === wanted.charCodeAt(pending)) {
      latest[pending] = index;
      pending--;
    }
  }
  return pending < 0;
}

function placePositions(
  wanted: string,
  text: string,
  path: string,
  from: number,
  positions: number[],
  latest: readonly number[],
): void {
  const run = findRun(wanted, text, path, from);
  let previous = from - 1;
  for (let index = 0; index < wanted.length; index++) {
    let position = run + index;
    if (run === -1) {
      position = text.indexOf(wanted[index], previous + 1);
      if (index === 0 || position !== previous + 1) {
        let start = position;
        while (start !== -1 && start <= latest[index] && !isWordStart(text, path, start)) {
          start = text.indexOf(wanted[index], start + 1);
        }
        if (start !== -1 && start <= latest[index]) {
          position = start;
        }
      }
    }
    positions[index] = position;
    previous = position;
  }
}

function findRun(wanted: string, text: string, path: string, from: number): number {
  const first = text.indexOf(wanted, from);
  for (let start = first; start !== -1 && wanted !== ''; start = text.indexOf(wanted, start + 1)) {
    if (isWordStart(text, path, start)) {
      return start;
    }
  }
  return first;
}

function isWordStart(text: string, path: string, index: number): boolean {
  if (index === 0) {
    return true;
  }
  const before = text.charCodeAt(index - 1);
  if (WORD_SEPARATORS.has(before)) {
    return true;
  }
  const written = path.charCodeAt(index);
  return (
    written !== BACKSLASH && written !== text.charCodeAt(index) && path.charCodeAt(index - 1) === before
  );
}

function scorePositions(
  positions: readonly number[],
  text: string,
  path: string,
  nameStart: number,
): number {
  let score = 0;
  for (let index = 0; index < positions.length; index++) {
    const position = positions[index];
    score += MATCH_SCORE;
    if (isWordStart(text, path, position)) {
      score += WORD_START_SCORE;
    }
    if (index > 0 && position === positions[index - 1] + 1) {
      score += RUN_SCORE;
    }
    if (position >= nameStart) {
      score += IN_NAME_SCORE;
    }
  }
  return score;
}

function keepBest(
  best: ScoredFile[],
  path: string,
  score: number,
  positions: readonly number[],
): void {
  let index = best.length;
  while (index > 0 && isBetter(path, score, best[index - 1])) {
    index--;
  }
  if (index === MAX_FILE_RESULTS) {
    return;
  }
  best.splice(index, 0, { path, score, positions: positions.slice() });
  if (best.length > MAX_FILE_RESULTS) {
    best.pop();
  }
}

function isBetter(path: string, score: number, other: ScoredFile): boolean {
  return score > other.score || (score === other.score && path.length < other.path.length);
}
