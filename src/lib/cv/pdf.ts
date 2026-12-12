import { chromium } from "playwright";
import { renderCvHtml, type CvDocument } from "./document.ts";

export interface CvPdfRenderer {
  render(document: CvDocument): Promise<Uint8Array>;
}

export const chromiumCvRenderer: CvPdfRenderer = {
  async render(data) {
    const html = await renderCvHtml(data);
    const browser = await chromium.launch({ headless: true });
    try {
      const context = await browser.newContext({
        javaScriptEnabled: false,
        serviceWorkers: "block",
      });
      await context.route("**/*", (route) => route.abort());
      const page = await context.newPage();
      await page.setContent(html, { waitUntil: "load" });
      await page.evaluate(async () => {
        await Promise.all(Array.from(document.fonts, (face) => face.load()));
        await document.fonts.ready;
      });
      return await page.pdf({
        format: "A4",
        preferCSSPageSize: true,
        printBackground: true,
        tagged: true,
      });
    } finally {
      await browser.close();
    }
  },
};
