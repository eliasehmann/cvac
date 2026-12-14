/** Networks that can be written as `profiles: { github: your-name }`. */
export const networks = {
  github: 'https://github.com/',
  gitlab: 'https://gitlab.com/',
  codeberg: 'https://codeberg.org/',
  linkedin: 'https://www.linkedin.com/in/',
  xing: 'https://www.xing.com/profile/',
  bluesky: 'https://bsky.app/profile/',
  x: 'https://x.com/',
  mastodon: '',
  stackoverflow: 'https://stackoverflow.com/users/',
  devdotto: 'https://dev.to/',
  medium: 'https://medium.com/@',
  dribbble: 'https://dribbble.com/',
  behance: 'https://www.behance.net/',
  instagram: 'https://www.instagram.com/',
  youtube: 'https://www.youtube.com/@',
  npm: 'https://www.npmjs.com/~',
  kaggle: 'https://www.kaggle.com/',
  huggingface: 'https://huggingface.co/',
  orcid: 'https://orcid.org/',
} as const;
export type Network = keyof typeof networks;
export const networkNames = Object.keys(networks) as [Network, ...Network[]];

const mastodon = /^@?([\w.-]+)@([\w.-]+\.\w+)$/;

/** Why a profile value can't be used, or undefined if it's fine. */
export function profileProblem(network: Network, value: string): string | undefined {
  if (/^https?:\/\/\S+$/i.test(value)) return undefined;
  if (network === 'mastodon') return mastodon.test(value) ? undefined : 'use @name@server';
  return /^[^\s:]+$/.test(value) ? undefined : 'use a user name or a full address';
}

export function profileLink(network: Network, value: string): { url: string; label: string } {
  if (/^https?:/i.test(value)) return { url: value, label: value.replace(/\/+$/, '').split('/').pop() ?? value };
  if (network === 'mastodon') {
    const [, name, server] = mastodon.exec(value) ?? [];
    return { url: `https://${server}/@${name}`, label: `@${name}@${server}` };
  }
  return { url: networks[network] + value.replace(/^@/, ''), label: value };
}
