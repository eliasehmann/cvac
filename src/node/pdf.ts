import type { Browser } from 'playwright-core';
import type { Project } from '../spec/index.ts';
import { buildPage } from './project.ts';

/** Something to install or set up first. The CLI shows only its message. */
export class SetupError extends Error {}

export interface Printed {
  pdf: Buffer;
  pages: number;
  fits: boolean;
}

async function launch(): Promise<Browser> {
  const { chromium } = await import('playwright-core');
  const executable = process.env['CVAC_CHROMIUM'];
  return chromium.launch(executable ? { executablePath: executable } : {}).catch(() => {
    throw new SetupError(
      `Chromium is missing, and cvac needs it for PDFs. Install it once with "npx cvac setup", or set CVAC_CHROMIUM to a Chromium you already have.`,
    );
  });
}

/** How many steps there are from the page as designed (0) to the tightest page (steps). */
const steps = 10;

/** Prints projects to PDF with one browser that stays open, one PDF at a time. */
export class Printer {
  private browser: Promise<Browser> | undefined;
  private queue: Promise<unknown> = Promise.resolve();

  /** Prints a project. If design.yaml sets page.fit, finds the least tightening that fits. */
  print(dir: string, project: Project): Promise<Printed> {
    const job = this.queue.then(() => this.printNow(dir, project));
    this.queue = job.catch(() => undefined);
    return job;
  }

  async close(): Promise<void> {
    const browser = this.browser;
    this.browser = undefined;
    await (await browser?.catch(() => undefined))?.close();
  }

  private async printNow(dir: string, project: Project): Promise<Printed> {
    this.browser ??= launch();
    let browser: Browser;
    try {
      browser = await this.browser;
      if (!browser.isConnected()) throw new Error('the browser closed');
    } catch (e) {
      this.browser = undefined;
      if (e instanceof SetupError) throw e;
      this.browser = launch();
      browser = await this.browser;
    }
    const page = await browser.newPage();
    try {
      const tries = new Map<number, Printed>();
      const at = async (step: number) => {
        let done = tries.get(step);
        if (!done) {
          await page.setContent(buildPage(dir, project, { target: 'print', fit: step / steps }), { waitUntil: 'load' });
          await page.evaluate('document.fonts.ready');
          const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
          const pages = countPages(pdf);
          done = { pdf, pages, fits: !goal || pages <= goal };
          tries.set(step, done);
        }
        return done;
      };
      const goal = project.design.page.fit;
      // Most CVs fit as designed. Otherwise tightening only ever removes pages, so a binary search finds the least that fits.
      const first = await at(0);
      if (first.fits) return first;
      const tightest = await at(steps);
      if (!tightest.fits) return tightest;
      let [low, high] = [0, steps];
      while (high - low > 1) {
        const middle = Math.floor((low + high) / 2);
        if ((await at(middle)).fits) high = middle;
        else low = middle;
      }
      return at(high);
    } finally {
      await page.close();
    }
  }
}

/** Prints one project with a browser of its own. */
export async function buildPdf(dir: string, project: Project): Promise<Printed> {
  const printer = new Printer();
  try {
    return await printer.print(dir, project);
  } finally {
    await printer.close();
  }
}

/** Chromium writes page objects uncompressed, so they can be counted directly. A test checks this against a real PDF reader. */
export const countPages = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)?.length ?? 0;
