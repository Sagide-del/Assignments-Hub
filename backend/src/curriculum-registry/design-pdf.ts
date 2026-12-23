import { PDFParse } from "pdf-parse";

type Edge = { at: number; from: number; to: number };
type Text = { s: string; x: number; y: number; w: number };
const CONSTRUCT_PATH = 91; // pdf.js operator that draws a table border or clips a table cell
const near = (values: number[]) => values.sort((a, b) => a - b).reduce<number[]>((all, v) => (all.length && v - all[all.length - 1] < 4 ? all : [...all, v]), []);

/** Text in reading order: lines from the top down, words from the left. */
function read(items: Text[]) {
  const lines: Text[][] = [];
  for (const t of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.find((l) => Math.abs(l[0].y - t.y) < 3);
    if (line) line.push(t); else lines.push([t]);
  }
  return lines.map((l) => l.sort((a, b) => a.x - b.x).reduce((s, t, i) => {
    const gap = i ? t.x - (l[i - 1].x + l[i - 1].w) : 0;
    return s + (gap > 1.2 && !s.endsWith(" ") ? " " : "") + t.s;
  }, "")).join(" ").replace(/[|\\]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Turns the ruled tables of a PDF design into the Markdown tables that parseDesign reads.
 * Columns come from the drawn borders, never from guessing at spacing. A PDF without a text
 * layer or without borders gives no tables, which the importer reports.
 */
export async function pdfToDesignMarkdown(data: Buffer): Promise<{ markdown: string; pages: number; characters: number }> {
  const parser = new PDFParse({ data: new Uint8Array(data), verbosity: 0 });
  try {
    const doc = await (parser as unknown as { load(): Promise<any> }).load();
    const out: string[] = [];
    let characters = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const [ops, content] = await Promise.all([page.getOperatorList(), page.getTextContent()]);
      const texts: Text[] = content.items.filter((i: any) => i.str?.trim())
        .map((i: any) => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width }));
      characters += texts.reduce((sum, t) => sum + t.s.length, 0);
      const vertical: Edge[] = [], horizontal: Edge[] = [];
      const [, , width, height] = page.view;
      let m = [1, 0, 0, 1, 0, 0];
      const stack: number[][] = [];
      ops.fnArray.forEach((fn: number, i: number) => {
        const a = ops.argsArray[i];
        if (fn === 10) stack.push(m);
        else if (fn === 11) m = stack.pop() ?? [1, 0, 0, 1, 0, 0];
        else if (fn === 12) m = [m[0] * a[0] + m[2] * a[1], m[1] * a[0] + m[3] * a[1], m[0] * a[2] + m[2] * a[3], m[1] * a[2] + m[3] * a[3], m[0] * a[4] + m[2] * a[5] + m[4], m[1] * a[4] + m[3] * a[5] + m[5]];
        else if (fn === CONSTRUCT_PATH && a[2]) {
          const at = (x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
          const [p, q] = [at(a[2][0], a[2][1]), at(a[2][2], a[2][3])];
          const [x1, x2] = [p[0], q[0]].sort((s, t) => s - t), [y1, y2] = [p[1], q[1]].sort((s, t) => s - t);
          if (x2 - x1 > width * 0.95 && y2 - y1 > height * 0.9) return;
          if (x2 - x1 < 2 && y2 - y1 > 5) vertical.push({ at: (x1 + x2) / 2, from: y1, to: y2 });
          else if (y2 - y1 < 2 && x2 - x1 > 5) horizontal.push({ at: (y1 + y2) / 2, from: x1, to: x2 });
        }
      });
      const ys = near(horizontal.map((e) => e.at)).reverse(), used = new Set<Text>(), rows: { y: number; line: string }[] = [];
      for (let r = 0; r + 1 < ys.length; r++) {
        const [top, bottom] = [ys[r], ys[r + 1]], mid = (top + bottom) / 2;
        const xs = near(vertical.filter((v) => v.from <= mid && v.to >= mid).map((v) => v.at));
        if (xs.length < 2) continue;
        const inside = texts.filter((t) => t.y < top + 1 && t.y > bottom - 1 && !used.has(t) && t.x > xs[0] - 4 && t.x < xs[xs.length - 1]);
        if (!inside.length) continue;
        inside.forEach((t) => used.add(t));
        rows.push({ y: top, line: `| ${xs.slice(0, -1).map((x, c) => read(inside.filter((t) => t.x >= x - 2 && t.x < xs[c + 1] - 2))).join(" | ")} |` });
      }
      // Text outside the tables keeps its place, because grade and subject headings stand there.
      const loose: Text[][] = [];
      for (const t of texts.filter((x) => !used.has(x)).sort((a, b) => b.y - a.y)) {
        const line = loose.find((l) => Math.abs(l[0].y - t.y) < 3);
        if (line) line.push(t); else loose.push([t]);
      }
      out.push(...[...rows, ...loose.map((l) => ({ y: l[0].y, line: read(l) }))].sort((a, b) => b.y - a.y).map((l) => l.line), `<!-- page ${n} -->`);
    }
    return { markdown: out.join("\n"), pages: doc.numPages, characters };
  } finally {
    await parser.destroy();
  }
}
