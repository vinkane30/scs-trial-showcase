import "server-only";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

/**
 * Print a page of this app to an A4 PDF with headless Chromium.
 * Unlike the browser's own "Save as PDF", there is no header or footer
 * (no link, no date, no page title): the file looks like the report itself.
 *
 * The visitor's cookies for this site are passed on, so the same access
 * rules apply (PIN cookie for clients, login for the admin preview).
 */
export async function renderPdf(url: string, cookies: { name: string; value: string }[]): Promise<Uint8Array> {
  const local = process.env.PDF_CHROME_PATH; // optional, for local development on macOS/Windows
  chromium.setGraphicsMode = false;
  const browser = await step("launch", async () => puppeteer.launch({
    args: local ? ["--no-sandbox"] : chromium.args,
    executablePath: local || (await chromium.executablePath()),
    headless: true,
    defaultViewport: { width: 794, height: 1123 },
  }));
  try {
    const page = await browser.newPage();
    const target = new URL(url);
    if (cookies.length) {
      await browser.setCookie(
        ...cookies.map((c) => ({ name: c.name, value: c.value, domain: target.hostname, path: "/", secure: target.protocol === "https:" })),
      );
    }
    // Rendering the PDF must not count as a client view or video play.
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      if (/\/api\/t\/[^/]+\/track/.test(req.url())) void req.abort();
      else void req.continue();
    });
    await page.emulateMediaType("print");
    await step("load", () => page.goto(url, { waitUntil: "networkidle2", timeout: 30_000 }));
    // Lazy images only load when scrolled into view: load them all now.
    await page.evaluate(async () => {
      const imgs = Array.from(document.images);
      imgs.forEach((img) => (img.loading = "eager"));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? null
            : new Promise<void>((res) => {
                img.addEventListener("load", () => res(), { once: true });
                img.addEventListener("error", () => res(), { once: true });
                setTimeout(res, 10_000);
              }),
        ),
      );
      await document.fonts.ready;
    });
    return await step("render", () => page.pdf({
      format: "A4",
      printBackground: true,
      displayHeaderFooter: false,
      preferCSSPageSize: true,
    }));
  } finally {
    await browser.close();
  }
}

/** Tags errors with the step that failed, so a failure on the phone says where it broke. */
export class PdfError extends Error {
  constructor(public stage: string, cause: unknown) {
    super(`${stage}: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
}

async function step<T>(stage: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw new PdfError(stage, e);
  }
}

export function pdfFileName(reportNo: string | null) {
  const safe = (reportNo || "laporan").replace(/[^A-Za-z0-9._-]+/g, "-");
  return `Laporan-Uji-Coba-${safe}.pdf`;
}

export function pdfResponse(pdf: Uint8Array, fileName: string) {
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
