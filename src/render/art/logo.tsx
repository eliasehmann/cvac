import type { Resources } from '../resources.ts';

/** A tech logo inside a drawing, or the first letters of its name. */
export function LogoAt({ name, x, y, size, res }: { name: string; x: number; y: number; size: number; res: Resources }) {
  const path = /<path[^>]* d="([^"]+)"/.exec(res.logo(name) ?? '')?.[1];
  if (!path) {
    return (
      <text class="letters" x={x} y={y} dy=".35em" font-size={size * (name.length === 3 ? 0.46 : 0.62)} text-anchor="middle">
        {name.replace(/[^\p{L}\d]/gu, '').slice(0, name.length <= 3 ? 3 : 2)}
      </text>
    );
  }
  return <path class="logo-path" d={path} transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`} />;
}
