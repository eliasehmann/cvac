import { round } from './data.ts';
import type { ArtProps } from './index.tsx';
import { seeded } from './random.ts';

const width = 210,
  height = 104,
  cell = 2,
  levels = 26;
/** 0 to 1 without corners. */
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const photo = { x: 160, y: 46 };

/** A landscape as contour lines. It grows from the name, so everyone gets their own. The photo sits on the highest peak. */
export function Contour({ cv }: ArtProps) {
  const random = seeded(cv.person.name);
  const hills = [
    { x: photo.x, y: photo.y, r: 34, h: 1.25 },
    ...Array.from({ length: 11 }, () => ({
      x: random() * 240 - 15,
      y: random() * 100 - 14,
      r: 11 + random() * 22,
      h: 0.3 + random() * 0.55,
    })),
  ];
  const land = (x: number, y: number) => {
    const wobble = 2.4 * Math.sin(x / 13 + hills.length) * Math.cos(y / 11);
    const raw = hills.reduce((sum, p) => sum + p.h * Math.exp(-((x + wobble - p.x) ** 2 + (y + wobble - p.y) ** 2) / (2 * p.r ** 2)), 0);
    // Flat towards the text below, and gentler behind the name.
    return raw * smooth((height - 2 - y) / 46) * (0.05 + 0.95 * smooth((x - 60) / 80));
  };
  const columns = width / cell + 1,
    rows = height / cell + 1;
  const grid = Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => land(c * cell, r * cell)));
  const value = (r: number, c: number) => grid[r]?.[c] ?? 0;
  // The lines share out the whole height, so the summit is never bare.
  const summit = Math.max(...grid.flat());
  const lines = Array.from({ length: levels }, (_, n) => ({
    n,
    path: contour(value, rows, columns, (summit * (n + 0.8)) / (levels + 0.4)),
  }));
  return (
    <svg class="art" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {lines.map(l => (
        <path
          class={l.n % 5 === 4 ? 'line major' : 'line'}
          d={l.path}
          style={{ '--n': `${Math.round((l.n / (levels - 1)) * 100)}%` } as unknown as Record<string, string>}
        />
      ))}
    </svg>
  );
}

/** Marching squares: the line along which the land has one height. */
function contour(value: (r: number, c: number) => number, rows: number, columns: number, level: number): string {
  type Point = { x: number; y: number };
  const segments: [Point, Point][] = [];
  const between = (a: number, b: number) => (level - a) / (b - a);
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < columns - 1; c++) {
      const tl = value(r, c),
        tr = value(r, c + 1),
        br = value(r + 1, c + 1),
        bl = value(r + 1, c);
      const points: Point[] = [];
      if (tl > level !== tr > level) points.push({ x: c + between(tl, tr), y: r });
      if (tr > level !== br > level) points.push({ x: c + 1, y: r + between(tr, br) });
      if (bl > level !== br > level) points.push({ x: c + between(bl, br), y: r + 1 });
      if (tl > level !== bl > level) points.push({ x: c, y: r + between(tl, bl) });
      const [a, b, d, e] = points;
      if (a && b) segments.push([a, b]);
      if (d && e) segments.push([d, e]);
    }
  }
  return join(segments.map(([a, b]) => [round(a.x * cell), round(a.y * cell), round(b.x * cell), round(b.y * cell)]));
}

/** Chains loose segments into long paths, which draw smoother and take less space. */
function join(segments: number[][]): string {
  const ends = new Map<string, number[]>();
  const key = (x: number | undefined, y: number | undefined) => `${x},${y}`;
  segments.forEach(([x1, y1, x2, y2], i) => {
    for (const k of [key(x1, y1), key(x2, y2)]) ends.set(k, [...(ends.get(k) ?? []), i]);
  });
  const used = new Set<number>();
  const follow = (from: string): string[] => {
    const path: string[] = [];
    for (let at = from; ; ) {
      const next = ends.get(at)?.find(i => !used.has(i));
      const s = next === undefined ? undefined : segments[next];
      if (next === undefined || !s) return path;
      used.add(next);
      const a = key(s[0], s[1]),
        b = key(s[2], s[3]);
      at = a === at ? b : a;
      path.push(at);
    }
  };
  let out = '';
  segments.forEach(([x1, y1], i) => {
    if (used.has(i)) return;
    const start = key(x1, y1);
    const ahead = follow(start),
      behind = follow(start);
    out += `M${[...behind.reverse(), start, ...ahead].join('L')}`;
  });
  return out;
}
