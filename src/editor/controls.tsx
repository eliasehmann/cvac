import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { type Field, type Obj, pretty, set } from './model.ts';
import type { Options } from './server.ts';

export function Text({
  label,
  value,
  on,
  area,
  hint,
  extra,
}: {
  label: string;
  value: any;
  on: (v: string) => void;
  area?: boolean | undefined;
  hint?: string | undefined;
  extra?: ComponentChildren;
}) {
  const common = { value: value ?? '', placeholder: hint, onInput: (e: Event) => on((e.currentTarget as HTMLInputElement).value) };
  return (
    <label class="f">
      <span class="l">
        {label}
        {extra}
      </span>
      {area ? <textarea rows={Math.max(2, String(value ?? '').split('\n').length)} {...common} /> : <input {...common} />}
    </label>
  );
}
/** A date that only reaches the CV once it is complete, so half-typed dates don't cause errors. */
export function DateField({ label, value, on }: { label: string; value: any; on: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const ok = (v: string) => v === '' || v === 'present' || /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(v);
  const shown = draft ?? String(value ?? '');
  return (
    <label class="f">
      <span class="l">{label}</span>
      <input
        class={ok(shown) ? '' : 'bad'}
        value={shown}
        placeholder="2022-05"
        onInput={e => {
          const v = e.currentTarget.value;
          setDraft(v);
          if (ok(v)) on(v);
        }}
        onBlur={() => {
          if (ok(shown)) setDraft(null);
        }}
      />
    </label>
  );
}
export const Pick = ({
  label,
  value,
  all,
  on,
  auto,
}: {
  label: string;
  value?: string;
  all: readonly string[];
  on: (v: string) => void;
  auto?: string;
}) => (
  <label class="f">
    <span class="l">{label}</span>
    <select value={value ?? ''} onChange={e => on(e.currentTarget.value)}>
      {auto !== undefined && <option value="">{auto}</option>}
      {all.map(x => (
        <option value={x}>{pretty(x)}</option>
      ))}
    </select>
  </label>
);
export const Btn = ({
  on,
  title,
  children,
  off,
  cls,
}: {
  on: () => void;
  title: string;
  children: ComponentChildren;
  off?: boolean;
  cls?: string;
}) => (
  <button
    type="button"
    class={cls ?? 'ib'}
    title={title}
    aria-label={title}
    disabled={off}
    onClick={e => {
      e.preventDefault();
      e.stopPropagation();
      on();
    }}
  >
    {children}
  </button>
);

export function FieldForm({
  field: f,
  item,
  max,
  opt,
  on,
}: {
  field: Field;
  item: Obj;
  max: number;
  opt: Options;
  on: (fn: (i: Obj) => void) => void;
}) {
  const value = item[f.key],
    put = (v: unknown) => on(i => set(i, f.key, v));
  switch (f.kind) {
    case 'date':
      return <DateField label={f.label} value={value} on={put} />;
    case 'end':
      return (
        <>
          <DateField label={f.label} value={value === 'present' ? '' : value} on={put} />
          <label class="c">
            <input
              type="checkbox"
              checked={value === 'present'}
              disabled={!item.start}
              onChange={e => put(e.currentTarget.checked ? 'present' : '')}
            />
            I still do this
          </label>
        </>
      );
    case 'lines':
      return (
        <Text
          label={f.label}
          area
          value={(value ?? []).join('\n')}
          on={v =>
            on(i =>
              set(
                i,
                f.key,
                v
                  .split('\n')
                  .filter((x, n, all) => x.trim() || n === all.length - 1)
                  .filter((x, n) => x || n === 0),
              ),
            )
          }
        />
      );
    case 'range':
      return (
        <label class="f">
          <span class="l">
            {f.label}{' '}
            <b>
              {value ?? 0}/{max}
            </b>
          </span>
          <input
            type="range"
            min={0}
            max={max}
            value={value ?? 0}
            onInput={e => {
              const v = Number(e.currentTarget.value);
              on(i => {
                i[f.key] = v;
              });
            }}
          />
        </label>
      );
    case 'number':
      return (
        <label class="f">
          <span class="l">{f.label}</span>
          <input
            type="number"
            min={1}
            value={value}
            onInput={e => {
              const v = Number(e.currentTarget.value);
              if (v > 0)
                on(i => {
                  i[f.key] = v;
                });
            }}
          />
        </label>
      );
    case 'language':
      return (
        <label class="f">
          <span class="l">{f.label}</span>
          <select value={String(value)} onChange={e => put(e.currentTarget.value)}>
            {typeof value === 'number' && <option value={String(value)}>{value}/10</option>}
            {opt.languageLevels.map(x => (
              <option value={x}>{pretty(x)}</option>
            ))}
          </select>
        </label>
      );
    case 'icon':
      return (
        <Text
          label={f.label}
          hint={f.hint}
          value={value}
          on={v => put(v.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
          extra={
            <a href="https://lucide.dev/icons" target="_blank" rel="noreferrer">
              find one
            </a>
          }
        />
      );
    default:
      return <Text label={f.label} hint={f.hint} area={f.kind === 'area'} value={value} on={put} />;
  }
}

export function Fold({
  title,
  sub,
  tools,
  children,
  open,
}: {
  title: string;
  sub?: string;
  tools?: ComponentChildren;
  children: ComponentChildren;
  open?: boolean;
}) {
  const [is, setIs] = useState(!!open);
  return (
    <div class={`fold${is ? ' open' : ''}`}>
      <div class="fh">
        <button type="button" class="ft" aria-expanded={is} onClick={() => setIs(!is)}>
          <span class="chev" aria-hidden="true">
            ›
          </span>
          <span class="tt">{title}</span>
          {sub && <span class="sub">{sub}</span>}
        </button>
        {tools}
      </div>
      {is && <div class="fb">{children}</div>}
    </div>
  );
}
