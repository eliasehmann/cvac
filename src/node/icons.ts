import { readFileSync } from 'node:fs';
import { renderSVG } from 'uqr';
import { CvacError } from '../spec/index.ts';
import { packages } from './files.ts';

function svg(module: string): string | undefined {
  try {
    return readFileSync(packages.resolve(module), 'utf8');
  } catch {
    return undefined;
  }
}

export function icon(name: string): string {
  const found = svg(`lucide-static/icons/${name}.svg`);
  if (!found)
    throw new CvacError([{ file: 'cv.yaml', path: '', message: `there is no icon "${name}". Find one at https://lucide.dev/icons` }]);
  return found
    .replace(/<!--[\s\S]*?-->\s*/, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

// LinkedIn isn't in the logo set, so this is a plain drawing of its "in" tile.
const linkedin =
  '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M3 1h18a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm1.7 8.2v10.1H8V9.2zM6.3 4.4a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM10 9.2v10.1h3.3v-5.4c0-1.4.4-2.3 1.7-2.3s1.600 1 1.600 2.400v5.300h3.300v-6c0-2.700-1-4.400-3.500-4.400-1.500 0-2.500.7-3.100 1.700V9.200z"/></svg>';
const aliases: Record<string, string> = {
  golang: 'go',
  java: 'openjdk',
  postgres: 'postgresql',
  k8s: 'kubernetes',
  openshift: 'redhatopenshift',
  scrum: 'scrumalliance',
  js: 'javascript',
  ts: 'typescript',
  vue: 'vuedotjs',
  node: 'nodedotjs',
  nextjs: 'nextdotjs',
  rhino: 'rhinoceros',
  dotnetcsharp: 'dotnet',
  githubenterprise: 'github',
};

/** The logo of a technology or network, if there is one. */
export function logo(name: string): string | undefined {
  const slug = name
    .toLowerCase()
    .replaceAll('+', 'plus')
    .replaceAll('.', 'dot')
    .replaceAll('#', 'sharp')
    .replace(/[^a-z0-9]/g, '');
  if (slug === 'linkedin') return linkedin;
  return svg(`simple-icons/icons/${aliases[slug] ?? slug}.svg`)
    ?.replace(/<title>.*?<\/title>/, '')
    .replace(' role="img"', '');
}

export const qr = (url: string) => renderSVG(url, { border: 2 });
