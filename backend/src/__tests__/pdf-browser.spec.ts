import puppeteer from "puppeteer-core";
import { launchPdfBrowser } from "../pdf/browser";

// The packaged browser is a Linux program, like the server.
const onServer = process.platform === "linux" && process.arch === "x64" ? it : it.skip;

describe("PDF browser", () => {
  onServer("starts with its own libraries and fonts, and leaves the server's settings alone", async () => {
    const before = process.env.LD_LIBRARY_PATH;
    const launch = jest.spyOn(puppeteer, "launch");
    const browser = await launchPdfBrowser();
    try {
      const env = launch.mock.calls[0][0]!.env!;
      expect(env.LD_LIBRARY_PATH).toMatch(/al2023[\\/]lib/);
      expect(env.FONTCONFIG_PATH).toMatch(/fonts$/);
      expect(process.env.LD_LIBRARY_PATH).toBe(before);
      const page = await browser.newPage();
      await page.setContent("<h1>Worksheet</h1>");
      expect(Buffer.from(await page.pdf()).subarray(0, 4).toString()).toBe("%PDF");
    } finally {
      await browser.close();
      launch.mockRestore();
    }
  }, 60000);
});
