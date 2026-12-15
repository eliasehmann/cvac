/** The command line, as people use it: the built cli.js in a fresh folder. */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { needs } from './needs.ts';

const cli = resolve('dist/cli.js');
const run = (...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env: { ...process.env, CVAC_CACHE: tmp } });
const tmp = mkdtempSync(join(tmpdir(), 'cvac-cli-'));

needs(
  'the built cli',
  existsSync(cli),
  'Run "npm run build" first.',
)('cli', () => {
  test('prints its version', () => {
    const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;
    expect(run('--version').stdout.trim()).toBe(version);
    expect(run('-v').stdout.trim()).toBe(version);
  });
  test('starts a CV that is valid, ignored where it should be, and builds', () => {
    const dir = join(tmp, 'mine');
    expect(run('init', dir).status).toBe(0);
    expect(readFileSync(join(dir, '.gitignore'), 'utf8')).toContain('out/');
    expect(readFileSync(join(dir, 'cv.yaml'), 'utf8')).toContain('$schema=.cvac/cv.schema.json');
    expect(existsSync(join(dir, '.cvac', 'cv.schema.json'))).toBe(true);
    expect(run('check', dir).stdout).toContain('No problems found');
    const built = run('build', dir, '--offline');
    expect(built.status).toBe(0);
    expect(readFileSync(join(dir, 'out/site/index.html'), 'utf8')).toContain('Content-Security-Policy');
    expect(run('init', dir).stderr).toContain('already is a cv.yaml');
  });
  test('starts a CV from a JSON Resume', () => {
    const dir = join(tmp, 'imported');
    const made = run('init', dir, '--from', 'test/fixtures/resume.json');
    expect(made.stdout).toContain('Klingon');
    expect(made.status).toBe(0);
    expect(run('check', dir).stdout).toContain('No problems found');
  });
  test('says what is wrong, with the right exit code', () => {
    expect(run('nope').status).toBe(2);
    expect(run('build', tmp, '--theme', 'nope').stderr).toContain('unknown design "nope"');
    expect(run('check', join(tmp, 'empty')).stderr).toContain('"cvac init" creates one');
    expect(run('build', '--from', 'x.json').stderr).toContain('--from only works with init');
  });
  test('gallery --samples leaves out the CV', () => {
    const out = join(tmp, 'samples');
    expect(run('gallery', 'example', '--samples', '--offline', '--out', out).status).toBe(0);
    expect(existsSync(join(out, 'gallery/preview/sample/slate-33475b.html'))).toBe(true);
    expect(existsSync(join(out, 'gallery/preview/mine'))).toBe(false);
    expect(readFileSync(join(out, 'gallery/index.html'), 'utf8')).not.toContain('Your CV<');
  });
  test('--theme replaces the whole design, as in the gallery', () => {
    const dir = join(tmp, 'mine');
    const html = () => readFileSync(join(dir, 'out/site/index.html'), 'utf8');
    execFileSync(process.execPath, [cli, 'build', dir, '--offline', '--theme', 'branch'], { env: { ...process.env, CVAC_CACHE: tmp } });
    expect(html()).toContain('data-theme="branch"');
    expect(html()).toContain('data-timeline="graph"');
  });
});
