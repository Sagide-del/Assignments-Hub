import { Injectable } from "@nestjs/common";
import { existsSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { BAND_LABEL, FIT_LABEL, NEXT_STEPS, SCHOOL_QUESTIONS, SCHOOL_SLOTS } from "./guide.content";

const INK = "#10251f", BODY = "#33463f", MUTED = "#5b6b65", LINE = "#d5ddd8", WASH = "#f4f7f3", MOSS = "#4f6b00", LIME = "#b5e61d", TRACK = "#e6ece7";
const L = 36, W = 523, R = L + W;
type Doc = PDFKit.PDFDocument;
type Style = { size?: number; font?: "R" | "S" | "B"; color?: string; width?: number; height?: number; align?: "left" | "right" | "center"; gap?: number };
const JUNIOR = ["Mathematics", "English", "Kiswahili", "Integrated Science", "Pre-Technical Studies", "Agriculture and Nutrition", "Social Studies", "Creative Arts and Sports", "Religious Education"];
const SHORT: Record<string, string> = { "Integrated Science": "Int. Science", "Pre-Technical Studies": "Pre-Technical", "Agriculture and Nutrition": "Agriculture", "Creative Arts and Sports": "Creative Arts", "Religious Education": "Religious Ed." };

/**
 * A fixed two-page report. Every block has its own place and height and long
 * text is cut with an ellipsis, so no answer can push it onto a third page.
 */
@Injectable()
export class CareerDecisionBriefService {
  async render(guide: any): Promise<Buffer> {
    const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false, info: { Title: "Grade 10 Selection Report", Author: "Assignment Hub" } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    const done = new Promise<Buffer>((resolve, reject) => { doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject); });
    const asset = (name: string) => join(__dirname, "assets", name);
    doc.registerFont("R", asset("open-sans-regular.ttf")); doc.registerFont("S", asset("open-sans-semibold.ttf")); doc.registerFont("B", asset("open-sans-bold.ttf"));
    const logo = asset("assignment-hub-wordmark.png");
    const by = new Map<string, any>(guide.combinations.map((c: any) => [c.code, c]));
    const chosen = guide.saved.shortlist.length > 0;
    const picks = (chosen ? guide.saved.shortlist : guide.suggested).map((code: string) => by.get(code)).filter(Boolean).slice(0, 3);
    this.pageOne(doc, guide, picks, chosen, existsSync(logo) ? logo : null);
    this.pageTwo(doc, guide, picks, existsSync(logo) ? logo : null);
    doc.end();
    return done;
  }
  /** One text box that can never spill: fixed width, fixed height, ellipsis. */
  private t(doc: Doc, text: string, x: number, y: number, s: Style = {}) {
    const size = s.size ?? 8.5;
    doc.font(s.font ?? "R").fontSize(size).fillColor(s.color ?? BODY)
      .text(text, x, y, { width: s.width ?? W, height: s.height ?? size * 1.2, ellipsis: true, align: s.align ?? "left", lineGap: s.gap ?? 0 });
  }
  private header(doc: Doc, guide: any, logo: string | null, page: number, tall: boolean) {
    const h = tall ? 98 : 44;
    doc.rect(0, 0, doc.page.width, h).fill(INK); doc.rect(0, h, doc.page.width, 3).fill(LIME);
    const w = tall ? 124 : 96, lh = w * 0.26 + 8;
    doc.roundedRect(L, tall ? 13 : 6, w + 14, lh, 5).fill("#ffffff"); if (logo) doc.image(logo, L + 7, (tall ? 13 : 6) + 4, { width: w });
    const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" });
    if (tall) {
      this.t(doc, "Grade 10 Selection Report", L, 59, { font: "B", size: 20, color: "#ffffff", width: 310, height: 29 });
      this.t(doc, guide.student.name || "Learner", 350, 57, { font: "S", size: 12, color: "#ffffff", width: R - 350, align: "right", height: 16 });
      this.t(doc, `${guide.student.grade ?? "Grade 9"}  ·  ${date}`, 350, 75, { size: 8.5, color: "#c9d8d1", width: R - 350, align: "right" });
    } else this.t(doc, `${guide.student.name || "Learner"}  ·  ${date}`, 260, 16, { size: 8.5, color: "#c9d8d1", width: R - 260, align: "right" });
    doc.moveTo(L, 815).lineTo(R, 815).lineWidth(0.5).strokeColor(LINE).stroke();
    this.t(doc, "assignmenthub.co.ke  ·  A planning guide. It does not place a learner or promise a school.", L, 821, { size: 7, color: MUTED, width: 420 });
    this.t(doc, `Page ${page} of 2`, R - 80, 821, { size: 7, color: MUTED, width: 80, align: "right" });
  }
  private heading(doc: Doc, title: string, note: string, y: number) {
    this.t(doc, title, L, y, { font: "B", size: 12, color: INK, width: 250, height: 16 });
    if (note) this.t(doc, note, L + 200, y + 3.5, { size: 8, color: MUTED, width: W - 200, align: "right" });
    doc.moveTo(L, y + 19).lineTo(R, y + 19).lineWidth(0.75).strokeColor(INK).stroke();
  }
  private tick(doc: Doc, x: number, y: number, on: boolean, size = 9) {
    doc.roundedRect(x, y, size, size, 2).lineWidth(0.9).fillAndStroke(on ? LIME : "#ffffff", on ? MOSS : "#8b9a93");
    if (on) doc.moveTo(x + size * 0.22, y + size * 0.52).lineTo(x + size * 0.42, y + size * 0.74).lineTo(x + size * 0.8, y + size * 0.27).lineWidth(1.3).strokeColor(INK).stroke();
  }
  private pageOne(doc: Doc, guide: any, picks: any[], chosen: boolean, logo: string | null) {
    doc.addPage(); this.header(doc, guide, logo, 1, true);
    const it = guide.interests, types = guide.types;
    this.heading(doc, "What you enjoy", it.complete ? "Interest Profiler, 60 activities. Each bar is out of 40." : "", 114);
    if (it.complete) {
      it.order.forEach((type: string, i: number) => {
        const y = 143 + i * 18.5, score = it.scores[type];
        this.t(doc, types[type].plain, L, y, { font: i < 3 ? "B" : "R", size: 9, color: INK, width: 72 });
        doc.roundedRect(L + 76, y + 2, 150, 8, 3).fill(TRACK);
        if (score) doc.roundedRect(L + 76, y + 2, Math.max(4, (150 * score) / 40), 8, 3).fill(MOSS);
        this.t(doc, String(score), L + 232, y, { font: "S", size: 9, color: INK, width: 24 });
      });
      const x = 322, w = R - x;
      if (it.clear) it.order.slice(0, 3).forEach((type: string, i: number) => {
        const y = 143 + i * 37;
        this.t(doc, `${types[type].plain} (${types[type].name})`, x, y, { font: "B", size: 9.5, color: INK, width: w });
        this.t(doc, types[type].meaning, x, y + 13, { size: 8.5, width: w, height: 25 });
      });
      else { this.t(doc, "No clear pattern yet", x, 143, { font: "B", size: 9.5, color: INK, width: w }); this.t(doc, "Your six scores are close together, so this report does not match you to careers by interest. That is normal at this age. Try new activities, then answer again.", x, 157, { size: 8.5, width: w, height: 60 }); }
    } else this.empty(doc, `The interest questions are not finished (${it.answered} of ${it.total} answered). Finish them to see what you enjoy and the careers that match.`, 143, 105);

    this.heading(doc, "Careers to explore", "Interest match and the Grade 10 subjects linked to each career", 266);
    const goals = guide.careers.filter((c: any) => guide.saved.careers.includes(c.id));
    const list = [...goals, ...(it.clear ? guide.careers.filter((c: any) => !guide.saved.careers.includes(c.id) && (c.fit === "BEST" || c.fit === "GREAT")) : [])].slice(0, 6);
    if (list.length) list.forEach((c: any, i: number) => {
      const y = 292 + i * 18; if (i % 2 === 0) doc.rect(L, y - 3, W, 18).fill(WASH);
      if (guide.saved.careers.includes(c.id)) { doc.roundedRect(L + 5, y + 1.5, 8, 8, 4).fill(LIME); }
      this.t(doc, c.name, L + 18, y, { font: "S", size: 9, color: INK, width: 160 });
      this.t(doc, c.fit ? FIT_LABEL[c.fit] : "Not measured", L + 184, y, { size: 8.5, width: 62 });
      this.t(doc, c.subjects.join(", "), L + 250, y + 0.5, { size: 8, color: MUTED, width: W - 256 });
    });
    else this.empty(doc, "Choose up to three careers, or finish the interest questions, to fill this part.", 292, 100);
    if (goals.length) { doc.roundedRect(L + 5, 404.5, 8, 8, 4).fill(LIME); this.t(doc, "Chosen by the learner", L + 18, 402.5, { size: 7.5, color: MUTED, width: 200 }); }

    this.heading(doc, "Your Grade 9 results", guide.results.length ? "Entered by the learner" : "", 424);
    JUNIOR.forEach((area, i) => {
      const x = L + (i % 9) * (W / 9), cell = W / 9 - 5;
      const entry = guide.results.find((r: any) => r.subject === area), value = entry ? entry.performance_level ?? `${entry.percentage}%` : "–";
      doc.roundedRect(x, 451, cell, 40, 5).lineWidth(0.7).fillAndStroke(entry ? WASH : "#ffffff", LINE);
      this.t(doc, value, x, 456, { font: "B", size: 12, color: entry ? INK : "#9aa7a1", width: cell, align: "center", height: 16 });
      this.t(doc, SHORT[area] ?? area, x + 1, 475, { size: 6.5, color: MUTED, width: cell - 2, align: "center" });
    });

    this.heading(doc, chosen ? "Your shortlist" : "Three combinations to discuss", chosen ? "Chosen by the learner, first choice first" : "Suggestions from the answers so far", 510);
    if (!picks.length) this.empty(doc, "Answer the interest questions, add results or choose careers. Your combinations will appear here.", 538, 206);
    const gap = 11, cw = (W - gap * 2) / 3;
    picks.forEach((c: any, i: number) => {
      const x = L + i * (cw + gap), y = 538, inner = cw - 24;
      doc.roundedRect(x, y, cw, 206, 8).lineWidth(0.9).fillAndStroke("#ffffff", i === 0 && chosen ? MOSS : LINE);
      doc.roundedRect(x + 12, y + 12, 52, 18, 4).fill(INK); this.t(doc, c.code, x + 12, y + 14.5, { font: "B", size: 9.5, color: "#ffffff", width: 52, align: "center", height: 13 });
      if (chosen) this.t(doc, ["First choice", "Second choice", "Third choice"][i], x + 70, y + 15, { font: "S", size: 8, color: MOSS, width: inner - 58, align: "right" });
      c.subjects.forEach((s: string, n: number) => this.t(doc, s, x + 12, y + 38 + n * 14.5, { font: "B", size: 10, color: INK, width: inner, height: 14 }));
      this.t(doc, `${c.pathway}, ${c.track}`, x + 12, y + 84, { size: 8, color: MUTED, width: inner, height: 21 });
      const row = (label: string, value: string, at: number) => { doc.moveTo(x + 12, y + at).lineTo(x + cw - 12, y + at).lineWidth(0.5).strokeColor(LINE).stroke(); this.t(doc, label, x + 12, y + at + 4, { size: 7.5, color: MUTED, width: inner }); this.t(doc, value, x + 12, y + at + 14, { font: "S", size: 8.5, color: INK, width: inner, height: 12 }); };
      row("Interest match", c.fit ? FIT_LABEL[c.fit] : "Not measured yet", 110);
      row("Grade 9 results behind it", c.foundation.band ? BAND_LABEL[c.foundation.band] : "No results yet", 141);
      row("Careers it links to", c.opens.length ? c.opens.slice(0, 3).join(", ") : "Ask a teacher about careers", 172);
    });
    this.t(doc, "Codes follow the 2026 list. Confirm each one on the Ministry portal before selecting, because codes can change each year.", L, 754, { size: 8, color: MUTED, width: W });
    this.t(doc, "Results use the KNEC levels: EE1, EE2 exceeding; ME1, ME2 meeting; AE1, AE2 approaching; BE1, BE2 below expectation.", L, 767, { size: 8, color: MUTED, width: W });
    if (guide.saved.learner_aspiration) { this.t(doc, "In my own words:", L, 786, { font: "B", size: 8.5, color: INK, width: 80 }); this.t(doc, this.line(guide.saved.learner_aspiration), L + 80, 786, { size: 8.5, width: W - 80, height: 25 }); }
  }
  private pageTwo(doc: Doc, guide: any, picks: any[], logo: string | null) {
    doc.addPage(); this.header(doc, guide, logo, 2, false);
    this.heading(doc, "School plan", "2026 rule: 8 schools across four clusters", 62);
    const cols = [L + 6, L + 118, L + 352, L + 424], top = 86;
    ["Cluster", "School", "Code", "School says it teaches it"].forEach((h, i) => this.t(doc, h, cols[i], top, { font: "S", size: 7.5, color: MUTED, width: [108, 220, 66, 100][i] }));
    SCHOOL_SLOTS.forEach((slot, i) => {
      const y = top + 14 + i * 23, s = guide.saved.schools.find((x: any) => x.slot === i);
      if (i % 2 === 0) doc.rect(L, y, W, 23).fill(WASH);
      this.t(doc, slot.cluster, cols[0], y + 6, { font: "B", size: 9, color: INK, width: 20 }); this.t(doc, slot.was, cols[0] + 21, y + 7, { size: 7.5, color: MUTED, width: 88 });
      if (s?.name) this.t(doc, this.line(s.name), cols[1], y + 6, { size: 9, color: INK, width: 222 }); else doc.moveTo(cols[1], y + 18).lineTo(cols[1] + 220, y + 18).lineWidth(0.5).strokeColor("#aab6b0").stroke();
      if (s?.code) this.t(doc, s.code, cols[2], y + 6, { font: "S", size: 9, color: INK, width: 60 }); else doc.moveTo(cols[2], y + 18).lineTo(cols[2] + 56, y + 18).lineWidth(0.5).strokeColor("#aab6b0").stroke();
      this.tick(doc, cols[3], y + 7, Boolean(s?.confirmed));
    });
    this.t(doc, "Every public senior school offers STEM and at least one other pathway. It does not teach every combination, so ask by code.", L, 290, { size: 8, color: MUTED, width: W });

    const half = (W - 24) / 2, rx = L + half + 24;
    this.heading(doc, "Ask each school", "", 314); SCHOOL_QUESTIONS.forEach((q, i) => { this.tick(doc, L, 343 + i * 27, false); this.t(doc, q, L + 16, 341 + i * 27, { size: 8.5, width: half - 16, height: 25 }); });
    doc.rect(L + half, 312, 24 + half + 2, 24).fill("#ffffff"); this.t(doc, "My next steps", rx, 314, { font: "B", size: 12, color: INK, width: half, height: 16 }); doc.moveTo(rx, 333).lineTo(R, 333).lineWidth(0.75).strokeColor(INK).stroke();
    NEXT_STEPS.forEach((q, i) => { this.tick(doc, rx, 343 + i * 26.5, guide.saved.steps_done.includes(i)); this.t(doc, q, rx + 16, 341 + i * 26.5, { size: 8.5, width: half - 16, height: 25 }); });

    this.heading(doc, "Family conversation", "Parents guide best by listening first", 504);
    const box = (x: number, label: string, value: string, y: number, h: number) => { doc.roundedRect(x, y, half, h, 6).lineWidth(0.8).fillAndStroke("#ffffff", LINE); this.t(doc, label, x + 10, y + 7, { font: "S", size: 8, color: MUTED, width: half - 20 }); if (value) this.t(doc, this.line(value), x + 10, y + 20, { size: 8.5, color: INK, width: half - 20, height: h - 26 }); };
    box(L, "What our family hopes for", guide.saved.family_hopes, 532, 84); box(rx, "Questions we still have", guide.saved.family_questions, 532, 84);
    const review = guide.saved.review_date ? new Date(`${guide.saved.review_date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "____________________";
    ["Learner", "Parent or guardian", "Teacher"].forEach((who, i) => { const x = L + i * 131; doc.moveTo(x, 648).lineTo(x + 117, 648).lineWidth(0.6).strokeColor("#8b9a93").stroke(); this.t(doc, who, x, 651, { size: 7.5, color: MUTED, width: 117 }); });
    this.t(doc, "We will talk again on", 429, 634, { size: 7.5, color: MUTED, width: R - 429 }); this.t(doc, review, 429, 645, { font: "B", size: 9, color: INK, width: R - 429, height: 13 });

    doc.roundedRect(L, 676, W, 130, 8).fill(WASH);
    this.t(doc, "How this report works", L + 12, 685, { font: "B", size: 9.5, color: INK, width: 300, height: 13 });
    const notes = [
      "Interests: the O*NET® Interest Profiler Short Form, used word for word. Match: your six scores are correlated with each occupation's published scores. Best fit is .729 or more, great fit .608 or more (O*NET). The subject links are ours. A combination's match averages its three closest careers.",
      "Interests are linked with doing well and staying on in study and work (Nye, Su, Rounds and Drasgow, 2012, 60 studies). They can still change at your age. The questions were made and tested in the United States and have not yet been tested with Kenyan learners, so use the result to start a conversation, never to close a door.",
      "Combinations: 2026 list naming the Ministry's KEMIS portal as its source. Placement also depends on KJSEA (60%), school-based assessment (20%), KPSEA (20%), your choices and space in the school.",
      "This report includes information from the O*NET Career Exploration Tools (CC BY-ND 4.0) and O*NET 31.1 Database (CC BY 4.0) by the U.S. Department of Labor, Employment and Training Administration. O*NET® is a trademark of USDOL/ETA, which has not reviewed this report.",
    ];
    let y = 700; [21, 30, 21, 21].forEach((h, i) => { this.t(doc, notes[i], L + 12, y, { size: 7, color: BODY, width: W - 24, height: h }); y += h + 1; });
  }
  private empty(doc: Doc, text: string, y: number, h: number) {
    doc.roundedRect(L, y, W, h, 8).lineWidth(0.8).dash(3, { space: 3 }).strokeColor("#a9b6af").stroke().undash();
    this.t(doc, text, L + 60, y + h / 2 - 12, { size: 9, color: MUTED, width: W - 120, height: 26, align: "center" });
  }
  private line(text: string) { return String(text).replace(/\s+/g, " ").trim(); }
}
