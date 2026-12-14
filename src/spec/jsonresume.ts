/** Turns a JSON Resume (https://jsonresume.org/schema) into the data of a cv.yaml. Nothing here touches the file system. */
import { type Network, networkNames } from './networks.ts';

type Json = Record<string, unknown>;
export interface Imported {
  cv: Json;
  /** What could not be taken over exactly, for the person to check. */
  notes: string[];
}

const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : undefined;
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(x => str(x) ?? []) : []);

/** Drops empty fields, so the YAML only says what is there. */
function clean<T extends Json>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))) as T;
}

/** 2022-05-17, 2022-05 and 2022 become 2022-05, 2022-05 and 2022. Anything else is left out. */
function date(v: unknown): string | undefined {
  const m = /^(\d{4})(?:-(\d{2}))?/.exec(str(v) ?? '');
  if (!m) return undefined;
  return m[2] && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? `${m[1]}-${m[2]}` : m[1];
}
function url(v: unknown): string | undefined {
  const s = str(v);
  if (!s || /\s/.test(s)) return undefined;
  return /^(https?:|mailto:)/i.test(s) ? s : `https://${s.replace(/^\/+/, '')}`;
}

/** The period of an entry. A start without an end is still going on. */
function period(e: Json): Json {
  const start = date(e['startDate']);
  const end = date(e['endDate']);
  if (!start) return {};
  return { start, end: end ?? (e['endDate'] === undefined || e['endDate'] === '' ? 'present' : undefined) };
}

const networkAliases: Record<string, Network> = { twitter: 'x', stackexchange: 'stackoverflow', devto: 'devdotto', hf: 'huggingface' };
function network(name: string): Network | undefined {
  const key = name.toLowerCase().replace(/[^a-z]/g, '');
  return networkAliases[key] ?? networkNames.find(n => n === key);
}

/** CEFR levels from the usual words. Anything else is a guess, and said so. */
function languageLevel(fluency: string | undefined, name: string, notes: string[]): string {
  const f = (fluency ?? '').toLowerCase();
  const cefr = /\b([abc][12])\b/i.exec(f)?.[1];
  if (cefr) return cefr.toUpperCase();
  if (/native|mother|bilingual|muttersprach/.test(f)) return 'native';
  if (/full professional|fluent|proficient|advanced|verhandlungssicher|fließend/.test(f)) return 'C1';
  if (/professional working|upper.?intermediate|very good|sehr gut/.test(f)) return 'B2';
  if (/limited working|intermediate|good|gut/.test(f)) return 'B1';
  if (/elementary|basic|beginner|grundkenntnisse/.test(f)) return 'A2';
  notes.push(`languages: "${name}" has the level "${fluency ?? 'none'}", which became B2. Check it.`);
  return 'B2';
}

/** An entry from work, volunteer, education or projects. */
function entry(e: Json, title: string | undefined, org: string | undefined): Json | undefined {
  if (!title && !org) return undefined;
  return clean({
    title: title ?? org,
    org: title ? org : undefined,
    location: str(e['location']),
    url: url(e['url']),
    ...period(e),
    summary: str(e['summary']) ?? str(e['description']),
    highlights: strings(e['highlights']),
    tags: strings(e['keywords']),
  });
}

export function fromJsonResume(input: unknown): Imported {
  const notes: string[] = [];
  const r = obj(input);
  const basics = obj(r['basics']);
  const location = obj(basics['location']);
  const address = [
    str(location['address']),
    [str(location['postalCode']), str(location['city'])].filter(Boolean).join(' '),
    str(location['region']),
    str(location['countryCode']),
  ]
    .filter(Boolean)
    .join('\n');

  const profiles: Json = {};
  const links: Json[] = [];
  const website = url(basics['url']);
  if (website) links.push({ label: website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), url: website });
  for (const p of list(basics['profiles'])) {
    const name = str(p['network']) ?? '';
    const known = network(name);
    const value = str(p['username']) ?? url(p['url']);
    if (known && value && !profiles[known]) profiles[known] = value;
    else if (url(p['url'])) links.push({ label: name || 'Profile', url: url(p['url']) });
  }

  const email = str(basics['email']);
  const phone = str(basics['phone']);
  const hidden = [phone && 'phone', address && 'address'].filter((x): x is string => Boolean(x));
  const person = clean({
    name: str(basics['name']) ?? 'Your name',
    headline: str(basics['label']),
    email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
    phone,
    address: address || undefined,
    links,
    profiles: Object.keys(profiles).length ? profiles : undefined,
    private: hidden,
  });
  if (!str(basics['name'])) notes.push('basics.name is missing, so the CV is for "Your name".');
  if (hidden.length) notes.push(`${hidden.join(' and ')} ${hidden.length > 1 ? 'are' : 'is'} private: in the PDF, never on the website.`);
  if (basics['image']) notes.push('basics.image is an address. Put the photo in the folder and set person.photo to its file name.');

  const sections: Json[] = [];
  const summary = str(basics['summary']);
  if (summary) sections.push({ type: 'profile', text: summary });
  const entries = (type: string, items: (Json | undefined)[], extra: Json = {}) => {
    const kept = items.filter((x): x is Json => x !== undefined);
    if (kept.length) sections.push({ type, ...extra, items: kept });
  };
  entries(
    'experience',
    list(r['work']).map(w => entry(w, str(w['position']), str(w['name']) ?? str(w['company']))),
  );
  entries(
    'timeline',
    list(r['volunteer']).map(v => entry(v, str(v['position']), str(v['organization']))),
    { id: 'volunteer', title: 'Volunteering', icon: 'hand-heart' },
  );
  entries(
    'education',
    list(r['education']).map(e => {
      const degree = [str(e['studyType']), str(e['area'])].filter(Boolean).join(', ');
      const made = entry(e, degree || undefined, str(e['institution']));
      const score = str(e['score']);
      return made && score ? { ...made, highlights: [...((made['highlights'] as string[] | undefined) ?? []), score] } : made;
    }),
  );
  entries(
    'projects',
    list(r['projects']).map(p => entry(p, str(p['name']), str(p['entity']))),
  );
  const certificates = [
    ...list(r['certificates']).map(c => ({ title: str(c['name']), org: str(c['issuer']), date: date(c['date']), url: url(c['url']) })),
    ...list(r['awards']).map(a => ({ title: str(a['title']), org: str(a['awarder']), date: date(a['date']) })),
  ].flatMap(c => (c.title ? [clean(c)] : []));
  entries('certificates', certificates);

  const skills = list(r['skills']).flatMap(s => (str(s['name']) ? [{ name: str(s['name']) }] : []));
  const keywords = list(r['skills']).flatMap(s => strings(s['keywords']));
  if (keywords.length && skills.length)
    notes.push("skills: the keywords of each skill became their own skills. Remove the ones you don't need.");
  entries('skills', [...skills, ...keywords.filter(k => !skills.some(s => s.name === k)).map(name => ({ name }))]);
  entries(
    'languages',
    list(r['languages']).flatMap(l => {
      const name = str(l['language']);
      return name ? [{ name, level: languageLevel(str(l['fluency']), name, notes) }] : [];
    }),
  );
  entries(
    'interests',
    list(r['interests']).flatMap(i => (str(i['name']) ? [{ name: str(i['name']) }] : [])),
  );
  entries(
    'list',
    list(r['publications']).flatMap(p => {
      const name = [str(p['name']), str(p['publisher']), date(p['releaseDate'])].filter(Boolean).join(', ');
      return name ? [{ name }] : [];
    }),
    { id: 'publications', title: 'Publications', icon: 'book-open' },
  );
  if (list(r['references']).length) notes.push('references were left out: cvac has no section for them.');

  return { cv: { cvac: 1, lang: 'en', person, sections }, notes };
}
