import { Injectable } from "@nestjs/common";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { BAND_LABEL, CLUSTERS, FIT_LABEL, NEXT_STEPS, SCHOOL_QUESTIONS } from "./guide.content";
import { resultPoints } from "./guide.engine";
import { schoolDetail } from "./school-directory";
import iconSet from "./data/report-icons.json";

const INK = "#13211c", BODY = "#3d4c46", MUTED = "#66746e", HAIR = "#d9dfdb", MOSS = "#4f6b00", LIME = "#b5e61d", TINT = "#f3f9df", GRID = "#e3e8e4";
// Two columns with a gutter; every block hangs from these four lines.
const L = 44, W = 507, R = L + W, GUT = 31, HALF = (W - GUT) / 2, C2 = L + HALF + GUT;
type Doc = PDFKit.PDFDocument;
type Style = { size?: number; font?: "R" | "S" | "B"; color?: string; width?: number; height?: number; align?: "left" | "right" | "center"; gap?: number };
const SUBJECT = (name: string) => name.replace("Religious Education", "Religious Ed.");
const JUNIOR = ["Mathematics", "English", "Kiswahili", "Integrated Science", "Pre-Technical Studies", "Agriculture and Nutrition", "Social Studies", "Creative Arts and Sports", "Religious Education"];
const SHORT: Record<string, string> = { "Pre-Technical Studies": "Pre-Technical", "Agriculture and Nutrition": "Agriculture", "Creative Arts and Sports": "Creative Arts, Sports" };
const ICONS = iconSet as unknown as { paths: Record<string, string[]>; interest: Record<string, string>; area: Record<string, string>; subject: Record<string, string>; career: Record<string, string> };
const QUESTION_ICONS = ["hash", "flask-conical", "users", "wallet", "life-buoy"], STEP_ICONS = ["message-circle", "book-open", "hammer", "house", "monitor-check", "graduation-cap"];
// Holland's hexagon: neighbouring interests are the most alike, so the order round the shape is fixed.
const HEX = ["R", "I", "A", "S", "E", "C"], ANGLE = [240, 300, 0, 60, 120, 180];

/**
 * A fixed two-page report: page one is the finding, page two is the plan. Every block has its own
 * place and height and long text is cut with an ellipsis, so no answer can push it onto a third page.
 * The page stays white so that it prints cleanly and cheaply at school.
 */
@Injectable()
export class CareerDecisionBriefService {
  async render(guide: any): Promise<Buffer> {
    const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false, info: { Title: "Grade 10 Selection Report", Author: "Assignment Hub" } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    const done = new Promise<Buffer>((resolve, reject) => { doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject); });
    const asset = (name: string) => join(__dirname, "assets", name);
    doc.registerFont("R", asset("hanken-grotesk-regular.ttf")); doc.registerFont("S", asset("hanken-grotesk-semibold.ttf")); doc.registerFont("B", asset("hanken-grotesk-bold.ttf"));
    const by = new Map<string, any>(guide.combinations.map((c: any) => [c.code, c]));
    const chosen = guide.saved.shortlist.length > 0;
    const picks = (chosen ? guide.saved.shortlist : guide.suggested).map((code: string) => by.get(code)).filter(Boolean).slice(0, 3);
    doc.addPage(); this.frame(doc, guide, asset("assignment-hub-wordmark.png"), 1); this.finding(doc, guide, picks, chosen);
    doc.addPage(); this.frame(doc, guide, asset("assignment-hub-wordmark.png"), 2); this.plan(doc, guide);
    doc.end();
    return done;
  }

  /** One text box that can never spill: fixed width, fixed height, ellipsis. */
  private t(doc: Doc, text: string, x: number, y: number, s: Style = {}) {
    const size = s.size ?? 9;
    doc.font(s.font ?? "R").fontSize(size).fillColor(s.color ?? BODY)
      .text(text, x, y, { width: s.width ?? W, height: s.height ?? size * 1.25, ellipsis: true, align: s.align ?? "left", lineGap: s.gap ?? 0 });
  }
  /** The largest size, up to `size`, at which every line fits its width, so a long name shrinks instead of being cut. */
  private fit(doc: Doc, lines: string[], width: number, size: number, least: number) {
    while (size > least && lines.some((text) => doc.font("B").fontSize(size).widthOfString(text) > width)) size -= 0.5;
    return size;
  }
  /** One line icon, drawn as vector so it stays sharp in print. */
  private icon(doc: Doc, name: string | undefined, x: number, y: number, size: number, color = INK, weight = 1.9) {
    const paths = name ? ICONS.paths[name] : undefined; if (!paths) return;
    doc.save().translate(x, y).scale(size / 24).lineWidth(weight).lineCap("round").lineJoin("round").strokeColor(color);
    paths.forEach((d) => doc.path(d).stroke());
    doc.restore();
  }
  /** An icon in a disc, centred on a point. */
  private badge(doc: Doc, name: string | undefined, cx: number, cy: number, r: number, fill: string, color = INK) {
    doc.circle(cx, cy, r).fill(fill); this.icon(doc, name, cx - r * 0.6, cy - r * 0.6, r * 1.2, color);
  }
  private hex(doc: Doc, cx: number, cy: number, r: number) {
    ANGLE.forEach((a, i) => { const q = (a * Math.PI) / 180, x = cx + r * Math.cos(q), y = cy + r * Math.sin(q); if (i) doc.lineTo(x, y); else doc.moveTo(x, y); });
    return doc.closePath();
  }
  /** The logo's hexagon, set large and quiet across the band. */
  private motif(doc: Doc, y: number, h: number) {
    doc.save().rect(0, y, doc.page.width, h).clip().lineWidth(9).strokeColor("#a8d916");
    [150, 112, 74, 36].forEach((r) => this.hex(doc, 548, y + h * 0.55, r).stroke());
    doc.restore();
  }
  private rule(doc: Doc, x: number, y: number, w: number, color = HAIR, weight = 0.5) { doc.moveTo(x, y).lineTo(x + w, y).lineWidth(weight).strokeColor(color).stroke(); }
  private frame(doc: Doc, guide: any, logo: string, page: number) {
    const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" });
    doc.image(logo, L - 4, 22, { width: 104 });
    doc.rect(0, 64, doc.page.width, page === 1 ? 118 : 54).fill(LIME);
    this.motif(doc, 64, page === 1 ? 118 : 54);
    this.t(doc, "Grade 10 Selection Report", C2, 25, { font: "S", size: 9, color: INK, width: HALF, align: "right" });
    this.t(doc, page === 1 ? date : guide.student.name || "Learner", C2, 37, { size: 8.5, color: MUTED, width: HALF, align: "right" });
    this.t(doc, "A planning guide. It does not place a learner or promise a school.", L, 812, { size: 7.5, color: MUTED, width: 300 });
    this.t(doc, `assignmenthub.co.ke     ${page} / 2`, R - 180, 812, { size: 7.5, color: MUTED, width: 180, align: "right" });
  }
  /** A section hangs from an ink rule as wide as its own column. */
  private section(doc: Doc, title: string, note: string, x: number, y: number, w: number) {
    this.rule(doc, x, y, w, INK, 1);
    this.t(doc, title, x, y + 8, { font: "B", size: 12.5, color: INK, width: w, height: 17 });
    if (note) this.t(doc, note, x + w - 250, y + 11.5, { size: 8, color: MUTED, width: 250, align: "right" });
  }
  private tick(doc: Doc, x: number, y: number, on: boolean, size = 9.5) {
    doc.rect(x, y, size, size).lineWidth(0.8).fillAndStroke(on ? LIME : "#ffffff", on ? MOSS : "#8b9a93");
    if (on) doc.moveTo(x + size * 0.22, y + size * 0.52).lineTo(x + size * 0.42, y + size * 0.74).lineTo(x + size * 0.8, y + size * 0.27).lineWidth(1.3).strokeColor(INK).stroke();
  }
  private list(words: string[]) { return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`; }
  private line(text: string) { return String(text).replace(/\s+/g, " ").trim(); }

  // ---------------------------------------------------------------- page one
  private finding(doc: Doc, guide: any, picks: any[], chosen: boolean) {
    const it = guide.interests, types = guide.types, own = this.line(guide.saved.learner_aspiration ?? "");
    const name = guide.student.name || "Learner", big = this.fit(doc, [name], W, 28, 15);
    this.t(doc, name, L, 76 + (28 - big) * 0.95, { font: "B", size: big, color: INK, width: W, height: 36 });
    const said = [
      it.clear ? `Your strongest interests are ${types[it.order[0]].plain.toLowerCase()} and ${types[it.order[1]].plain.toLowerCase()}.` : it.complete ? "Your interests are spread evenly, so no one type of work stands out yet." : "Your interest questions are not finished yet.",
      picks.length ? `${chosen ? "Your first choice for Grade 10 is" : "A good place to start is"} ${this.list(picks[0].subjects)}.` : "Your combinations will appear here once you add answers, results or careers.",
    ].join(" ");
    const wide = own ? 322 : 420; let lead = 13;
    while (lead > 10 && doc.font("R").fontSize(lead).heightOfString(said, { width: wide, lineGap: 1 }) > 54) lead -= 0.5;
    this.t(doc, said, L, 118, { size: lead, color: INK, width: wide, height: 56, gap: 1 });
    if (own) { this.t(doc, "In my own words", C2 + 88, 120, { font: "B", size: 8, color: INK, width: HALF - 88 }); this.t(doc, own, C2 + 88, 132, { size: 9, color: INK, width: HALF - 88, height: 38 }); }

    const top = 200;
    this.section(doc, "What you enjoy", it.complete ? "60 activities, each score out of 40" : "", L, top, HALF);
    this.hexagon(doc, guide, L + HALF / 2, top + 108);
    this.section(doc, "Your Grade 9 results", "", C2, top, HALF);
    this.levels(doc, guide.results, C2, top + 33);
    this.shortlist(doc, picks, chosen, 433);
    this.careers(doc, guide, picks[0], 636);
    this.t(doc, "Codes follow the 2026 list and can change each year. Confirm yours on the Ministry portal before you select.", L, 793, { size: 8, color: BODY, width: W });
  }
  private hexagon(doc: Doc, guide: any, cx: number, cy: number) {
    const it = guide.interests, size = 64, at = (i: number, r: number): [number, number] => [cx + r * Math.cos((ANGLE[i] * Math.PI) / 180), cy + r * Math.sin((ANGLE[i] * Math.PI) / 180)];
    const shape = (radius: (i: number) => number) => { HEX.forEach((_, i) => { const [x, y] = at(i, radius(i)); if (i) doc.lineTo(x, y); else doc.moveTo(x, y); }); return doc.closePath(); };
    [1, 0.75, 0.5, 0.25].forEach((part) => shape(() => size * part).lineWidth(part === 1 ? 0.9 : 0.5).strokeColor(part === 1 ? "#aab6b0" : GRID).stroke());
    HEX.forEach((_, i) => { const [x, y] = at(i, size); doc.moveTo(cx, cy).lineTo(x, y).lineWidth(0.5).strokeColor(GRID).stroke(); });
    if (it.complete) {
      const r = (i: number) => (size * it.scores[HEX[i]]) / 40;
      doc.save().fillOpacity(0.55); shape(r).fill(LIME); doc.restore();
      shape(r).lineWidth(1.6).lineJoin("round").strokeColor(MOSS).stroke();
      HEX.forEach((_, i) => { const [x, y] = at(i, r(i)); doc.circle(x, y, 2.4).fill(MOSS); });
    }
    HEX.forEach((type, i) => {
      const [x, y] = at(i, size + 13), lead = it.clear && it.order.indexOf(type) < 2, side = i === 2 || i === 5, left = i === 0 || i === 4;
      this.badge(doc, ICONS.interest[type], x, y, 11, lead ? LIME : "#eef2ef", lead ? INK : BODY);
      const w = 66, bx = side ? x - w / 2 + (i === 2 ? 4 : -4) : left ? x - 15 - w : x + 15, by = side ? y + 14 : y - 11, align = side ? "center" : left ? "right" : "left";
      this.t(doc, guide.types[type].plain, bx, by, { font: lead ? "B" : "R", size: 9, color: lead ? INK : BODY, width: w, align });
      if (it.complete) this.t(doc, String(it.scores[type]), bx, by + 11, { font: "B", size: 9, color: lead ? MOSS : MUTED, width: w, align });
    });
    const note = it.clear ? it.order.slice(0, 2).map((type: string) => guide.types[type].meaning).join(" ") : it.complete ? "Your six scores are close together. That is normal at this age. Try new activities, then answer again." : `${it.answered} of ${it.total} questions answered. Finish them to see your shape and matching careers.`;
    this.t(doc, note, L, cy + 88, { size: 8.5, width: HALF, height: 23, gap: 0.5 });
  }
  /** Each result on KNEC's own eight-level scale, so strengths are seen and not decoded. */
  private levels(doc: Doc, results: any[], x: number, y: number) {
    const from = x + 114, step = 12.4, rowH = 17.8, left = from - step / 2;
    ["Below", "", "", "Exceeding"].forEach((_, band) => { if (band % 2) doc.rect(left + band * step * 2, y + 13, step * 2, JUNIOR.length * rowH).fill("#f3f6f4"); });
    ["BE", "AE", "ME", "EE"].forEach((name, band) => this.t(doc, name, left + band * step * 2, y, { font: "S", size: 8, color: MUTED, width: step * 2, align: "center" }));
    JUNIOR.forEach((area, i) => {
      const mid = y + 13 + i * rowH + rowH / 2, entry = results.find((r: any) => r.subject === area), points = entry ? resultPoints(entry) : null;
      if (i) this.rule(doc, x, mid - rowH / 2, HALF, GRID);
      this.icon(doc, ICONS.area[area], x, mid - 6, 12, entry ? MOSS : "#a3aea8"); this.t(doc, SHORT[area] ?? area, x + 18, mid - 6, { size: 9, color: entry ? INK : MUTED, width: 86 });
      if (points) { const dot = from + (points - 1) * step; doc.moveTo(left, mid).lineTo(dot, mid).lineWidth(1.4).strokeColor(MOSS).stroke(); doc.circle(dot, mid, 3.8).fill(MOSS); }
      this.t(doc, entry ? entry.performance_level ?? `${entry.percentage}%` : "not added", x + HALF - 40, mid - 6, { font: entry ? "B" : "R", size: entry ? 9 : 7.5, color: entry ? INK : MUTED, width: 40, align: "right" });
    });
    this.t(doc, "BE below, AE approaching, ME meeting, EE exceeding expectation.", x, y + 19 + JUNIOR.length * rowH, { size: 8, color: MUTED, width: HALF });
  }
  private shortlist(doc: Doc, picks: any[], chosen: boolean, y: number) {
    this.section(doc, chosen ? "Your shortlist" : "Three combinations to discuss", chosen ? "Chosen by you, in order" : picks.length ? "Suggested from your answers so far" : "", L, y, W);
    if (!picks.length) { this.t(doc, "Nothing to show yet. Finish the interest questions, add your results or choose careers, then download this report again.", L, y + 34, { size: 9.5, width: 380, height: 40 }); return; }
    const side = 84, cw = (W - side) / 3, head = y + 32, pad = 11, rows = [0, 1, 2].map((n) => head + 92 + n * 20);
    if (chosen) doc.rect(L + side, head - 2, cw, 154).fill(TINT);
    const size = this.fit(doc, picks.flatMap((c) => c.subjects.map(SUBJECT)), cw - pad - 26, 12, 8);
    picks.forEach((c, i) => {
      const x = L + side + i * cw + pad, w = cw - pad - 6;
      this.t(doc, chosen ? ["First choice", "Second choice", "Third choice"][i] : `Option ${i + 1}`, x, head + 5, { font: "S", size: 8, color: i === 0 && chosen ? MOSS : MUTED, width: w });
      c.subjects.slice(0, 3).forEach((subject: string, n: number) => {
        const mid = head + 27 + n * 17.5; this.badge(doc, ICONS.subject[subject], x + 7.5, mid, 7.5, i === 0 && chosen ? LIME : "#eaefec");
        this.t(doc, SUBJECT(subject), x + 20, mid - size * 0.63, { font: "B", size, color: INK, width: w - 18, height: 15 });
      });
      this.t(doc, c.code, x + w - 50, head + 4, { font: "B", size: 9, color: i === 0 && chosen ? MOSS : INK, width: 50, align: "right" });
      this.t(doc, c.track, x, head + 74, { size: 8.5, color: MUTED, width: w });
      doc.font("R").fontSize(9); const leads = c.opens.slice(0, 2).join(", "), towards = doc.widthOfString(leads) <= w ? leads : c.opens[0];
      const level = c.foundation.band ? String(BAND_LABEL[c.foundation.band]).replace(" expectation", "") : "No results yet";
      [c.fit ? FIT_LABEL[c.fit] : "Not measured", level, c.opens.length ? towards : "Ask a teacher"].forEach((value, n) => this.t(doc, value, x, rows[n] + 4.5, { font: n < 2 ? "S" : "R", size: 9, color: INK, width: w }));
    });
    ["Interest match", "Grade 9 results", "Leads towards"].forEach((label, n) => { this.rule(doc, L, rows[n], W); this.icon(doc, ["heart", "chart-column", "compass"][n], L, rows[n] + 4, 12, MOSS); this.t(doc, label, L + 17, rows[n] + 4.5, { size: 8.5, color: MUTED, width: side - 17 }); });
    this.rule(doc, L, rows[2] + 20, W);
  }
  private careers(doc: Doc, guide: any, first: any, y: number) {
    const mine = (c: any) => guide.saved.careers.includes(c.id), goals = guide.careers.filter(mine);
    const rest = guide.interests.clear ? guide.careers.filter((c: any) => !mine(c) && (c.fit === "BEST" || c.fit === "GREAT")) : [];
    const rows = [...goals, ...rest].slice(0, 6), covered = new Set<string>(first?.subjects ?? []);
    this.section(doc, "Careers to explore", rows.length && first ? `Subjects in bold are in ${first.code}` : "", L, y, W);
    if (!rows.length) { this.t(doc, "Choose up to three careers, or finish the interest questions, to fill this part.", L, y + 34, { size: 9.5, width: 380, height: 28 }); return; }
    const sx = L + 266, strength: Record<string, number> = { LOW: 1, GOOD: 2, GREAT: 3, BEST: 4 };
    rows.forEach((c, i) => {
      const at = y + 30 + i * 20; if (i) this.rule(doc, L, at, W);
      doc.font("S").fontSize(9.5); const name = Math.min(140, doc.widthOfString(c.name));
      this.badge(doc, ICONS.career[c.id], L + 8, at + 10, 8, mine(c) ? LIME : "#eaefec"); this.t(doc, c.name, L + 23, at + 4.5, { font: "S", size: 9.5, color: INK, width: 140 });
      if (mine(c) && name < 84) this.t(doc, "your choice", L + name + 29, at + 5.5, { size: 8, color: MOSS, width: 50 });
      [1, 2, 3, 4].forEach((n) => doc.rect(L + 172 + (n - 1) * 6, at + 13.5 - n * 2, 4, n * 2).fill(n <= (strength[c.fit] ?? 0) ? MOSS : GRID));
      this.t(doc, c.fit ? FIT_LABEL[c.fit] : "Not measured", L + 202, at + 5, { size: 9, width: 62 });
      // Subjects the first choice covers come first, in bold; what does not fit is counted, never cut mid-word.
      const names = [...c.subjects].sort((a: string, b: string) => Number(covered.has(b)) - Number(covered.has(a)));
      let x = sx, shown = 0;
      for (const subject of names) {
        const last = shown === names.length - 1, text = last ? subject : `${subject}, `, font = covered.has(subject) ? "S" : "R"; doc.font(font).fontSize(9);
        const w = doc.widthOfString(text); if (x + w > R - (last ? 0 : 38)) break;
        this.t(doc, text, x, at + 5, { font, size: 9, color: covered.has(subject) ? INK : MUTED, width: w + 4 }); x += w; shown++;
      }
      if (shown < names.length) this.t(doc, `+${names.length - shown} more`, x, at + 5, { size: 9, color: MUTED, width: 38 });
    });
  }

  // ---------------------------------------------------------------- page two
  private plan(doc: Doc, guide: any) {
    this.t(doc, "Your plan", L, 73, { font: "B", size: 28, color: INK, width: 250, height: 36 });
    this.t(doc, "Take this page to each school you visit, then talk it through at home.", L + 146, 77, { size: 10.5, color: INK, width: 190, height: 30, gap: 1 });
    this.schools(doc, guide, 134);
    const y = 358, rowH = 26.5, at = (i: number) => y + 46 + i * rowH;
    this.section(doc, "Ask each school", "", L, y, HALF); this.section(doc, "Your next steps", "", C2, y, HALF);
    const words = (text: string, x: number, mid: number, w: number) => { doc.font("R").fontSize(8.8); const two = doc.widthOfString(text) > w; this.t(doc, text, x, mid - (two ? 11.5 : 6), { size: 8.8, color: INK, width: w, height: two ? 25 : 12, gap: -0.6 }); };
    // Questions sit on a tear-off style panel with a box to tick at the school gate.
    doc.roundedRect(L, y + 31, HALF, SCHOOL_QUESTIONS.length * 31.8, 6).fill(TINT);
    SCHOOL_QUESTIONS.forEach((text, i) => { const mid = y + 47 + i * 31.8; if (i) this.rule(doc, L + 12, mid - 16, HALF - 24, "#dbe6bd"); this.badge(doc, QUESTION_ICONS[i], L + 20, mid, 9.5, LIME); words(text, L + 38, mid, HALF - 68); this.tick(doc, L + HALF - 22, mid - 5, false); });
    // Next steps run in order, so they are drawn as a route; a finished stop is filled.
    doc.moveTo(C2 + 10, at(0)).lineTo(C2 + 10, at(NEXT_STEPS.length - 1)).lineWidth(1.8).strokeColor("#8fa399").stroke();
    NEXT_STEPS.forEach((text, i) => {
      const on = guide.saved.steps_done.includes(i), mid = at(i);
      doc.circle(C2 + 10, mid, 11).fill("#ffffff"); this.badge(doc, STEP_ICONS[i], C2 + 10, mid, 10, on ? LIME : "#eaefec"); words(text, C2 + 29, mid, HALF - 50); this.tick(doc, R - 10, mid - 5, on);
    });

    const f = 568; this.section(doc, "Family conversation", "Parents guide best by listening first", L, f, W);
    ([["What our family hopes for", guide.saved.family_hopes, L, "house", TINT, "#cddba6"], ["Questions we still have", guide.saved.family_questions, C2, "message-circle-question", "#f0f4f1", "#c9d2cd"]] as const).forEach(([label, value, x, icon, fill, line]) => {
      doc.roundedRect(x, f + 28, HALF, 79, 8).fill(fill); doc.moveTo(x + 18, f + 106).lineTo(x + 18, f + 115).lineTo(x + 30, f + 106).fill(fill);
      this.icon(doc, icon, x + 11, f + 34, 12, MOSS); this.t(doc, label, x + 28, f + 34.5, { font: "S", size: 9, color: INK, width: HALF - 40 });
      // Ruled for handwriting; a short answer sits on the lines, a long one is set closer so more of it is kept.
      const said = this.line(value ?? ""), w = HALF - 22, long = doc.font("R").fontSize(9).heightOfString(said, { width: w }) > 36;
      if (!long) [0, 1, 2].forEach((n) => this.rule(doc, x + 11, f + 64 + n * 16, w, line));
      if (said) this.t(doc, said, x + 11, long ? f + 50 : f + 52, long ? { size: 7.2, color: INK, width: w, height: 57 } : { size: 9, color: INK, width: w, height: 44, gap: 4.28 });
    });
    const review = guide.saved.review_date ? new Date(`${guide.saved.review_date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";
    const sw = (W - 54) / 4; ["Learner", "Parent or guardian", "Teacher", "We will talk again on"].forEach((who, i) => { const x = L + i * (sw + 18); this.rule(doc, x, 703, sw, "#8b9a93", 0.7); this.icon(doc, i === 3 ? "calendar" : "pen-line", x, 707, 9, MUTED); this.t(doc, who, x + 13, 706.5, { size: 8, color: MUTED, width: sw - 13 }); if (i === 3 && review) this.t(doc, review, x, 689, { font: "S", size: 9.5, color: INK, width: sw }); });
    this.method(doc, 724);
  }
  private schools(doc: Doc, guide: any, y: number) {
    this.section(doc, "Your eight schools", "The 2026 rule. Check it again before you select.", L, y, W);
    const cols = { school: L + 124, code: L + 356, ok: L + 424 }, rowH = 20, top = y + 46;
    this.t(doc, "School", cols.school, y + 32, { size: 8, color: MUTED, width: 200 }); this.t(doc, "Combination", cols.code, y + 32, { size: 8, color: MUTED, width: 62 }); this.t(doc, "School confirms it", cols.ok, y + 32, { size: 8, color: MUTED, width: R - cols.ok });
    let slot = 0;
    CLUSTERS.forEach((cluster) => {
      const start = top + slot * rowH; this.rule(doc, L, start, W, "#8b9a93", 0.7);
      this.hex(doc, L + 10, start + 10.2, 9.6).fill(INK); this.t(doc, cluster.name, L, start + 5.2, { font: "B", size: 8, color: LIME, width: 20, align: "center" });
      this.t(doc, cluster.was.charAt(0).toUpperCase() + cluster.was.slice(1), L + 29, start + 4.5, { size: 9, color: INK, width: 88 });
      if (cluster.choices > 1) this.t(doc, `choose ${cluster.choices}`, L + 29, start + 16, { size: 8, color: MUTED, width: 90 });
      for (let n = 0; n < cluster.choices; n++, slot++) {
        const at = top + slot * rowH, s = guide.saved.schools.find((v: any) => v.slot === slot); if (n) this.rule(doc, cols.school, at, R - cols.school);
        const school = s?.school_id ? schoolDetail(s.school_id) : null;
        if (s?.name) this.t(doc, this.line(s.name), cols.school, at + (school ? 1.1 : 4.5), { font: "S", size: school ? 9.2 : 10, color: INK, width: 222 });
        if (school) this.t(doc, [[school.sub_county, `${school.county} County`].filter(Boolean).join(", "), school.gender, school.boarding].filter(Boolean).join(" · "), cols.school, at + 11.3, { size: 6.6, color: MUTED, width: 222 });
        if (s?.code) {
          const listed = school?.offered.some((o) => o.code === s.code);
          this.t(doc, s.code, cols.code, at + (school?.offered.length ? 1.1 : 4.5), { font: "B", size: school?.offered.length ? 9.2 : 10, color: MOSS, width: 60 });
          if (school?.offered.length) this.t(doc, listed ? "on its 2026 list" : "not on its 2026 list", cols.code, at + 11.3, { size: 6.6, color: listed ? MUTED : INK, width: 66 });
        }
        this.tick(doc, cols.ok, at + 6, Boolean(s?.confirmed));
      }
    });
    this.rule(doc, L, top + slot * rowH, W, "#8b9a93", 0.7);
  }
  private method(doc: Doc, y: number) {
    this.rule(doc, L, y, W, INK, 1); this.t(doc, "How this report works", L, y + 6, { font: "B", size: 9, color: INK });
    const left = "Interests come from the O*NET® Interest Profiler Short Form, used word for word. Your six scores are correlated with each occupation's published scores: .729 or more is a best fit, .608 or more a great fit. A combination's match averages its three closest careers. The links between subjects and careers are ours. Placement also depends on KJSEA (60%), school-based assessment (20%), KPSEA (20%), your choices and space.";
    const right = "Interests are linked with doing well and staying on (Nye and others, 2012, 60 studies), but they can change, and these questions have not yet been tested with Kenyan learners. Use them to open a conversation, never to close a door. Includes O*NET Career Exploration Tools (CC BY-ND 4.0) and O*NET 31.1 Database (CC BY 4.0), U.S. Department of Labor, Employment and Training Administration. O*NET® is a trademark of USDOL/ETA, which has not reviewed this report.";
    this.t(doc, left, L, y + 20, { size: 7.1, width: HALF, height: 66 }); this.t(doc, right, C2, y + 20, { size: 7.1, width: HALF, height: 66 });
  }
}
