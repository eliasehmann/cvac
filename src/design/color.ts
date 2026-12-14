/** Small color helpers, so text stays readable whatever color someone picks. */
type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const hex = (color: Rgb) => `#${color.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

function linear(channel: number): number {
  const v = channel / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
export function luminance(color: string): number {
  const [r, g, b] = rgb(color);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}
export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** The color itself, or the closest darker or lighter shade that can be read on the given paper. */
export function readable(color: string, paper: string, min = 4.5): string {
  const goal = luminance(paper) > 0.4 ? 0 : 255;
  let shade = rgb(color);
  for (let i = 0; i < 60 && contrast(hex(shade), paper) < min; i++) shade = shade.map(v => v + (goal - v) * 0.05) as Rgb;
  return hex(shade);
}
