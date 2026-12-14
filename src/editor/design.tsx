import { Pick } from './controls.tsx';
import { type Obj, type P, set } from './model.ts';

/** Each language in its own words. */
const languageNames: Record<string, string> = { en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español' };

import type { Options } from './server.ts';

export function pickTheme(c: Obj, theme: string, color?: string) {
  for (const k of ['header', 'timeline', 'photo', 'style', 'color']) delete c[k];
  c.theme = theme;
  if (color) c.color = color;
}

export function Design({ st, edit, opt }: P) {
  const c = st.design,
    theme = (opt.themes.find(t => t.name === (c.theme ?? 'slate')) ?? opt.themes[0]) as Options['themes'][number];
  const style = (opt.styles.find(s => s.name === (c.style ?? theme.style)) ?? opt.styles[0]) as Options['styles'][number];
  const put = (k: 'header' | 'timeline' | 'photo' | 'style') => (v: string) => edit(s => set(s.design, k, v === theme[k] ? '' : v));
  const color = c.color ?? style.colors[0];
  return (
    <>
      <h2>Start from a design</h2>
      <div class="cards">
        {opt.themes.map(t => (
          <button type="button" aria-pressed={t.name === theme.name} onClick={() => edit(s => pickTheme(s.design, t.name))}>
            <i style={{ background: t.colors[0] }} />
            {/* The real name, as design.yaml spells it. */}
            <b>{t.name.charAt(0).toUpperCase() + t.name.slice(1)}</b>
            <span>{t.for}</span>
          </button>
        ))}
      </div>
      <h2>Mix your own</h2>
      <Pick label="Header" value={c.header ?? theme.header} all={opt.headers} on={put('header')} />
      <Pick label="Timeline" value={c.timeline ?? theme.timeline} all={opt.timelines} on={put('timeline')} />
      <div class="two">
        <Pick label="Photo shape" value={c.photo ?? theme.photo} all={opt.photos} on={put('photo')} />
        <Pick label="Type and mood" value={c.style ?? theme.style} all={opt.styles.map(s => s.name)} on={put('style')} />
      </div>
      {['portrait', 'circle', 'sheet', 'cosmos', 'circuit', 'skyline', 'dial', 'contour'].includes(c.header ?? theme.header) && (
        <p class="hint">This header has its own photo shape.</p>
      )}
      <div class="f">
        <span class="l">Color</span>
        <div class="sw">
          {style.colors.map(x => (
            <button
              type="button"
              style={{ background: x }}
              aria-label={`Color ${x}`}
              aria-pressed={x === color}
              onClick={() =>
                edit(s => {
                  s.design.color = x;
                })
              }
            />
          ))}
          <input
            type="color"
            aria-label="Your own color"
            value={color}
            onInput={e => {
              const v = e.currentTarget.value;
              edit(s => {
                s.design.color = v;
              });
            }}
          />
        </div>
      </div>
      <h2>Page</h2>
      <div class="two">
        <label class="f">
          <span class="l">Language</span>
          <select
            value={st.cv.lang ?? 'en'}
            onChange={e => {
              const v = e.currentTarget.value;
              edit(s => {
                s.cv.lang = v;
              });
            }}
          >
            {opt.langs.map(l => (
              <option value={l}>{languageNames[l] ?? l}</option>
            ))}
          </select>
        </label>
        <label class="f">
          <span class="l">Dates</span>
          <select
            value={c.dates ?? 'numeric'}
            onChange={e => {
              const v = e.currentTarget.value;
              edit(s => set(s.design, 'dates', v === 'numeric' ? '' : v));
            }}
          >
            <option value="numeric">05/2022</option>
            <option value="text">May 2022</option>
          </select>
        </label>
        <label class="f">
          <span class="l">PDF length</span>
          <select
            value={String(c.page?.fit ?? '')}
            onChange={e => {
              const v = e.currentTarget.value;
              edit(s => {
                const page = { ...s.design.page };
                set(page, 'fit', v ? Number(v) : '');
                set(s.design, 'page', Object.keys(page).length ? page : '');
              });
            }}
          >
            <option value="">As long as needed</option>
            <option value="1">Fit on 1 page</option>
            <option value="2">Fit on 2 pages</option>
          </select>
        </label>
      </div>
    </>
  );
}
