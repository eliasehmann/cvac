import type { ComponentChildren } from 'preact';
import { Btn, FieldForm, Fold, Pick, Text } from './controls.tsx';
import { clone, forms, idOf, itemTitle, move, type Obj, type P, pretty, set } from './model.ts';

export function Content({ st, edit, opt, fail }: P & { fail: (t: string) => void }) {
  const b = st.cv.person as Obj,
    sections = st.cv.sections as Obj[];
  const side: string[] = st.design.side ?? sections.filter(x => (opt.sideTypes as readonly string[]).includes(x.type)).map(idOf);
  const f = (k: string) => (v: string) => edit(s => set(s.cv.person, k, v));
  const Lock = ({ of: k }: { of: string }) => {
    const on = (b.private ?? []).includes(k);
    return (
      <button
        type="button"
        class={`lock${on ? ' on' : ''}`}
        title={on ? 'Only in the PDF. Click to show it on the website too.' : 'Shown everywhere. Click to keep it off the website.'}
        onClick={e => {
          e.preventDefault();
          edit(s => {
            const p: string[] = s.cv.person.private ?? [];
            set(s.cv.person, 'private', on ? p.filter(x => x !== k) : [...p, k]);
          });
        }}
      >
        {on ? 'PDF only' : 'everywhere'}
      </button>
    );
  };
  async function upload(file?: File) {
    if (!file) return;
    const r = await (
      await fetch('api/photo', { method: 'POST', headers: { 'content-type': file.type, 'x-cvac': '1' }, body: file })
    ).json();
    if (r.error) fail(`Photo not saved: ${r.error}`);
    else
      edit(s => {
        s.cv.person.photo = r.name;
      });
  }
  const remove = (i: number) =>
    edit(s => {
      const id = idOf(s.cv.sections[i]);
      s.cv.sections.splice(i, 1);
      if (s.design.side) s.design.side = s.design.side.filter((x: string) => x !== id);
      if (s.design.show) {
        delete s.design.show[id];
        set(s.design, 'show', Object.keys(s.design.show).length ? s.design.show : '');
      }
    });
  const add = (type: string) =>
    edit(s => {
      const used = new Set(s.cv.sections.map(idOf));
      let id = type;
      for (let n = 2; used.has(id); n++) id = `${type}-${n}`;
      const text =
        type === 'profile'
          ? { text: 'Write something about yourself.' }
          : type === 'quote'
            ? { text: 'What someone said about you.', by: 'Who said it' }
            : { items: [clone(forms[type]?.blank ?? {})] };
      s.cv.sections.push({ type, ...(id !== type && { id }), ...text });
      if (s.design.side && (opt.sideTypes as readonly string[]).includes(type)) s.design.side.push(id);
    });
  const profiles = Object.entries(b.profiles ?? {}) as [string, string][];
  return (
    <>
      <Fold title="About you" sub={b.name} open>
        <Text
          label="Name"
          value={b.name}
          on={v =>
            edit(s => {
              s.cv.person.name = v;
            })
          }
        />
        <Text label="Job title" value={b.headline} on={f('headline')} />
        <label class="f">
          <span class="l">
            Photo
            <Lock of="photo" />
          </span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => void upload(e.currentTarget.files?.[0])} />
        </label>
        <Text label="Email" value={b.email} on={f('email')} extra={<Lock of="email" />} />
        <Text label="Phone" value={b.phone} on={f('phone')} extra={<Lock of="phone" />} />
        <Text label="Address" area value={b.address} on={f('address')} extra={<Lock of="address" />} />
        <Text label="Birthday and place" area value={b.born} on={f('born')} extra={<Lock of="born" />} />
        <label class="c">
          <input
            type="checkbox"
            checked={!!b.signature}
            onChange={e => {
              const v = e.currentTarget.checked;
              edit(s => set(s.cv.person, 'signature', v || ''));
            }}
          />
          Signature at the end
        </label>
        {b.signature && (
          <Text
            label="Place and date"
            hint="Berlin, 01.02.2026"
            value={b.signature.place}
            on={v =>
              edit(s => {
                s.cv.person.signature = v ? { ...(s.cv.person.signature === true ? {} : s.cv.person.signature), place: v } : true;
              })
            }
          />
        )}
      </Fold>
      <Fold title="Links" sub={[...profiles.map(p => p[0]), ...(b.links ?? []).map((x: Obj) => x.label)].join(', ')}>
        {profiles.map(([n, v]) => (
          <div class="row">
            <Text
              label={pretty(n)}
              value={v}
              on={x =>
                edit(s => {
                  s.cv.person.profiles[n] = x;
                })
              }
            />
            <Btn
              title={`Remove ${n}`}
              on={() =>
                edit(s => {
                  delete s.cv.person.profiles[n];
                  set(s.cv.person, 'profiles', Object.keys(s.cv.person.profiles).length ? s.cv.person.profiles : '');
                })
              }
            >
              ×
            </Btn>
          </div>
        ))}
        <select
          class="add"
          aria-label="Add a profile"
          value=""
          onChange={e => {
            const n = e.currentTarget.value;
            e.currentTarget.value = '';
            if (n)
              edit(s => {
                s.cv.person.profiles = { ...s.cv.person.profiles, [n]: n === 'mastodon' ? '@name@example.social' : 'your-name' };
              });
          }}
        >
          <option value="">+ Add a profile</option>
          {opt.networks
            .filter(n => !profiles.some(p => p[0] === n))
            .map(n => (
              <option value={n}>{pretty(n)}</option>
            ))}
        </select>
        {(b.links ?? []).map((x: Obj, i: number) => (
          <div class="row">
            <div class="two">
              <Text
                label="Text"
                value={x.label}
                on={v =>
                  edit(s => {
                    s.cv.person.links[i].label = v;
                  })
                }
              />
              <Text
                label="Address"
                value={x.url}
                on={v =>
                  edit(s => {
                    s.cv.person.links[i].url = v;
                  })
                }
              />
            </div>
            <Btn
              title="Remove link"
              on={() =>
                edit(s =>
                  set(
                    s.cv.person,
                    'links',
                    s.cv.person.links.filter((_: Obj, j: number) => j !== i),
                  ),
                )
              }
            >
              ×
            </Btn>
          </div>
        ))}
        <button
          type="button"
          class="add"
          onClick={() =>
            edit(s => {
              s.cv.person.links = [...(s.cv.person.links ?? []), { label: 'my website', url: 'https://example.com' }];
            })
          }
        >
          + Add a website
        </button>
      </Fold>
      <h2>Sections</h2>
      {sections.map((x, n) => (
        <SectionForm
          key={idOf(x)}
          {...{ n, st, edit, opt, side }}
          tools={
            <>
              <Btn
                title="Move up"
                off={n === 0}
                on={() =>
                  edit(s => {
                    s.cv.sections = move(s.cv.sections, n, -1);
                  })
                }
              >
                ↑
              </Btn>
              <Btn
                title="Move down"
                off={n === sections.length - 1}
                on={() =>
                  edit(s => {
                    s.cv.sections = move(s.cv.sections, n, 1);
                  })
                }
              >
                ↓
              </Btn>
              <Btn title="Delete section" on={() => remove(n)}>
                ×
              </Btn>
            </>
          }
        />
      ))}
      <select
        class="add"
        aria-label="Add a section"
        value=""
        onChange={e => {
          const type = e.currentTarget.value;
          e.currentTarget.value = '';
          if (type) add(type);
        }}
      >
        <option value="">+ Add a section</option>
        {opt.sectionTypes.map(x => (
          <option value={x}>{pretty(x)}</option>
        ))}
      </select>
    </>
  );
}

export function SectionForm({ n, st, edit, opt, side, tools }: P & { n: number; side: string[]; tools: ComponentChildren }) {
  const s = st.cv.sections[n] as Obj,
    id = idOf(s),
    items = (s.items ?? []) as Obj[],
    form = forms[s.type];
  const shown = (opt.elements as Record<string, readonly string[]>)[s.type] ?? [];
  const change = (fn: (x: Obj) => void) => edit(x => fn(x.cv.sections[n]));
  return (
    <Fold title={s.title ?? pretty(s.type)} sub={side.includes(id) ? 'side' : ''} tools={tools}>
      <div class="two">
        <Text label="Heading" hint={pretty(s.type)} value={s.title} on={v => change(x => set(x, 'title', v))} />
        <label class="f">
          <span class="l">Place</span>
          <select
            value={side.includes(id) ? 'side' : 'main'}
            onChange={e => {
              const v = e.currentTarget.value;
              edit(x => {
                x.design.side = v === 'side' ? [...side, id] : side.filter(y => y !== id);
              });
            }}
          >
            <option value="main">Main column</option>
            <option value="side">Side column</option>
          </select>
        </label>
      </div>
      {shown.length > 1 && (
        <Pick
          label="Show as"
          value={st.design.show?.[id]}
          all={shown}
          auto="Design's choice"
          on={v =>
            edit(x => {
              const m = { ...x.design.show };
              if (v) m[id] = v;
              else delete m[id];
              set(x.design, 'show', Object.keys(m).length ? m : '');
            })
          }
        />
      )}
      {!form ? (
        <>
          <Text
            label="Text"
            area
            value={s.text}
            on={v =>
              change(x => {
                x.text = v;
              })
            }
          />
          {s.type === 'quote' && <Text label="Who said it" value={s.by} on={v => change(x => set(x, 'by', v))} />}
        </>
      ) : (
        <>
          {items.map((it, i) => (
            <Fold
              title={itemTitle(it)}
              sub={it.org ?? ''}
              tools={
                <>
                  <Btn
                    title="Move up"
                    off={i === 0}
                    on={() =>
                      change(x => {
                        x.items = move(x.items, i, -1);
                      })
                    }
                  >
                    ↑
                  </Btn>
                  <Btn
                    title="Move down"
                    off={i === items.length - 1}
                    on={() =>
                      change(x => {
                        x.items = move(x.items, i, 1);
                      })
                    }
                  >
                    ↓
                  </Btn>
                  <Btn
                    title="Delete"
                    off={items.length === 1}
                    on={() =>
                      change(x => {
                        x.items.splice(i, 1);
                      })
                    }
                  >
                    ×
                  </Btn>
                </>
              }
            >
              {it.periods && <p class="hint">This entry has several time periods. Edit them in cv.yaml.</p>}
              {form.fields
                .filter(x => !(it.periods && ['start', 'end'].includes(x.key)))
                .map(x => (
                  <FieldForm
                    field={x}
                    item={it}
                    opt={opt}
                    max={s.type === 'skills' ? (s.max ?? 10) : 10}
                    on={fn => change(y => fn(y.items[i]))}
                  />
                ))}
            </Fold>
          ))}
          <button
            type="button"
            class="add"
            onClick={() =>
              change(x => {
                if (x.type === 'experience') x.items.unshift(clone(form.blank));
                else x.items.push(clone(form.blank));
              })
            }
          >
            + Add
          </button>
        </>
      )}
    </Fold>
  );
}
