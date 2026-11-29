import { Injectable } from "@nestjs/common";
import PDFDocument from "pdfkit";

const INK = "#10251f";
const PAPER = "#f8f8f4";
const LIME = "#b5e61d";
const MOSS = "#668000";
const MUTED = "#52635e";

@Injectable()
export class CareerDecisionBriefService {
  async render(input: { student: { name: string; grade: string | null }; guide: any; profile: any }): Promise<Buffer> {
    const doc = new PDFDocument({ size: "A4", margin: 44, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));
    const scores = Array.isArray(input.guide.scores) ? input.guide.scores : [];
    const matches = (Array.isArray(input.guide.matches) ? input.guide.matches : []).slice(0, 3);

    this.cover(doc, input.student, input.profile, scores.length);
    this.section(doc, "01  Decision frame", "A good pathway decision is built through dialogue, evidence and exploration - not a single score or a one-time verdict.");
    this.twoColumn(doc, "Learner voice", [["Interests", this.listOrEmpty(input.profile.learner_interests, "Add activities or subjects the learner enjoys.")], ["Aspiration", input.profile.learner_aspiration || "A career area to explore has not been recorded yet."], ["Confidence and support", input.profile.learner_confidence || "Add where the learner feels confident and where support would help."]], "Family perspective", [["Hopes", input.profile.family_hopes || "Add what the family hopes this next stage will make possible."], ["Questions for school", input.profile.family_questions || "Use this space for questions about availability, support and next steps."], ["Support to plan", this.listOrEmpty(input.profile.support_needs, "No support needs recorded yet.")]]);
    this.section(doc, "02  Evidence snapshot", "Recorded Grade 9 evidence is a starting point. Missing evidence is shown honestly so the school meeting can improve the picture.");
    this.evidenceTable(doc, scores, input.guide.score_source);
    this.note(doc, "Evidence boundary", "These are self-reported, saved KJSEA, or confirmed report-card indicators. They do not certify entry, placement, or subject availability.");
    this.section(doc, "03  CBC options to discuss", "These are source-reviewed CBC subject-combination codes. They are conversation options, not automatic recommendations.");
    if (matches.length) matches.forEach((match: any, index: number) => this.optionCard(doc, match, index + 1, input.guide.choice?.combination_id === match.id));
    else this.note(doc, "No options yet", "Record learner interests and Grade 9 results, then return to generate options for discussion.");

    doc.addPage();
    this.section(doc, "04  Four-week exploration plan", "Confidence grows through real exposure. Agree on small actions before making a final pathway selection.");
    const actions = Array.isArray(input.profile.exploration_actions) && input.profile.exploration_actions.length ? input.profile.exploration_actions : ["Ask a subject teacher what strong preparation looks like in Grade 10.", "Speak with one person working in a career area the learner wants to explore.", "Try one short project, club, lab or reading task connected to the shortlisted pathway."];
    actions.slice(0, 4).forEach((action: string, index: number) => this.actionRow(doc, index + 1, action));
    this.section(doc, "05  School conversation record", "Bring this page to a teacher, career adviser or Grade 9 pathway session. Capture advice, then review the decision together.");
    this.lineField(doc, "Teacher or adviser observations");
    this.lineField(doc, "Subjects available at this school and any entry guidance to verify");
    this.lineField(doc, "Support or preparation agreed before Grade 10");
    const review = input.profile.review_date ? new Date(`${input.profile.review_date}T00:00:00Z`).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" }) : "Set a review date together";
    doc.roundedRect(44, doc.y + 8, 507, 48, 8).fill("#edf4df");
    doc.fillColor(MOSS).font("Helvetica-Bold").fontSize(9).text("NEXT REVIEW", 58, doc.y + 20);
    doc.fillColor(INK).font("Helvetica-Bold").fontSize(12).text(review, 58, doc.y + 33);
    doc.y += 68;
    doc.font("Helvetica").fontSize(9).fillColor(MUTED).text("Learner signature: ____________________     Parent/guardian: ____________________     Teacher/adviser: ____________________");
    this.footer(doc);
    doc.end();
    return done;
  }

  private cover(doc: PDFKit.PDFDocument, student: any, profile: any, evidenceCount: number) {
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(PAPER); doc.rect(0, 0, doc.page.width, 212).fill(INK);
    doc.circle(505, 56, 104).fillOpacity(.13).fill(LIME).fillOpacity(1); doc.circle(505, 56, 72).lineWidth(1).strokeColor("#d7f48b").strokeOpacity(.6).stroke(); doc.strokeOpacity(1);
    doc.roundedRect(44, 38, 34, 34, 9).fill(LIME); doc.fillColor(INK).font("Helvetica-Bold").fontSize(14).text("AH", 51, 48);
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(15).text("Assignment Hub", 88, 42); doc.fillColor("#cfe1d7").font("Helvetica").fontSize(8.5).text("CBC PATHWAY READINESS ASSESSMENT", 88, 62);
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(28).text("Grade 10\nDecision Brief", 44, 100, { lineGap: 2 }); doc.fillColor("#dce8e3").font("Helvetica").fontSize(10).text("A structured conversation record for learner, family and school.", 44, 172);
    doc.roundedRect(44, 236, 507, 110, 12).fillAndStroke("#ffffff", "#dce5df"); doc.fillColor(MOSS).font("Helvetica-Bold").fontSize(9).text("LEARNER", 62, 258); doc.fillColor(INK).font("Helvetica-Bold").fontSize(19).text(student.name, 62, 275); doc.fillColor(MUTED).font("Helvetica").fontSize(10).text(`${student.grade ?? "Grade 9"}  |  Prepared ${new Date().toLocaleDateString("en-KE", { year: "numeric", month: "long", day: "numeric" })}`, 62, 304);
    [["Evidence", evidenceCount ? `${evidenceCount} subjects` : "To be added"], ["Status", String(profile.decision_status ?? "EXPLORING").replace(/_/g, " ")], ["Review", profile.review_date || "Not set"]].forEach(([label, value], index) => { const x = 62 + index * 151; doc.fillColor("#7a8983").font("Helvetica-Bold").fontSize(8).text(label.toUpperCase(), x, 370); doc.fillColor(INK).font("Helvetica-Bold").fontSize(11).text(value, x, 385); }); doc.y = 434;
  }
  private section(doc: PDFKit.PDFDocument, eyebrow: string, title: string) { if (doc.y > 690) doc.addPage(); doc.fillColor(MOSS).font("Helvetica-Bold").fontSize(8.5).text(eyebrow.toUpperCase(), 44, doc.y, { characterSpacing: 1.3 }); doc.moveDown(.45).fillColor(INK).font("Helvetica-Bold").fontSize(14).text(title, { lineGap: 3 }); doc.moveDown(.75); }
  private twoColumn(doc: PDFKit.PDFDocument, leftTitle: string, left: string[][], rightTitle: string, right: string[][]) { const top = doc.y, width = 245, height = 158; [[44, leftTitle, left], [306, rightTitle, right]].forEach(([x, title, rows]: any) => { doc.roundedRect(x, top, width, height, 10).fillAndStroke("#ffffff", "#dce5df"); doc.fillColor(INK).font("Helvetica-Bold").fontSize(11).text(title, x + 15, top + 15); let y = top + 38; rows.forEach(([label, value]: string[]) => { doc.fillColor(MOSS).font("Helvetica-Bold").fontSize(7.5).text(label.toUpperCase(), x + 15, y); doc.fillColor(MUTED).font("Helvetica").fontSize(8.5).text(value, x + 15, y + 11, { width: width - 30, height: 29, ellipsis: true }); y += 37; }); }); doc.y = top + height + 20; }
  private evidenceTable(doc: PDFKit.PDFDocument, scores: any[], source: string) { const top = doc.y; doc.roundedRect(44, top, 507, 30, 8).fill(INK); doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(8.5).text("SUBJECT", 58, top + 11); doc.text("RECORDED INDICATOR", 370, top + 11); if (!scores.length) { doc.fillColor(MUTED).font("Helvetica").fontSize(10).text("No results recorded yet. Add Grade 9 report or KJSEA indicators before finalising this brief.", 58, top + 48); doc.y = top + 76; return; } scores.slice(0, 10).forEach((score, index) => { const y = top + 30 + index * 23; if (index % 2 === 0) doc.rect(44, y, 507, 23).fill("#ffffff"); doc.fillColor(INK).font("Helvetica").fontSize(9).text(score.subject, 58, y + 7); doc.fillColor(MUTED).text(typeof score.percentage === "number" ? `${score.percentage}%` : score.performance_level ?? "Recorded", 370, y + 7); }); doc.y = top + 30 + Math.min(scores.length, 10) * 23 + 12; doc.fillColor(MUTED).font("Helvetica").fontSize(8).text(`Source: ${String(source ?? "not recorded").replace(/_/g, " ")}.`, 44, doc.y); doc.moveDown(.7); }
  private optionCard(doc: PDFKit.PDFDocument, option: any, index: number, selected: boolean) { if (doc.y > 660) doc.addPage(); const top = doc.y; doc.roundedRect(44, top, 507, 82, 10).fillAndStroke(selected ? "#eef7d9" : "#ffffff", selected ? "#8eb441" : "#dce5df"); doc.roundedRect(58, top + 14, 56, 22, 11).fill(selected ? MOSS : INK); doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(8).text(selected ? "SHORTLIST" : `OPTION ${index}`, 68, top + 21); doc.fillColor(INK).font("Helvetica-Bold").fontSize(11).text(`${option.code}  |  ${option.pathway}`, 130, top + 16); doc.fillColor(MUTED).font("Helvetica").fontSize(8.8).text(option.track, 130, top + 31); doc.fillColor(INK).font("Helvetica").fontSize(8.8).text((option.subjects ?? []).join("  •  "), 58, top + 51, { width: 450 }); if (option.careers?.length) doc.fillColor(MUTED).fontSize(8).text(`Career areas to research: ${option.careers.join(", ")}`, 58, top + 66, { width: 450 }); doc.y = top + 94; }
  private actionRow(doc: PDFKit.PDFDocument, number: number, action: string) { const y = doc.y; doc.circle(60, y + 14, 11).fill(LIME); doc.fillColor(INK).font("Helvetica-Bold").fontSize(9).text(String(number), 57, y + 10); doc.roundedRect(82, y, 469, 30, 8).fillAndStroke("#ffffff", "#dce5df"); doc.fillColor(INK).font("Helvetica").fontSize(9).text(action, 95, y + 10, { width: 435 }); doc.y = y + 40; }
  private lineField(doc: PDFKit.PDFDocument, label: string) { doc.fillColor(INK).font("Helvetica-Bold").fontSize(9.5).text(label); const top = doc.y + 5; doc.roundedRect(44, top, 507, 47, 7).strokeColor("#cbd7d1").stroke(); doc.y = top + 59; }
  private note(doc: PDFKit.PDFDocument, title: string, text: string) { const y = doc.y; doc.roundedRect(44, y, 507, 42, 8).fill("#eff3f1"); doc.fillColor(MOSS).font("Helvetica-Bold").fontSize(8.5).text(title.toUpperCase(), 58, y + 10); doc.fillColor(MUTED).font("Helvetica").fontSize(8.5).text(text, 160, y + 10, { width: 375 }); doc.y = y + 54; }
  private listOrEmpty(values: string[], empty: string) { return Array.isArray(values) && values.length ? values.join(", ") : empty; }
  private footer(doc: PDFKit.PDFDocument) { const pages = doc.bufferedPageRange(); for (let i = pages.start; i < pages.start + pages.count; i++) { doc.switchToPage(i); doc.font("Helvetica").fontSize(7.5).fillColor(MUTED).text("Assignment Hub Kenya  |  Evidence-led decision support, not a placement decision", 44, doc.page.height - 34); doc.text(`Page ${i + 1} of ${pages.count}`, 44, doc.page.height - 34, { align: "right" }); } }
}
