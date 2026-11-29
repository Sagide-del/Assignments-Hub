export type TeachingPeriod = {
  id: string;
  start_time: string;
  end_time: string;
  kind: string;
};
export function timetablePeriodError(periods: TeachingPeriod[]): string {
  if (!periods.length || periods.length > 24)
    return "Use between 1 and 24 periods.";
  const ids = new Set<string>();
  let previousEnd = -1;
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i];
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.start_time) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.end_time)
    )
      return `Enter a complete start and end time for period ${i + 1}.`;
    const minutes = (s: string) =>
        Number(s.slice(0, 2)) * 60 + Number(s.slice(3)),
      start = minutes(p.start_time),
      end = minutes(p.end_time);
    if (end <= start) return `Period ${i + 1} must end after it starts.`;
    if (start < previousEnd)
      return `Period ${i + 1} overlaps the previous period. Adjust the lesson times first.`;
    if (ids.has(p.id)) return "Each period needs a distinct ID.";
    ids.add(p.id);
    previousEnd = end;
  }
  return "";
}
export function timetableSaveError(error: any): string {
  if (error?.message === "TIMETABLE_UNCONFIRMED")
    return "The server did not confirm the saved timetable. Your draft is kept in this tab. Reload the saved copy before retrying.";
  const status = error?.response?.status,
    message = error?.response?.data?.message;
  if (
    typeof message === "string" &&
    message &&
    message !== "Internal server error"
  )
    return message;
  if (Array.isArray(message)) return message.join(" ");
  if (status === 409)
    return "A newer timetable exists. Reload the saved copy before saving again.";
  if (status === 429)
    return "Too many save requests. Wait a moment, then retry.";
  if (status >= 500)
    return `The server could not save the timetable (HTTP ${status}). Your changes remain in this tab. Please retry.`;
  if (status)
    return `The timetable could not be saved (HTTP ${status}). Your changes remain in this tab.`;
  return "Could not reach the server. Your changes remain in this tab. Check your connection and retry.";
}
