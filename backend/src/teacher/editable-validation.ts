import { BadRequestException } from "@nestjs/common";
import sanitizeHtml from "sanitize-html";
export function text(v: unknown, max = 3000) {
  if (typeof v !== "string" || !v.trim() || v.length > max)
    throw new BadRequestException(
      "Provide nonempty text within the length limit.",
    );
  return v.trim();
}
export function integer(v: unknown, min: number, max: number) {
  if (!Number.isInteger(v) || Number(v) < min || Number(v) > max)
    throw new BadRequestException("Invalid numeric value.");
  return Number(v);
}
export function period(v: any) {
  if (!v || !["Term 1", "Term 2", "Term 3"].includes(v.term))
    throw new BadRequestException("Select Term 1, 2 or 3.");
  return { term: v.term as string, year: integer(Number(v.year), 2020, 2100) };
}
export function isoDate(v: unknown) {
  const s = text(v, 10),
    d = new Date(s + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
    !Number.isFinite(+d) ||
    d.toISOString().slice(0, 10) !== s
  )
    throw new BadRequestException("Invalid date.");
  return d;
}
export function revision(v: unknown) {
  return integer(v, 0, 2147483646);
}
export function safeNotes(value: unknown) {
  return sanitizeHtml(text(value, 100000), {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "ul",
      "ol",
      "li",
      "h2",
      "h3",
      "blockquote",
      "a",
      "img",
    ],
    allowedAttributes: { a: ["href", "title"], img: ["src", "alt"] },
    allowedSchemes: ["https"],
    allowProtocolRelative: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        rel: "noopener noreferrer",
        target: "_blank",
      }),
    },
  });
}
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
export function timetable(value: any, ids: Set<string>) {
  if (
    !value ||
    !Array.isArray(value.periods) ||
    !Array.isArray(value.slots) ||
    !value.periods.length ||
    value.periods.length > 24 ||
    value.slots.length > 120
  )
    throw new BadRequestException(
      "Provide 1–24 periods and at most 120 timetable cells.",
    );
  const minutes = (s: unknown) => {
    if (typeof s !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s))
      throw new BadRequestException("Use HH:mm times.");
    return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  };
  const seen = new Set<string>();
  let end = -1;
  const periods = value.periods.map((p: any) => {
    if (!p || typeof p !== "object" || Array.isArray(p))
      throw new BadRequestException("Invalid timetable period.");
    const id = text(p.id, 80),
      start = minutes(p.start_time),
      stop = minutes(p.end_time);
    if (seen.has(id) || start < end || stop <= start)
      throw new BadRequestException(
        "Periods must be ordered, distinct and non-overlapping.",
      );
    seen.add(id);
    end = stop;
    const kind = p.kind || "LESSON";
    if (!["LESSON", "BREAK", "LUNCH"].includes(kind))
      throw new BadRequestException("Invalid period type.");
    return { id, start_time: p.start_time, end_time: p.end_time, kind };
  });
  const cells = new Set<string>();
  const slots = value.slots.map((s: any) => {
    if (!s || typeof s !== "object" || Array.isArray(s))
      throw new BadRequestException("Invalid timetable cell.");
    if (!DAYS.includes(s.day) || !seen.has(s.period_id))
      throw new BadRequestException("Invalid timetable cell.");
    const key = s.day + ":" + s.period_id;
    if (cells.has(key))
      throw new BadRequestException("Duplicate timetable cell.");
    cells.add(key);
    const assignment_id = s.assignment_id || null;
    if (
      assignment_id &&
      (!ids.has(assignment_id) ||
        periods.find((p: any) => p.id === s.period_id)?.kind !== "LESSON")
    )
      throw new BadRequestException(
        "Choose one of your current assigned classes for a lesson period.",
      );
    return { day: s.day, period_id: s.period_id, assignment_id };
  });
  return { periods, slots };
}

export function plainNotes(value: string) {
  const entities: Record<string, string> = {
    nbsp: " ",
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    "#39": "'",
  };
  return safeNotes(value)
    .replace(/<br\s*\/?>|<\/(?:p|li|h2|h3)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\u00a0/g, " ")
    .replace(
      /&(nbsp|amp|lt|gt|quot|#39);/g,
      (_all, key: string) => entities[key] || " ",
    );
}
