const safe = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export interface SheetItem { question: string; lines?: number; svg?: string; answer: string[] }
/** Prints a branded worksheet, with the worked answers on their own page. It uses the browser's print window, which can also save a PDF. */
export function printSheet(d: { title: string; meta: string; colour: string; tint: string; intro: string; columns?: 2; items: SheetItem[] }) {
  const frame = document.createElement("iframe"), c = d.colour;
  frame.setAttribute("aria-hidden", "true"); frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0";
  // The logo file has wide white margins, so only its middle is shown.
  const head = (t: string, tag: string) => `<header><div class="top"><span class="logo"><img src="${location.origin}/logo.png" alt="Assignment Hub"></span><b>${tag}</b></div><div class="band"><h1>${safe(t)}</h1><p>${safe(d.meta)}</p></div></header>`;
  const list = (body: (q: SheetItem) => string, kind: string) => `<div class="list ${kind}">${d.items.map((q, i) => `<div class="item"><span class="n">${i + 1}</span><div class="body">${body(q)}</div></div>`).join("")}</div>`;
  frame.srcdoc = `<!doctype html><html lang="en"><title>${safe(d.title)}</title><style>@page{size:A4;margin:12mm 14mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:11pt/1.5 "Open Sans",system-ui,sans-serif;color:#101820;margin:0}
.top{display:flex;justify-content:space-between;align-items:center;padding-bottom:3mm}.logo{display:block;width:60mm;height:13mm;overflow:hidden;position:relative}.logo img{position:absolute;width:58mm;left:-3mm;top:50%;transform:translateY(-50%)}.top b{font-size:9.5pt;color:${c}}.band{background:${c};color:#fff;padding:4.5mm 6mm;border-radius:3mm}h1{font-size:19pt;line-height:1.2;margin:0}.band p{margin:1mm 0 0;font-size:10pt}
.who{display:flex;gap:8mm;margin:6mm 0 4mm;font-size:10pt;color:#475569}.who span{flex:1;border-bottom:.3mm solid #94a3b8;padding-bottom:1mm}.who span+span{flex:.5}.intro{margin:0;background:${d.tint};border-radius:2mm;padding:3mm 4mm;font-size:10.5pt}
.list{margin-top:5mm}.item{display:flex;gap:4mm;padding:3.5mm 0;border-bottom:.25mm solid #e2e8f0;break-inside:avoid}.n{flex:0 0 8mm;height:8mm;border-radius:50%;background:${c};color:#fff;font-weight:700;text-align:center;line-height:8mm;font-size:10.5pt}.body{flex:1 1 0;min-width:0}.body p{margin:.8mm 0 0;font-weight:600}.l{border-bottom:.25mm solid #b6c2cf;height:8mm}.two{display:grid;grid-template-columns:1fr 1fr;column-gap:10mm}.body ol{margin:.8mm 0 0;padding-left:5mm}.body ol p,.answers .body p{font-weight:400}
.answers{break-before:page}footer{margin-top:6mm;font-size:8.5pt;color:#64748b}svg{max-width:100%;height:auto;margin-top:2.5mm;display:block}</style>
${head(d.title, "Worksheet")}<div class="who"><span>Name</span><span>Date</span></div><p class="intro">${safe(d.intro)}</p>${list((q) => `<p>${safe(q.question)}</p>${q.svg ?? ""}${'<div class="l"></div>'.repeat(q.lines ?? 0)}`, d.columns ? "two" : "")}
<section class="answers">${head(d.title, "Worked answers")}${list((q) => (q.answer.length === 1 ? `<p>${safe(q.answer[0])}</p>` : `<ol>${q.answer.map((a) => `<li>${safe(a)}</li>`).join("")}</ol>`), d.columns ? "two" : "")}<footer>Original practice by Assignment Hub, assignmenthub.co.ke. Not a KNEC or KICD publication.</footer></section></html>`;
  frame.onload = () => { frame.contentWindow!.focus(); frame.contentWindow!.print(); window.setTimeout(() => frame.remove(), 60_000); };
  document.body.append(frame);
}
