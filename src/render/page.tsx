import type { ComponentChildren } from 'preact';
import { renderToStaticMarkup } from 'preact-render-to-string';
import type { Blocks } from '../design/blocks.ts';
import { type Cv, type Element, type Entry, type Lang, type Section, type SectionType, sectionId, sideTypes } from '../spec/index.ts';
import { type Network, networks, profileLink } from '../spec/networks.ts';
import { art } from './art/index.tsx';
import { type DateStyle, formatDate, formatMonths, formatPeriod, months, yearOf } from './dates.ts';
import { Cards, Donut, Numbers, type Rated, ratedElements, Sliders, Svg } from './elements.tsx';
import { defaultIcons, t } from './i18n.ts';
import { Rich } from './inline.tsx';
import type { Resources } from './resources.ts';

/** A design with every choice made. */
export interface Look extends Blocks {
  theme: string;
  mode: string;
  dates: DateStyle;
  side?: string[] | undefined;
  element(section: Section): Element;
}
interface Context {
  lang: Lang;
  res: Resources;
  look: Look;
}

const Link = ({ url, children }: { url?: string | undefined; children: ComponentChildren }) =>
  url ? <a href={url}>{children}</a> : children;

/** A short, stable id for an entry, in the style of a commit hash. */
function hash(value: unknown): string {
  let h = 0xcbf29ce484222325n;
  for (const c of JSON.stringify(value)) h = BigInt.asUintN(64, (h ^ BigInt(c.codePointAt(0) ?? 0)) * 0x100000001b3n);
  return h.toString(16).padStart(16, '0').slice(0, 7);
}

/** A period that may break after its dash when its column is narrow, as long dates written as text need. */
function Period({ start, end, lang, style }: { start: string; end: string | undefined; lang: Lang; style: DateStyle }) {
  if (!end || end === start) return <span class="period">{formatDate(start, lang, style)}</span>;
  return (
    <span class="period">
      <span>{formatDate(start, lang, style)} –</span> <span>{formatDate(end, lang, style)}</span>
    </span>
  );
}

function EntryView({ entry: e, ctx }: { entry: Entry; ctx: Context }) {
  const { lang, look, res } = ctx;
  const periods = e.periods ?? (e.start ? [{ start: e.start, end: e.end }] : []);
  const total = periods.reduce((n, p) => n + months(p.start, p.end, res.now), 0);
  const current = periods.some(p => p.end === 'present');
  return (
    <article class={current ? 'entry now' : 'entry'}>
      {look.timeline === 'graph' && (
        <span class="hash" aria-hidden="true">
          {hash(e)}
        </span>
      )}
      <div class="when">
        {periods.map(p => (
          <Period start={p.start} end={p.end} lang={lang} style={look.dates} />
        ))}
        {total > 0 && <span class="dur">{formatMonths(total, lang)}</span>}
      </div>
      {look.timeline === 'trace' && (
        <svg class="trace" viewBox="0 0 30 18" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
          <path d="M0 0L9 9H20" />
          <circle cx="22" cy="9" r="4" />
        </svg>
      )}
      {look.timeline === 'years' && periods[0] && (
        <span class="yr" aria-hidden="true">
          {periods[0].start.slice(0, 4)}
        </span>
      )}
      <div class="what">
        <h3>
          <Link url={e.url}>{e.title}</Link>
        </h3>
        {(e.org || e.location) && (
          <p class="org">
            {e.org && <b>{e.org}</b>}
            {e.org && e.location && ', '}
            {e.location}
          </p>
        )}
        {e.summary && (
          <p>
            <Rich text={e.summary} />
          </p>
        )}
        {e.highlights && (
          <ul>
            {e.highlights.map(h => (
              <li>
                <Rich text={h} />
              </li>
            ))}
          </ul>
        )}
        {e.tags && (
          <ul class="tags">
            {e.tags.map(x => (
              <li>{x}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

const languageRatio: Record<string, number> = { A1: 0.15, A2: 0.35, B1: 0.5, B2: 0.7, C1: 0.9, C2: 1, native: 1 };

/** The items of a section that is drawn as a list of named things. */
function ratedItems(s: Section, lang: Lang, dates: DateStyle): Rated[] {
  switch (s.type) {
    case 'skills':
      return s.items.map(i => ({
        name: i.name,
        icon: i.icon,
        ratio: i.level === undefined ? undefined : i.level / s.max,
        note: i.level === undefined ? '' : `${i.level}/${s.max}`,
      }));
    case 'languages':
      return s.items.map(i =>
        typeof i.level === 'number'
          ? { name: i.name, ratio: i.level / 10, note: '' }
          : { name: i.name, ratio: languageRatio[i.level], note: i.level === 'native' ? t(lang).native : i.level },
      );
    case 'certificates':
      return s.items.map(i => ({
        name: i.title,
        icon: i.icon ?? 'award',
        note: [i.org, i.date && formatPeriod(i.date, undefined, lang, dates)].filter(Boolean).join(', '),
      }));
    case 'list':
    case 'interests':
      return s.items.map(i => ({ name: i.name, icon: i.icon, note: '' }));
    case 'shares':
      return s.items.map(i => ({ name: i.name, ratio: i.share / Math.max(...s.items.map(x => x.share)), note: '' }));
    default:
      return [];
  }
}

function Body({ section: s, ctx }: { section: Section; ctx: Context }) {
  const { res, lang } = ctx;
  const element = ctx.look.element(s);
  const Rated = element in ratedElements ? ratedElements[element as keyof typeof ratedElements] : undefined;
  if (Rated) return <Rated items={ratedItems(s, lang, ctx.look.dates)} draw={res} />;
  switch (s.type) {
    case 'experience':
    case 'education':
    case 'projects':
    case 'timeline':
      return (
        <div class="entries">
          {s.items.map(e => (
            <EntryView entry={e} ctx={ctx} />
          ))}
        </div>
      );
    case 'certificates':
      return (
        <div class="entries">
          {s.items.map(c => (
            <EntryView entry={{ title: c.title, org: c.org, url: c.url, start: c.date }} ctx={ctx} />
          ))}
        </div>
      );
    case 'repositories':
      return (
        <Cards
          draw={res}
          items={s.items.map(r => {
            const known = r.github ? res.repository(r.github) : undefined;
            const summary = r.summary ?? known?.summary;
            return {
              name: r.name ?? known?.name ?? r.github ?? '',
              url: r.url ?? known?.url ?? (r.github && `https://github.com/${r.github}`),
              summary: summary && <Rich text={summary} />,
              language: r.language ?? known?.language,
              stars: r.stars ?? known?.stars,
              forks: r.forks ?? known?.forks,
            };
          })}
        />
      );
    case 'stats':
      return <Numbers items={s.items} />;
    case 'shares':
      return <Donut items={s.items} />;
    case 'sliders':
      return <Sliders items={s.items} />;
    case 'profile':
      return (
        <p class="text">
          <Rich text={s.text} />
        </p>
      );
    case 'quote':
      return (
        <figure class="quote">
          <blockquote>
            <Rich text={s.text} />
          </blockquote>
          {s.by && <figcaption>{s.by}</figcaption>}
        </figure>
      );
    default:
      return null;
  }
}

function SectionView({ section: s, ctx }: { section: Section; ctx: Context }) {
  return (
    <section class="sec" data-type={s.type} data-id={sectionId(s)}>
      {ctx.look.timeline === 'graph' && (
        <svg class="fork" viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0C0 6 10 3 10 10" vector-effect="non-scaling-stroke" />
        </svg>
      )}
      <h2>
        <span>{s.title ?? t(ctx.lang).titles[s.type]}</span>
        <Svg cls="icon" html={ctx.res.icon(s.icon ?? defaultIcons[s.type])} />
      </h2>
      <Body section={s} ctx={ctx} />
    </section>
  );
}

const datedTypes: readonly SectionType[] = ['experience', 'education', 'projects', 'timeline'];

/** Every dated entry drawn to scale on one time axis. Decoration: the same facts are in the sections. */
function Track({ sections, ctx }: { sections: Section[]; ctx: Context }) {
  const { now } = ctx.res;
  const rows = sections
    .flatMap(s => (datedTypes.includes(s.type) && 'items' in s ? (s.items as Entry[]) : []))
    .flatMap(e =>
      (e.periods ?? [{ start: e.start, end: e.end }]).flatMap(p =>
        p.start && p.end
          ? [{ name: e.org ?? e.title, length: months(p.start, p.end, now), a: yearOf(p.start, now), b: yearOf(p.end, now) }]
          : [],
      ),
    )
    .filter(r => r.b > r.a)
    .sort((x, y) => x.a - y.a);
  if (!rows.length) return null;
  const from = Math.floor(Math.min(...rows.map(r => r.a))),
    to = Math.ceil(Math.max(...rows.map(r => r.b)) + 0.01);
  const percent = (n: number) => `${((n / (to - from)) * 100).toFixed(2)}%`;
  const step = [1, 2, 5, 10].find(s => (to - from) / s <= 12) ?? 20;
  const years = Array.from({ length: to - from + 1 }, (_, k) => from + k).filter(y => y % step === 0 && (y - from) / (to - from) < 0.94); // a label at the edge would be cut off
  return (
    <div class="track" aria-hidden="true">
      <div class="ticks">
        {years.map(y => (
          <span style={{ left: percent(y - from) }}>{y}</span>
        ))}
      </div>
      {rows.map(r => (
        <div class="row">
          <div class={r.a - from > (to - from) * 0.6 ? 'seg flip' : 'seg'} style={{ left: percent(r.a - from), width: percent(r.b - r.a) }}>
            <b>{r.name}</b>
            <span class="len">{formatMonths(r.length, ctx.lang)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

const Lines = ({ text }: { text: string }) => (
  <>
    {text
      .trim()
      .split('\n')
      .map(l => (
        <span>{l}</span>
      ))}
  </>
);

function Contact({ cv, res }: { cv: Cv; res: Resources }) {
  const { born, address, email, phone, links, profiles } = cv.person;
  const Row = ({ icon, children }: { icon: string; children: ComponentChildren }) => (
    <div>
      <Svg cls="icon" html={res.icon(icon)} />
      <p>{children}</p>
    </div>
  );
  const names = (Object.keys(networks) as Network[]).filter(n => profiles?.[n]);
  return (
    <>
      <address class="contact">
        {born && (
          <Row icon="cake">
            <Lines text={born} />
          </Row>
        )}
        {address && (
          <Row icon="house">
            <Lines text={address} />
          </Row>
        )}
        {(email || phone) && (
          <Row icon={email ? 'mail' : 'phone'}>
            {email && <a href={`mailto:${email}`}>{email}</a>}
            {phone && <a href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{phone}</a>}
          </Row>
        )}
        {links?.[0] && (
          <Row icon={links[0].icon ?? 'globe'}>
            {links.map(l => (
              <a href={l.url}>{l.label}</a>
            ))}
          </Row>
        )}
      </address>
      {names.length > 0 && (
        <ul class="social">
          {names.map(n => {
            const p = profileLink(n, profiles?.[n] ?? '');
            return (
              <li>
                <Svg cls="logo" html={res.logo(n) ?? ''} />
                <a href={p.url} aria-label={`${n}: ${p.label}`}>
                  {p.label}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** Draws a whole CV as one HTML page without scripts. The same input always gives the same page. */
export function renderPage(cv: Cv, look: Look, res: Resources): string {
  const { person, lang, sections } = cv;
  const ctx: Context = { lang, res, look };
  const inSide = (s: Section) => (look.side ? look.side.includes(sectionId(s)) : sideTypes.includes(s.type));
  const side = sections.filter(inSide),
    main = sections.filter(s => !inSide(s));
  if (look.side) side.sort((a, b) => (look.side as string[]).indexOf(sectionId(a)) - (look.side as string[]).indexOf(sectionId(b)));
  const cut = person.name.lastIndexOf(' ');
  const lines = cut > 0 ? [person.name.slice(0, cut), person.name.slice(cut + 1)] : [person.name];
  const track = look.timeline === 'ruler' && <Track sections={main} ctx={ctx} />;
  const signature = person.signature === true ? {} : person.signature;
  const Art = art[look.header];
  const css = res.css.replaceAll('</', '<\\/');

  const page = (
    <html
      lang={lang}
      data-theme={look.theme}
      data-header={look.header}
      data-art={look.header in art ? '' : undefined}
      data-timeline={look.timeline}
      data-photo={look.photo}
      data-style={look.style}
      data-mode={look.mode}
      style={{ '--len': Math.max(6, ...lines.map(l => l.length)) } as unknown as Record<string, string>}
    >
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{person.name}</title>
        <meta name="author" content={person.name} />
        {person.headline && <meta name="description" content={`${person.name}, ${person.headline}`} />}
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>
        <div class="sheet">
          <div class="strip" />
          {Art && <Art cv={cv} lang={lang} res={res} />}
          <header class="head">
            <h1>
              {lines.map((l, i) => (
                <>
                  {i > 0 && ' '}
                  <span>{l}</span>
                </>
              ))}
            </h1>
            {person.headline && <p class="headline">{person.headline}</p>}
            <Contact cv={cv} res={res} />
          </header>
          <div class="photo">
            {res.photo ? <img src={res.photo} alt={person.name} /> : <span aria-hidden="true">{lines.map(l => l[0]).join('')}</span>}
          </div>
          {look.header === 'sheet' && track}
          <main class="main">
            {look.header !== 'sheet' && track}
            {main.map(s => (
              <SectionView section={s} ctx={ctx} />
            ))}
            {signature && (
              <footer class="sign">
                <p class="ink" aria-hidden="true">
                  {signature.text ?? person.name}
                </p>
                {signature.place && <p>{signature.place}</p>}
              </footer>
            )}
          </main>
          <aside class="side">
            {side.map(s => (
              <SectionView section={s} ctx={ctx} />
            ))}
            {person.qr && (
              <div class="qr">
                <Svg cls="code" html={res.qr(person.qr)} />
                <a href={person.qr}>
                  {/* Long addresses wrap before a dot, not in the middle of a word. */}
                  {person.qr
                    .replace(/^https?:\/\/(www\.)?/, '')
                    .replace(/\/$/, '')
                    .split(/(?=[./])/)
                    .flatMap((part, i) => (i ? [<wbr />, part] : [part]))}
                </a>
              </div>
            )}
          </aside>
        </div>
      </body>
    </html>
  );
  return `<!doctype html>\n${renderToStaticMarkup(page)}\n`;
}
