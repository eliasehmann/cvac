import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Content } from './content.tsx';
import { Design, pickTheme } from './design.tsx';
import { clone, type Obj, type State } from './model.ts';
import type { Options } from './server.ts';

function App() {
  const [opt, setOpt] = useState<Options | undefined>(undefined);
  const [st, setSt] = useState<State | undefined>(undefined);
  const [tab, setTab] = useState<'content' | 'design'>('content');
  const [view, setView] = useState<'web' | 'phone'>('web');
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: 'All changes saved' });
  const stRef = useRef<State | undefined>(undefined);
  stRef.current = st;
  const past = useRef<State[]>([]);
  const timer = useRef<number>(0),
    last = useRef(0),
    field = useRef<Element | null>(null),
    saving = useRef(false),
    again = useRef<State | undefined>(undefined),
    // The version of the files the editor last read or wrote. A save from an older version is refused, so edits made elsewhere survive.
    version = useRef<string | undefined>(undefined),
    // A change waits a moment before it is saved, so typing doesn't save every letter.
    pending = useRef(false);
  const frames = [useRef<HTMLIFrameElement>(null), useRef<HTMLIFrameElement>(null)] as const;
  const [front, setFront] = useState(0);
  const frontRef = useRef<0 | 1>(0);

  /** Reads both files from disk. */
  async function load(): Promise<{ state: State; options: Options } | undefined> {
    const r = await (await fetch('api/state')).json();
    if (r.error) {
      setStatus({ text: r.error, bad: true });
      return undefined;
    }
    const { options, version: v, ...state } = r;
    state.cv ??= { cvac: 1 };
    state.cv.person ??= { name: 'Your name' };
    state.cv.sections ??= [];
    state.design ??= { cvac: 1 };
    version.current = v;
    return { state, options };
  }
  /** Takes the files as they are on disk now, after someone changed them outside the editor. */
  async function reload(text: string, bad = false) {
    clearTimeout(timer.current);
    pending.current = false;
    again.current = undefined;
    const r = await load();
    if (!r) return;
    past.current = [];
    stRef.current = r.state;
    setSt(r.state);
    setStatus({ text, bad });
    refresh();
  }

  useEffect(() => {
    void (async () => {
      const r = await load();
      if (!r) return;
      const { state, options } = r;
      setOpt(options);
      setSt(state);
      const t = new URLSearchParams(location.search),
        theme = t.get('theme');
      if (theme && options.themes.some((x: Obj) => x.name === theme)) {
        const n = clone(state);
        pickTheme(n.design, theme, t.get('color') ?? undefined);
        change(n, state);
        history.replaceState(null, '', './');
        setTab('design');
      }
      refresh();
    })();
    // When cv.yaml or design.yaml change on disk, show the change, unless the editor is about to save its own.
    const events = new EventSource('/events');
    events.addEventListener('change', () => {
      void (async () => {
        // The editor's own save also changes the files. And a save that is still to come will be refused and then take the files from disk.
        if (saving.current || pending.current || again.current) return;
        const r = await fetch('api/state').then(
          x => x.json(),
          () => undefined,
        );
        if (!r || r.error || r.version === version.current || saving.current || pending.current) {
          refresh();
          return;
        }
        void reload('Updated from the files on disk');
      })();
    });
    return () => events.close();
  }, []);

  /** Loads the new version behind the old one, so the preview never flashes. */
  function refresh() {
    const back = frontRef.current === 0 ? 1 : 0,
      b = frames[back].current,
      f = frames[frontRef.current].current;
    if (!b) {
      setTimeout(refresh, 50);
      return;
    }
    b.onload = () => {
      try {
        b.contentWindow?.scrollTo(0, f?.contentWindow?.scrollY ?? 0);
      } catch {
        /* not loaded yet */
      }
      frontRef.current = back;
      setFront(back);
    };
    b.src = `api/preview?t=${Date.now()}`;
  }
  async function save(s: State) {
    pending.current = false;
    if (saving.current) {
      again.current = s;
      return;
    }
    saving.current = true;
    setStatus({ text: 'Saving…' });
    try {
      const r = await (
        await fetch('api/state', {
          method: 'PUT',
          headers: { 'content-type': 'application/json', 'x-cvac': '1' },
          body: JSON.stringify({ ...s, version: version.current }),
        })
      ).json();
      if (r.conflict) {
        saving.current = false;
        await reload('Not saved: cv.yaml changed in another program. The editor now shows that version.', true);
        return;
      }
      if (r.error)
        setStatus({
          text:
            'Not saved: ' +
            r.error
              .split('\n')
              .slice(0, 2)
              .join(' ')
              .replace(/^\S+\s+/, ''),
          bad: true,
        });
      else {
        version.current = r.version;
        setStatus({ text: 'All changes saved' });
        refresh();
      }
    } catch {
      setStatus({ text: 'Not saved: the preview server is not running', bad: true });
    }
    saving.current = false;
    if (again.current) {
      const n = again.current;
      again.current = undefined;
      void save(n);
    }
  }
  function change(next: State, prev: State) {
    const now = Date.now();
    // Typing in one field is a single undo step. Everything else is its own step.
    const el = document.activeElement;
    const typing = el?.matches('input:not([type=checkbox]):not([type=file]),textarea') && el === field.current && now - last.current < 1500;
    if (!typing) past.current = [...past.current.slice(-60), prev];
    last.current = now;
    field.current = el;
    stRef.current = next;
    setSt(next);
    setStatus({ text: 'Saving…' });
    clearTimeout(timer.current);
    pending.current = true;
    timer.current = window.setTimeout(() => void save(next), 450);
  }
  function undo() {
    const p = past.current.pop();
    if (p) {
      last.current = 0;
      stRef.current = p;
      setSt(p);
      clearTimeout(timer.current);
      void save(p);
    }
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key === 'z' &&
        !(e.target as HTMLElement).matches('input:not([type=range]):not([type=checkbox]),textarea')
      ) {
        e.preventDefault();
        undo();
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  if (!st || !opt) return <p class="load">{status.bad ? status.text : 'Opening your CV…'}</p>;
  const edit = (fn: (s: State) => void) => {
    const now = stRef.current ?? st;
    const n = clone(now);
    fn(n);
    change(n, now);
  };
  return (
    <div class="app">
      <header class="bar">
        <a class="home" href="../gallery/">
          ← Designs
        </a>
        <span class={`st${status.bad ? ' bad' : ''}`} role="status">
          {status.text}
        </span>
        <span class="sp" />
        <button type="button" class="tb" disabled={!past.current.length} onClick={undo}>
          Undo
        </button>
        <div class="seg">
          <button type="button" aria-pressed={view === 'web'} onClick={() => setView('web')}>
            Desktop
          </button>
          <button type="button" aria-pressed={view === 'phone'} onClick={() => setView('phone')}>
            Phone
          </button>
        </div>
        <a class="cta" href="../cv.pdf" target="_blank" rel="noopener">
          Open PDF
        </a>
      </header>
      <aside class="panel">
        <div class="seg tabs">
          <button type="button" aria-pressed={tab === 'content'} onClick={() => setTab('content')}>
            Content
          </button>
          <button type="button" aria-pressed={tab === 'design'} onClick={() => setTab('design')}>
            Design
          </button>
        </div>
        <div class="scroll">
          {tab === 'content' ? (
            <Content st={st} edit={edit} opt={opt} fail={t => setStatus({ text: t, bad: true })} />
          ) : (
            <Design st={st} edit={edit} opt={opt} />
          )}
        </div>
      </aside>
      <main class={`stage ${view}`}>
        {([0, 1] as const).map(i => (
          <iframe ref={frames[i]} title="Preview" class={front === i ? 'on' : ''} tabIndex={front === i ? 0 : -1} />
        ))}
      </main>
    </div>
  );
}

render(<App />, document.getElementById('app') as HTMLElement);
