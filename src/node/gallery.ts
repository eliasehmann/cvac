import { tabIcon } from './files.ts';

export interface Design {
  name: string;
  about: string;
  for: string;
  colors: string[];
}

/**
 * The design browser. Previews are at preview/<sample|mine>/<name>-<color>.html.
 * "live" is the one in cvac dev, "files" is written by cvac gallery, "samples" has no CV of the visitor's: the public demo.
 */
export function galleryHtml(designs: Design[], mode: 'live' | 'files' | 'samples'): string {
  const live = mode === 'live';
  const title =
    mode === 'samples'
      ? '<div style="margin-right:auto"><h1>cvac designs</h1><p>Write your CV once in YAML, get a website and a PDF in any of these.</p></div><a class="btn" href="https://github.com/eliasehmann/cvac">Get cvac on GitHub</a>'
      : '<h1 style="margin-right:auto">Choose a design</h1>';
  const who =
    mode === 'samples'
      ? ''
      : '<div class="seg" id="who"><button data-v="sample" aria-pressed="true">Sample people</button><button data-v="mine" aria-pressed="false">Your CV</button></div>';
  const data = JSON.stringify(designs).replaceAll('<', '\\u003c');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>cvac designs</title>${tabIcon}<style>
:root{--bg:#f3f3f5;--fg:#15161a;--mut:#6a6d76;--line:#dcdde2;--pill:#fff;color-scheme:light}
@media(prefers-color-scheme:dark){:root{--bg:#131417;--fg:#f2f2f4;--mut:#979aa4;--line:#303238;--pill:#26282d;color-scheme:dark}}
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}body{background:var(--bg);color:var(--fg);font:15px/1.45 system-ui,sans-serif;padding:clamp(1.25rem,4vw,4rem)}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}:focus-visible{outline:2px solid #3b6cff;outline-offset:3px}
h1{font-size:2.2rem;font-weight:600;letter-spacing:-.04em;line-height:1.1}.top{display:flex;flex-wrap:wrap;gap:1.25rem;justify-content:space-between;align-items:center;margin-bottom:2.5rem}
.seg{display:flex;gap:2px;background:var(--line);padding:3px;border-radius:99px}.seg button{padding:.4rem 1rem;border-radius:99px}.seg [aria-pressed=true]{background:var(--pill);font-weight:600}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,24rem),1fr));gap:3rem 2.5rem}
.top p{color:var(--mut);margin-top:.4rem}.card{display:flex;flex-direction:column;width:100%;text-align:left}.frame{display:block;width:100%;position:relative;overflow:hidden;aspect-ratio:1072/1516;border-radius:6px;background:var(--pill);box-shadow:0 1px 3px rgb(0 0 0/.14),0 14px 40px rgb(0 0 0/.12);transition:transform .25s,box-shadow .25s}.card:hover .frame{transform:translateY(-6px);box-shadow:0 1px 3px rgb(0 0 0/.14),0 30px 70px rgb(0 0 0/.24)}
.frame iframe{position:absolute;top:0;left:0;width:1072px;height:1516px;border:0;transform-origin:0 0;pointer-events:none}.cap{display:flex;width:100%;justify-content:space-between;gap:1rem;margin-top:1.1rem}.cap b{display:block;text-transform:capitalize;font-size:1.1rem;font-weight:600}.cap i{font-style:normal;color:var(--mut)}.for{white-space:nowrap}
.sw{display:flex;gap:.45rem;align-items:center}.sw button{width:1.35rem;height:1.35rem;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgb(0 0 0/.12)}.sw [aria-pressed=true]{outline:2px solid var(--fg);outline-offset:2px}
.view{position:fixed;inset:0;background:var(--bg);display:flex;flex-direction:column}.bar{display:flex;flex-wrap:wrap;gap:.6rem 1.1rem;align-items:center;padding:.8rem 1.2rem;border-bottom:1px solid var(--line)}.sp{flex:1}.name{font-weight:600;text-transform:capitalize}.btn{background:var(--fg);color:var(--bg);padding:.45rem 1.1rem;border-radius:99px;font-weight:600;text-decoration:none}.alt{background:var(--line);color:inherit}
.stage{flex:1;min-height:0;display:grid;justify-items:center}.stage iframe{width:100%;height:100%;border:0;background:var(--pill)}.stage.phone iframe{width:390px;max-width:100%}
@media(max-width:500px){#size{display:none}}
@media(prefers-reduced-motion:reduce){.frame{transition:none}}
</style></head><body>
<header class="top">${title}${live ? '<a class="btn" href="../editor/">Edit your CV</a>' : ''}<a class="btn alt" href="elements.html">All elements</a>${who}</header>
<main class="grid" id="grid"></main>
<section class="view" id="view" hidden aria-label="Design preview"><div class="bar"><button id="back">← All designs</button><span class="name" id="name"></span><div class="sw" id="sw"></div><span class="sp"></span><div class="seg" id="size"><button data-v="" aria-pressed="true">Desktop</button><button data-v="phone" aria-pressed="false">Phone</button></div>${live ? '<a class="btn alt" id="pdf" target="_blank">Open PDF</a>' : ''}<button class="btn" id="use">Use this design</button></div><div class="stage" id="stage"><iframe id="full" title="Full preview"></iframe></div></section>
<script>
const designs=${data},$=id=>document.getElementById(id);let who='sample',cur=0,color=designs[0].colors[0];
const src=(d,c)=>'preview/'+who+'/'+d.name+'-'+c.slice(1)+'.html';
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const ro=new ResizeObserver(es=>es.forEach(e=>e.target.firstChild.style.transform='scale('+e.contentRect.width/1072+')'));
function grid(){ro.disconnect();$('grid').replaceChildren(...designs.map((d,k)=>{const b=el('button','card'),f=el('span','frame'),i=el('iframe');i.loading='lazy';i.tabIndex=-1;i.title=d.name+' preview';i.src=src(d,d.colors[0]);f.append(i);const c=el('span','cap'),l=el('span');l.append(el('b','',d.name),el('i','',d.about));c.append(l,el('i','for',d.for));b.append(f,c);b.onclick=()=>{history.pushState({opened:true},'','#'+d.name);show(k,d.colors[0])};ro.observe(f);return b}))}
function show(k,c){cur=k;color=c;const d=designs[k];$('view').hidden=false;document.body.style.overflow='hidden';$('full').contentWindow.location.replace(new URL(src(d,c),location.href));$('name').textContent=d.name;$('use').textContent='Use this design';if($('pdf'))$('pdf').href=src(d,c).replace('.html','.pdf');
 $('sw').replaceChildren(...d.colors.map(x=>{const b=el('button');b.style.setProperty('--c',x);b.title=x;b.setAttribute('aria-label','Color '+x);b.setAttribute('aria-pressed',x===c);b.onclick=()=>show(k,x);return b}))}
const hide=()=>{$('view').hidden=true;document.body.style.overflow=''};
// An opened design has its own address, so the browser's back button closes it and a link to it works.
const route=()=>{const k=designs.findIndex(d=>'#'+d.name===location.hash);if(k<0)hide();else show(k,designs[k].colors[0])};
const close=()=>{if(history.state?.opened)history.back();else{history.replaceState(null,'',location.pathname+location.search);hide()}};$('back').onclick=close;addEventListener('popstate',route);
const seg=(id,fn)=>$(id).onclick=e=>{const b=e.target.closest('button');if(!b)return;for(const x of $(id).children)x.setAttribute('aria-pressed',x===b);fn(b.dataset.v)};
if($('who'))seg('who',v=>{who=v;grid()});seg('size',v=>$('stage').className='stage '+v);
$('use').onclick=async()=>{if($('pdf')){location.href='../editor/?theme='+designs[cur].name+'&color='+encodeURIComponent(color);return}const t='theme: '+designs[cur].name+'\\ncolor: "'+color+'"';try{await navigator.clipboard.writeText(t);$('use').textContent='Copied, paste into design.yaml'}catch{$('use').textContent='In design.yaml: '+t.replace('\\n',', ')}};
addEventListener('keydown',e=>{if($('view').hidden)return;if(e.key==='Escape')close();const s=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(s){const k=(cur+s+designs.length)%designs.length;history.replaceState(history.state,'','#'+designs[k].name);show(k,designs[k].colors[0])}});
grid();route();${live ? "\nnew EventSource('/events').addEventListener('change',()=>{if(who==='mine')grid();if(!$('view').hidden)show(cur,color)});" : ''}
</script></body></html>`;
}
