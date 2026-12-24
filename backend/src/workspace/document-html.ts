import type { LessonDto } from "./library.dto";

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const inline = (s: string) => escape(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** A written document as safe HTML for printing. Everything it contains is escaped first, so nothing in it can run. */
export function documentHtml(body: string): string {
  const out: string[] = [];
  let list: "ul" | "ol" | null = null, table = false;
  const close = () => { if (list) out.push(`</${list}>`); if (table) out.push("</table>"); list = null; table = false; };
  for (const line of body.split(/\r?\n/)) {
    const heading = /^(#{1,4})\s+(.*)$/.exec(line), item = /^\s*(?:([-*])|\d+[.)])\s+(.*)$/.exec(line);
    if (/^\s*\|.*\|\s*$/.test(line)) {
      if (/^[\s|:-]+$/.test(line)) continue;
      const tag = table ? "td" : "th";
      if (!table) { close(); out.push("<table>"); table = true; }
      out.push(`<tr>${cells(line).map((c) => `<${tag}>${inline(c)}</${tag}>`).join("")}</tr>`);
    } else if (heading) { close(); out.push(`<h${heading[1].length + 1}>${inline(heading[2])}</h${heading[1].length + 1}>`); }
    else if (item) {
      const kind = item[1] ? "ul" : "ol";
      if (list !== kind) { close(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline(item[2])}</li>`);
    } else { close(); if (line.trim()) out.push(`<p>${inline(line)}</p>`); }
  }
  close();
  return out.join("\n");
}

export function lessonHeading(lesson?: LessonDto): string {
  if (!lesson) return "";
  const parts = [["Class", lesson.class_name], ["Term", lesson.term], ["Week", lesson.week], ["Date", lesson.date], ["Time", lesson.minutes && `${lesson.minutes} minutes`]].filter(([, v]) => v);
  return parts.length ? `${parts.map(([k, v]) => `${k}: ${v}`).join(" · ")}\n\n` : "";
}
