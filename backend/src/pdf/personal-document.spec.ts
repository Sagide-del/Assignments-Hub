import { ConfigService } from "@nestjs/config";
import { documentHtml } from "../workspace/document-html";
import { PdfService } from "./pdf.service";

describe("a person's own CV or letter", () => {
  const pdf = new PdfService(new ConfigService());
  it("is printed without the platform's name, and what was typed cannot run", async () => {
    const html = await pdf.personalDocumentHtml({ title: "CV: <b>Test</b>", content_html: documentHtml("# Test Person\n\n## Skills\n- Reading\n<script>alert(1)</script>") });
    expect(html).toContain("<h2>Test Person</h2>");
    expect(html).toContain("<li>Reading</li>");
    expect(html).not.toMatch(/<script|<b>Test|Assignment Hub|workspace/i);
  });
});
