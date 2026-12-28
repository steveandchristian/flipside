// Saves on this device first, then syncs to a private GitHub repository (same approach as family-workouts).
// Layout there: albums.json = {docs:{<id>:{t:time changed, v:album, or null when deleted}}} and art/<name>.jpg.
// The newest change to an album wins. Sample albums never leave the device.
{
const API='https://api.github.com',enc=s=>{const b=new TextEncoder().encode(s);let o='';for(let i=0;i<b.length;i+=8192)o+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(o)};
const fail=(code,wait)=>Object.assign(Error(code),{code,wait});
const db=new Promise(ok=>{try{const r=indexedDB.open('disc-library',1);r.onupgradeneeded=()=>['cfg','docs','art'].forEach(n=>r.result.createObjectStore(n));r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>ok(null)}catch{ok(null)}});
const tx=async(s,m,f)=>{const d=await db;if(!d)return;return new Promise((ok,no)=>{const t=d.transaction(s,m),r=f(t.objectStore(s));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})};
const dump=async s=>{const k=await tx(s,'readonly',o=>o.getAllKeys())||[],v=await tx(s,'readonly',o=>o.getAll())||[];return Object.fromEntries(k.map((x,i)=>[x,v[i]]))};
let E={},A={},cfg={},sha='',busy=false,again=false,timer=0,note=()=>{},changed=()=>{};
const state={code:'local',pending:0,durable:true};
const waiting=()=>Object.values(E).filter(e=>!e.s&&!e.v?.sample).length;
const tell=code=>{state.code=code;state.pending=waiting();note(state)};
async function call(url,o={},c=cfg){let r;
 try{r=await fetch(API+url,{...o,cache:'no-store',headers:{Authorization:'Bearer '+c.key,'X-GitHub-Api-Version':'2022-11-28',Accept:'application/vnd.github+json',...o.headers}})}catch{throw fail('offline')}
 if(r.ok)return r;if(r.status===401)throw fail('key');
 if(r.status===429||r.status===403&&(r.headers.get('retry-after')||r.headers.get('x-ratelimit-remaining')==='0'))throw fail('limit',3e5);
 if(r.status===403)throw fail('write');if(r.status===404)throw fail(o.method==='PUT'?'write':'missing');
 if(r.status===409||r.status===422)throw fail('conflict');throw fail('offline')}
const raw={headers:{Accept:'application/vnd.github.raw+json'}},file=p=>`/repos/${cfg.repo}/contents/${p}`;
const toUrl=b=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(new Blob([b],{type:'image/jpeg'}))});
async function pull(){
 let l;try{l=await(await call(`/repos/${cfg.repo}/contents`)).json()}catch(e){if(e.code!=='missing')throw e;await call('/repos/'+cfg.repo);l=[]}
 const f=l.find(f=>f.name==='albums.json');
 if(f&&f.sha!==sha){const d=JSON.parse(await(await call(`/repos/${cfg.repo}/git/blobs/${f.sha}`,raw)).text());let hit=false;
  for(const id in d.docs){const a=d.docs[id],b=E[id];if(!b||a.t>b.t){E[id]={t:a.t,v:a.v,s:1};await tx('docs','readwrite',s=>s.put(E[id],id));hit=true}else if(b.t===a.t)b.s=1;else b.s=0}
  sha=f.sha;if(hit)changed()}
 let got=0;for(const n of names())if(!A[n]){try{A[n]={d:await toUrl(await(await call(file('art/'+n),raw)).arrayBuffer()),s:1};await tx('art','readwrite',s=>s.put(A[n],n));if(++got%8===0)changed()}catch(e){if(e.code!=='missing')throw e}}
 if(got)changed()}
const names=()=>Object.values(E).flatMap(e=>e.v&&!e.v.sample?[e.v.front,e.v.back]:[]).filter(n=>/^[\w-]+\.jpg$/.test(n||''));
async function push(){
 for(const n of names())if(A[n]&&!A[n].s){try{await call(file('art/'+n),{method:'PUT',body:JSON.stringify({message:'Artwork',content:A[n].d.split(',')[1]})})}catch(e){if(e.code!=='conflict')throw e;await call(file('art/'+n))}A[n].s=1;await tx('art','readwrite',s=>s.put(A[n],n))}
 if(!waiting())return;
 const l=Object.entries(E).filter(([,e])=>!e.v?.sample),was=new Map(l.map(([k,e])=>[k,e.t]));
 const r=await(await call(file('albums.json'),{method:'PUT',body:JSON.stringify({message:'Update albums',content:enc(JSON.stringify({docs:Object.fromEntries(l.map(([k,e])=>[k,{t:e.t,v:e.v}]))})),...(sha?{sha}:{})})})).json();
 sha=r.content.sha;for(const[k,t]of was)if(E[k]?.t===t){E[k].s=1;await tx('docs','readwrite',s=>s.put(E[k],k))}}
const plan=ms=>{clearTimeout(timer);timer=setTimeout(sync,ms)};
async function sync(){
 if(!cfg.key)return tell('local');if(busy){again=true;return}busy=true;clearTimeout(timer);let st='ok',wait=6e4;tell('busy');
 try{for(let n=0;;n++)try{await pull();await push();break}catch(e){if(e.code!=='conflict'||n>4)throw e;sha='';await new Promise(r=>setTimeout(r,300+Math.random()*900))}}
 catch(e){st=e.code||'offline';wait=e.wait||(st==='offline'?2e4:3e5)}
 busy=false;tell(st);if(again){again=false;wait=1000}if(!document.hidden||waiting())plan(wait)}
window.store={state,
 async start(onChange,onState){changed=onChange;note=onState;state.durable=!!await db;cfg=await tx('cfg','readonly',s=>s.get('cfg'))||{};E=await dump('docs');A=await dump('art');
  if(!cfg.seeded&&!cfg.key&&window.SAMPLES){for(const v of SAMPLES)await this.put(v);cfg.seeded=1;await tx('cfg','readwrite',s=>s.put(cfg,'cfg'))}
  navigator.storage?.persist?.().catch(()=>{});addEventListener('online',sync);document.addEventListener('visibilitychange',()=>document.hidden||sync());sync()},
 all:()=>Object.values(E).map(e=>e.v).filter(Boolean),get:id=>E[id]?.v,art:n=>A[n]?.d,
 async put(v){const e=E[v.id]={t:Math.max(Date.now(),(E[v.id]?.t||0)+1),v,s:0};await tx('docs','readwrite',s=>s.put(e,v.id));if(cfg.key)plan(800)},
 async del(id){const v=E[id]?.v;if(v?.sample){delete E[id];await tx('docs','readwrite',s=>s.delete(id));return}const e=E[id]={t:Date.now(),v:null,s:0};await tx('docs','readwrite',s=>s.put(e,id));if(cfg.key)plan(5000)},
 async addArt(id,side,d){const n=`${id}-${side}-${Date.now().toString(36)}.jpg`;A[n]={d,s:0};await tx('art','readwrite',s=>s.put(A[n],n));return n},
 async clearSamples(){for(const v of this.all())if(v.sample)await this.del(v.id)},
 // checks the key works and that the repository is private before keeping it
 async connect(repo,key){const c={...cfg,repo:repo.trim().replace(/^https?:\/\/(www\.)?github\.com\//,'').replace(/\/+$|\.git$/g,''),key:key.trim()};
  if(!/^[\w.-]+\/[\w.-]+$/.test(c.repo))throw fail('name');const r=await(await call('/repos/'+c.repo,{},c)).json();if(!r.private)throw fail('public');
  cfg=c;sha='';for(const e of Object.values(E))e.s=0;for(const a of Object.values(A))a.s=0;await tx('cfg','readwrite',s=>s.put(cfg,'cfg'));await this.clearSamples();changed();sync()},
 async disconnect(){delete cfg.key;await tx('cfg','readwrite',s=>s.put(cfg,'cfg'));clearTimeout(timer);tell('local')},
 repo:()=>cfg.repo||'',connected:()=>!!cfg.key,sync};
}
