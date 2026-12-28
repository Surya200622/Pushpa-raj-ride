import type { ExitDef } from './types';

export const highwayLength = 11200;

export const airport = (s: number): boolean => s >= 2640 && s < 4080;
export const north = (s: number): boolean => s >= 7200;

export const bridges = [
  'Uppilipalayam',
  'Lakshmi Mills',
  'Hopes College',
  'Peelamedu',
  'SITRA',
  'Chinniyampalayam',
  'Neelambur',
];

export const exits: ExitDef[] = [
  { at: 936, name: 'Gandhipuram', route: 0 },
  { at: 2856, name: 'Valankulam', route: 1 },
  { at: 4848, name: 'Peelamedu', route: 2 },
];

export const serviceLength = 408;

export const serviceAt = (s: number): ExitDef | undefined =>
  exits.find((e) => s >= e.at && s < e.at + serviceLength + 96);

export const local = (s: number): number => s;

export const upcomingExit = (s: number): ExitDef | undefined =>
  exits.find((e) => e.at >= local(s));

export function height(s: number): number {
  if (airport(s)) return 0;
  const t = local(s) % 1008;
  if (local(s) >= 7056 || t <= 120 || t >= 840) return 0;
  const r = Math.min(1, (t - 120) / 210, ((s >= 2016 && s < 2640 ? 624 : 840) - t) / 210);
  return 6.5 * r * r * (3 - 2 * r);
}

export function ramp(s: number): number {
  const e = upcomingExit(s);
  return e ? Math.max(0, Math.min(1, (120 - e.at + local(s)) / 68)) : 0;
}

export const bridgeName = (s: number): string => {
  if (north(s)) {
    if (s < 8200) return 'Sulur';
    if (s < 9200) return 'Karumathampatti';
    if (s < 10320) return 'Kaniyur';
    return 'Kaniyur Toll';
  }
  if (airport(s)) return s < 3216 ? 'Airport · CJB' : 'SITRA';
  if (s >= 4330 && s < 4992) return 'Chinniyampalayam';
  return bridges[Math.max(0, Math.min(6, Math.floor(s / 1008)))];
};
