/** The ways to draw a section. Each takes plain data and knows nothing about YAML or files. */
import type { ComponentChildren } from 'preact';
import type { Resources } from './resources.ts';

export interface Rated {
  name: string;
  ratio?: number | undefined;
  note: string;
  icon?: string | undefined;
}
type Draw = Pick<Resources, 'icon' | 'logo'>;

export const Svg = ({ cls, html }: { cls: string; html: string }) => (
  <span class={cls} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
);
const vars = (v: Record<string, string | number>) => v as Record<string, string>;
const initials = (s: string) =>
  s
    .split(/\s+/)
    .map(w => w[0])
    .join('')
    .slice(0, 2);
const ratio = (r: Rated) => r.ratio ?? 0;
const strongest = (items: Rated[]) => [...items].sort((a, b) => ratio(b) - ratio(a));
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const steps = (n: number) => Array.from({ length: n }, (_, k) => k + 1);

/** A tech logo, the item's own icon, or its initials. */
function Mark({ item, draw }: { item: { name: string; icon?: string | undefined }; draw: Draw }) {
  if (item.icon) return <Svg cls="icon" html={draw.icon(item.icon)} />;
  const logo = draw.logo(item.name);
  return logo ? (
    <Svg cls="logo" html={logo} />
  ) : (
    <span class="initials" aria-hidden="true">
      {initials(item.name)}
    </span>
  );
}

interface RatedProps {
  items: Rated[];
  draw: Draw;
}

const Bars = ({ items }: RatedProps) => (
  <ul class="bars">
    {items.map(i => (
      <li>
        <span class="name">{i.name}</span>
        <span class="note">{i.note}</span>
        {i.ratio !== undefined && (
          <span class="bar">
            <span style={{ width: `${i.ratio * 100}%` }} />
          </span>
        )}
      </li>
    ))}
  </ul>
);
const Segments = ({ items }: RatedProps) => (
  <ul class="segments">
    {items.map(i => (
      <li>
        <span class="name">{i.name}</span>
        <span class="note">{i.note}</span>
        <span class="seg-row" aria-hidden="true">
          {steps(10).map(n => (
            <span class={n <= Math.round(ratio(i) * 10) ? 'on' : undefined} />
          ))}
        </span>
      </li>
    ))}
  </ul>
);
const Dots = ({ items }: RatedProps) => (
  <ul class="dots">
    {items.map(i => (
      <li>
        <span class="name">{i.name}</span>
        <span class="note">{i.note}</span>
        <span class="pips" aria-hidden="true">
          {steps(5).map(n => (
            <span class={n <= Math.round(ratio(i) * 5) ? 'on' : undefined} />
          ))}
        </span>
      </li>
    ))}
  </ul>
);
const Rings = ({ items }: RatedProps) => (
  <ul class="rings">
    {items.map(i => (
      <li>
        <span class="ring">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18" pathLength="100" />
            <circle cx="20" cy="20" r="18" pathLength="100" stroke-dasharray={`${ratio(i) * 100} 100`} transform="rotate(-90 20 20)" />
          </svg>
          {i.ratio !== undefined && <b>{Math.round(i.ratio * 100)}</b>}
        </span>
        <span class="name">{i.name}</span>
      </li>
    ))}
  </ul>
);
/** A1 to C2. A native speaker fills the whole scale. */
const Scale = ({ items }: RatedProps) => (
  <ul class="scale">
    {items.map(i => {
      const at = levels.indexOf(i.note),
        last = at < 0 ? Math.round(ratio(i) * 6) - 1 : at;
      return (
        <li>
          <span class="name">{i.name}</span>
          <span class="note">{i.note}</span>
          <span class="steps" aria-hidden="true">
            {levels.map((_, k) => (
              <span class={[k <= last && 'on', k === at && 'at'].filter(Boolean).join(' ') || undefined} />
            ))}
          </span>
        </li>
      );
    })}
  </ul>
);

function Radar({ items, draw }: RatedProps) {
  if (items.length < 3) return <Segments items={items} draw={draw} />;
  const R = 62;
  const point = (k: number, r: number) => {
    const a = (k / items.length) * 2 * Math.PI - Math.PI / 2;
    return { x: +(Math.cos(a) * r).toFixed(1), y: +(Math.sin(a) * r).toFixed(1) };
  };
  const polygon = (r: (k: number) => number) =>
    items
      .map((_, k) => {
        const { x, y } = point(k, r(k));
        return `${x},${y}`;
      })
      .join(' ');
  return (
    <svg class="radar" viewBox="-118 -84 236 168" role="img" aria-label={items.map(i => `${i.name} ${i.note}`).join(', ')}>
      {[0.25, 0.5, 0.75, 1].map(f => (
        <polygon class="web" points={polygon(() => R * f)} />
      ))}
      {items.map((_, k) => {
        const p = point(k, R);
        return <line class="web" x2={p.x} y2={p.y} />;
      })}
      <polygon
        class="area"
        points={items
          .map((i, k) => {
            const p = point(k, R * ratio(i));
            return `${p.x},${p.y}`;
          })
          .join(' ')}
      />
      {items.map((i, k) => {
        const p = point(k, R * ratio(i));
        return <circle class="dot" cx={p.x} cy={p.y} r="2.4" />;
      })}
      {items.map((i, k) => {
        const { x, y } = point(k, R + 9);
        return (
          <text
            x={x}
            y={y}
            dy={y > 20 ? '.75em' : y < -20 ? '0' : '.35em'}
            text-anchor={Math.abs(x) < 12 ? 'middle' : x > 0 ? 'start' : 'end'}
          >
            {i.name}
          </text>
        );
      })}
    </svg>
  );
}

/** The strongest in the center, the next three close to it, the rest further out. */
function Orbit({ items, draw }: RatedProps) {
  const [core, ...rest] = strongest(items);
  if (!core) return null;
  const inner = rest.slice(0, 3),
    outer = rest.slice(3);
  const Planet = ({ item, x, y, cls }: { item: Rated; x: number; y: number; cls: string }) => (
    <li class={cls} style={{ left: `${x.toFixed(1)}%`, top: `${y.toFixed(1)}%` }}>
      <span class="chip">
        <Mark item={item} draw={draw} />
      </span>
      <span class="name">{item.name}</span>
    </li>
  );
  const ring = (list: Rated[], r: number, turn: number) =>
    list.map((item, k) => {
      const a = (k / list.length) * 2 * Math.PI + turn;
      return <Planet item={item} x={50 + Math.cos(a) * r} y={50 + Math.sin(a) * r} cls="planet" />;
    });
  return (
    <ul class="orbit">
      <Planet item={core} x={50} y={50} cls="core" />
      {ring(inner, 25, -Math.PI / 2)}
      {ring(outer, 42, -Math.PI / 2 + Math.PI / Math.max(1, outer.length))}
    </ul>
  );
}

const Logos = ({ items, draw }: RatedProps) => (
  <ul class="logos">
    {items.map(i => (
      <li>
        <Mark item={i} draw={draw} />
        <span class="name">{i.name}</span>
      </li>
    ))}
  </ul>
);
const Cloud = ({ items }: RatedProps) => (
  <ul class="cloud">
    {strongest(items).map(i => (
      <li style={vars({ '--w': ratio(i).toFixed(2) })}>
        <span class="name">{i.name}</span>
      </li>
    ))}
  </ul>
);
const Tags = ({ items }: RatedProps) => (
  <ul class="tags">
    {items.map(i => (
      <li>
        <span class="name">{i.name}</span>
      </li>
    ))}
  </ul>
);
const Icons = ({ items, draw }: RatedProps) => (
  <ul class="icons">
    {items.map(i => (
      <li>
        {i.icon && <Svg cls="icon" html={draw.icon(i.icon)} />}
        <span class="name">{i.name}</span>
      </li>
    ))}
  </ul>
);
const Rows = ({ items, draw }: RatedProps) => (
  <ul class="rows">
    {items.map(i => (
      <li>
        {i.icon && <Svg cls="icon" html={draw.icon(i.icon)} />}
        <span class="name">
          {i.name}
          {i.note && <span class="note">{i.note}</span>}
        </span>
      </li>
    ))}
  </ul>
);

/** Elements that draw a list of named, optionally rated things. */
export const ratedElements = {
  bars: Bars,
  segments: Segments,
  dots: Dots,
  rings: Rings,
  scale: Scale,
  radar: Radar,
  orbit: Orbit,
  logos: Logos,
  cloud: Cloud,
  tags: Tags,
  icons: Icons,
  rows: Rows,
};

export const Numbers = ({ items }: { items: { value: string; label: string }[] }) => (
  <ul class="stats">
    {items.map(i => (
      <li>
        <b>{i.value}</b>
        <span class="name">{i.label}</span>
      </li>
    ))}
  </ul>
);

export const Sliders = ({ items }: { items: { left: string; right: string; value: number }[] }) => (
  <ul class="sliders">
    {items.map(i => (
      <li>
        <span class="name">{i.left}</span>
        <span class="name">{i.right}</span>
        <span class="rail" aria-hidden="true">
          <span style={{ left: `${i.value * 10}%` }} />
        </span>
      </li>
    ))}
  </ul>
);

export function Donut({ items }: { items: { name: string; share: number }[] }) {
  const total = items.reduce((n, i) => n + i.share, 0);
  let start = 0;
  const parts = items.map((i, k) => {
    const part = {
      name: i.name,
      percent: (i.share / total) * 100,
      start,
      strength: `${Math.round(100 - (k / Math.max(1, items.length - 1)) * 78)}%`,
    };
    start += part.percent;
    return part;
  });
  return (
    <div class="donut">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        {parts.map(p => (
          <circle
            cx="20"
            cy="20"
            r="15.5"
            pathLength="100"
            style={vars({ '--m': p.strength })}
            stroke-dasharray={`${Math.max(0, p.percent - 1.2).toFixed(2)} 100`}
            stroke-dashoffset={(-p.start).toFixed(2)}
            transform="rotate(-90 20 20)"
          />
        ))}
      </svg>
      <ul>
        {parts.map(p => (
          <li>
            <span class="key" style={vars({ '--m': p.strength })} />
            <span class="name">{p.name}</span>
            <span class="note">{Math.round(p.percent)} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface Card {
  name: string;
  url?: string | undefined;
  summary?: ComponentChildren;
  language?: string | undefined;
  stars?: number | undefined;
  forks?: number | undefined;
}
const languageColors: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#e5c700',
  Go: '#00add8',
  Python: '#3572a5',
  Rust: '#c98c66',
  Java: '#b07219',
  Kotlin: '#a97bff',
  Swift: '#f05138',
  Ruby: '#a5252f',
  PHP: '#777bb3',
  'C++': '#f34b7d',
  'C#': '#3fa03c',
  Shell: '#89e051',
  HTML: '#e34c26',
  CSS: '#7a4bc4',
  Vue: '#41b883',
};
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n));

export function Cards({ items, draw }: { items: Card[]; draw: Draw }) {
  const Count = ({ icon, n }: { icon: string; n: number | undefined }) =>
    n ? (
      <span>
        <Svg cls="icon" html={draw.icon(icon)} />
        {short(n)}
      </span>
    ) : null;
  return (
    <ul class="repos">
      {items.map(i => (
        <li>
          <h3>
            <Svg cls="logo" html={draw.logo('github') ?? draw.icon('folder')} />
            {i.url ? <a href={i.url}>{i.name}</a> : i.name}
          </h3>
          {i.summary && <p>{i.summary}</p>}
          {(i.language || i.stars || i.forks) && (
            <p class="meta">
              {i.language && (
                <span>
                  <span class="lang" style={{ background: languageColors[i.language] ?? 'currentColor' }} />
                  {i.language}
                </span>
              )}
              <Count icon="star" n={i.stars} />
              <Count icon="git-fork" n={i.forks} />
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
