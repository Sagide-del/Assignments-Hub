import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import puppeteer from "puppeteer-core";
import chromium from "@sparticuz/chromium";
import * as Handlebars from "handlebars";
import { readFile } from "fs/promises";
import { join } from "path";
import { documentCss, PATTERN, sheetAccent } from "./sheet-theme";
import { validateWeeks } from "../teacher/sow.service";
@Injectable()
export class PdfService {
  private busy = false;
  constructor(private readonly config: ConfigService) {}
  async sowHtml(scheme: any, teacher: any) {
    const weeks = validateWeeks(scheme.weeks_json, null).map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [
          k,
          Array.isArray(v) ? v.join("\n") : v,
        ]),
      ),
    );
    return this.html("scheme-of-work", {
      ...scheme,
      weeks,
      teacher_name: teacher.name,
      school_name: teacher.school?.name ?? "",
      document_title: `Scheme of Work · ${scheme.subject}`,
    });
  }
  async tpadHtml(portfolio: any, teacher: any, school: any) {
    return this.html("tpad-portfolio", {
      ...portfolio,
      evidence: {
        checklist: [],
        documents: [],
        evidence_scope:
          "Legacy evidence snapshot. Generate a new portfolio to include editable documents.",
        ...portfolio.evidence_json,
      },
      teacher_name: teacher.name,
      school_name: school?.name ?? "",
      document_title: "TPAD Portfolio",
    });
  }
  private async html(
    name: "scheme-of-work" | "tpad-portfolio" | "teacher-document" | "personal-document",
    data: any,
  ) {
    const template = await readFile(
      join(__dirname, "templates", name + ".hbs"),
      "utf8",
    );
    const logo = await readFile(
      join(__dirname, "../study-hub/assets/assignment-hub.png"),
    );
    return Handlebars.compile(template, { strict: true })({
      ...data,
      document_title: data.document_title || data.title || "Teacher document",
      school_name: data.school_name || "",
      content_html: data.content_html || "",
      name_line: !!data.name_line,
      theme_css: documentCss(sheetAccent(data.subject || data.title)),
      pattern: PATTERN,
      brand: "data:image/png;base64," + logo.toString("base64"),
    });
  }
  async generateSoWPdf(scheme: any, teacher: any) {
    return this.render(await this.sowHtml(scheme, teacher), true);
  }
  async generateTPADPdf(portfolio: any, teacher: any, school: any) {
    return this.render(await this.tpadHtml(portfolio, teacher, school), false);
  }
  teacherDocumentHtml(data: any) {
    return this.html("teacher-document", data);
  }
  async generateTeacherDocument(data: any, landscape = false) {
    return this.render(await this.html("teacher-document", data), landscape);
  }
  /** A person's own letter or CV: no platform name, type label or footer. */
  personalDocumentHtml(data: { title: string; content_html: string }) {
    return this.html("personal-document", data);
  }
  async generatePersonalDocument(data: { title: string; content_html: string }) {
    return this.render(await this.personalDocumentHtml(data), false, false);
  }
  private async render(html: string, landscape: boolean, footer = true) {
    if (this.busy)
      throw new ServiceUnavailableException(
        "A teacher PDF is rendering. Retry shortly.",
      );
    this.busy = true;
    let browser;
    try {
      browser = await puppeteer.launch({
        executablePath:
          this.config.get<string>("TEACHER_PDF_CHROMIUM_EXECUTABLE") ||
          (await chromium.executablePath()),
        args: chromium.args,
        headless: true,
        timeout: 30000,
      });
      const page = await browser.newPage();
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on("request", (r) =>
        r.url().startsWith("data:") ? r.continue() : r.abort(),
      );
      await page.setContent(html, { waitUntil: "load", timeout: 30000 });
      return Buffer.from(
        await page.pdf({
          format: "A4",
          landscape,
          margin: { top: "14mm", bottom: "18mm", left: "12mm", right: "12mm" },
          printBackground: true,
          displayHeaderFooter: footer,
          headerTemplate: "<span></span>",
          footerTemplate:
            '<div style="font:8px Arial;width:100%;text-align:center;color:#475569"><b style="color:#101820">Assignment Hub</b> · assignmenthub.co.ke · Page <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
          timeout: 30000,
        }),
      );
    } finally {
      if (browser) await browser.close().catch(() => {});
      this.busy = false;
    }
  }
}
