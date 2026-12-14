/** Says up front which tests can't run here, since a skipped test is easy to miss. In CI they fail instead, see needs.ts. */
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

export default function setup(): void {
  const missing: string[] = [];
  const browser = process.env['CVAC_CHROMIUM'] ?? chromium.executablePath();
  if (!existsSync(browser))
    missing.push(`Chromium (looked for ${browser}): run "npx playwright-core install chromium" or set CVAC_CHROMIUM`);
  if (!existsSync('dist/cli.js')) missing.push('the built cli: run "npm run build"');
  if (missing.length && !process.env['CI'])
    process.stderr.write(`\n\x1b[33mSkipping the tests that need:\n${missing.map(m => `  - ${m}`).join('\n')}\x1b[0m\n\n`);
}
