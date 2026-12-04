// The terms here are defined in GLOSSARY.md.
export const DAY = 86_400_000;
export const MIN_POUNDS = 50;
export const MAX_POUNDS = 600;

export type WeighIn = { id: string; at: number; pounds: number };
export type TrendPoint = WeighIn & { trend: number };
export type TrackerData = { weighIns: WeighIn[]; goal: number | null };

export const toTenth = (n: number) => Math.round(n * 10) / 10;
export const isValidPounds = (n: unknown): n is number =>
  typeof n === "number" && n >= MIN_POUNDS && n <= MAX_POUNDS;

/** Sorts weigh-ins by time and gives each the average of the 7 days up to it. */
export function withTrend(weighIns: WeighIn[]): TrendPoint[] {
  const sorted = [...weighIns].sort((a, b) => a.at - b.at);
  let first = 0;
  let tenths = 0;
  return sorted.map((w, i) => {
    tenths += Math.round(w.pounds * 10);
    while (sorted[first].at <= w.at - 7 * DAY) tenths -= Math.round(sorted[first++].pounds * 10);
    return { ...w, trend: tenths / 10 / (i - first + 1) };
  });
}

export function totalLoss(points: TrendPoint[]): number | null {
  return points.length ? points[0].pounds - points[points.length - 1].trend : null;
}

/** Null until there is a trend weight from roughly a week before the latest one. */
export function weeklyChange(points: TrendPoint[]): number | null {
  const latest = points.at(-1);
  if (!latest) return null;
  const before = points.findLast((p) => p.at <= latest.at - 7 * DAY);
  return before && before.at > latest.at - 14 * DAY ? latest.trend - before.trend : null;
}
