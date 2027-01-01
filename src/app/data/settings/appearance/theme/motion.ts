import { AppData } from '../../../models';

export function setReduceMotion(data: AppData, reduceMotion: boolean): AppData {
  const { reduceMotion: _, ...rest } = data;
  return reduceMotion ? { ...rest, reduceMotion } : rest;
}
