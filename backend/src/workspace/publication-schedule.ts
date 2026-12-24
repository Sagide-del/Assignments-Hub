import { AcademicPeriod } from "@prisma/client";

/** Kenya has one time zone and no daylight saving, so a calendar day always starts at 21:00 UTC the day before. */
const OFFSET = 3 * 3_600_000, DAY = 86_400_000;
/** The moments a period starts and has ended. ends_on is its last day. */
export const periodWindow = (p: Pick<AcademicPeriod, "starts_on" | "ends_on">) => ({ start: new Date(p.starts_on.getTime() - OFFSET), end: new Date(p.ends_on.getTime() + DAY - OFFSET) });

export const EVERY = ["ONCE", "WEEK", "FORTNIGHT", "MONTH"] as const;
export const ROTATE = ["NONE", "SUBJECT", "GRADE", "COMPONENT"] as const;
export type Every = (typeof EVERY)[number];
export type Rotate = (typeof ROTATE)[number];

/** The nth release. Months keep the day of the month, or its last day when the month is shorter. */
export function releaseAt(start: Date, every: Every, n: number): Date {
  if (every === "ONCE") return start;
  if (every !== "MONTH") return new Date(start.getTime() + n * (every === "WEEK" ? 7 : 14) * DAY);
  const local = new Date(start.getTime() + OFFSET), day = local.getUTCDate();
  const month = new Date(local);
  month.setUTCDate(1);
  month.setUTCMonth(month.getUTCMonth() + n);
  month.setUTCDate(Math.min(day, new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate()));
  return new Date(month.getTime() - OFFSET);
}

export interface PlanItem { id: string; level: string; subject: string; component: string }
export interface PlanOptions { start: Date; until?: Date | null; every: Every; per_release: number; rotate_by: Rotate; keep: boolean }
export interface Release<T> { release: number; publish_at: Date; expires_at: Date | null; items: T[] }

/**
 * Spreads resources over time. With rotation, each release takes the next subject, grade or place in turn.
 * Every resource is used once. What does not fit before `until` is returned, never squeezed in.
 */
export function planReleases<T extends PlanItem>(items: T[], o: PlanOptions): { releases: Release<T>[]; left: T[] } {
  const until = o.until ?? null;
  if (o.every === "ONCE") return { releases: items.length ? [{ release: 1, publish_at: o.start, expires_at: until, items }] : [], left: [] };
  const name = (i: T) => (o.rotate_by === "SUBJECT" ? i.subject : o.rotate_by === "GRADE" ? i.level : o.rotate_by === "COMPONENT" ? i.component : "");
  const groups = new Map<string, T[]>();
  for (const i of items) groups.set(name(i), [...(groups.get(name(i)) ?? []), i]);
  const queue = [...groups.values()], releases: Release<T>[] = [];
  for (let n = 0; queue.length; n++) {
    const publish_at = releaseAt(o.start, o.every, n);
    if (until && publish_at >= until) break;
    const next = releaseAt(o.start, o.every, n + 1);
    const group = queue.shift()!;
    releases.push({ release: n + 1, publish_at, expires_at: o.keep ? until : until && until < next ? until : next, items: group.splice(0, o.per_release) });
    if (group.length) queue.push(group);
  }
  return { releases, left: queue.flat() };
}

interface Window { publish_at: Date; expires_at: Date | null; cycle_weeks?: number | null; cycle_week?: number | null }
/** Would both show the same resource at the same time? Different weeks of one repeating cycle never do. */
export function clashes(a: Window, b: Window): boolean {
  if ((a.expires_at && a.expires_at <= b.publish_at) || (b.expires_at && b.expires_at <= a.publish_at)) return false;
  return !(a.cycle_weeks && a.cycle_weeks === b.cycle_weeks && a.cycle_week !== b.cycle_week && a.publish_at.getTime() === b.publish_at.getTime());
}
