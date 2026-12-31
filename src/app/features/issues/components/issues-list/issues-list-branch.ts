import { Issue } from '../../../../data/issues/github-issues';

const MAX_BRANCH_LENGTH = 40;

export function buildIssueBranchName({ number, title }: Pick<Issue, 'number' | 'title'>): string {
  const words = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  let name = `${number}`;
  for (const word of words) {
    const longer = `${name}-${word}`;
    if (longer.length > MAX_BRANCH_LENGTH) {
      return name === `${number}` ? longer.slice(0, MAX_BRANCH_LENGTH) : name;
    }
    name = longer;
  }
  return name;
}
