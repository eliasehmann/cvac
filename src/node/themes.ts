import type { Style, Theme, ThemeName } from '../design/blocks.ts';
import { styles, themes } from '../spec/design.ts';
import { own, readOwnJson } from './files.ts';

export const theme = (name: ThemeName) => readOwnJson<Theme>('themes', `${name}.json`);
export const style = (name: Theme['style']) => readOwnJson<Style>('blocks', 'style', `${name}.json`);
export const listThemes = () =>
  themes.map(name => {
    const t = theme(name);
    return { name, ...t, colors: style(t.style).colors };
  });
export const listStyles = () =>
  styles.map(name => {
    const { about, colors } = style(name);
    return { name, about, colors };
  });
export const sampleDir = (name: string) => own('samples', name);
