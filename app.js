{
const NAME='Flipside'; // the one place to change the app's name, with the <title> and <h1> in index.html
const show=d=>{d.showModal();d.focus()}; // focus the page itself, so Close isn't ringed as if selected
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt()};`);
const PREVIEW=!!window.claude||/claude/.test(location.hostname);
const ui={list:'own',fmt:'',view:'crate',sort:'artist',group:'',q:'',backs:false,at:''};
try{Object.assign(ui,JSON.parse(localStorage.getItem('disc-ui')||'{}'),{q:'',list:'own'})}catch{}
// Looking is the normal state. Editing is switched on when something has to change, and switches itself off after an hour without use.
const HOUR=36e5,editUsed=()=>{try{return+localStorage.getItem('disc-edit')||0}catch{return 0}},editStamp=t=>{try{localStorage.setItem('disc-edit',t)}catch{}};
let editing=Date.now()-editUsed()<HOUR,lastUse=editing?editUsed():0;
const showMode=()=>{document.body.classList.toggle('editing',editing);$('#mode').setAttribute('aria-checked',editing)};showMode();
const keepUi=()=>{try{localStorage.setItem('disc-ui',JSON.stringify(ui))}catch{}};
const bare=s=>String(s||'').replace(/^(the|a|an)\s+/i,''),cmp=(a,b)=>bare(a).localeCompare(bare(b),undefined,{numeric:true,sensitivity:'base'}),norm=s=>bare(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu,'');
const FMT={LP:'Record',CD:'CD'},CONDS=['Mint','Near mint','Very good plus','Very good','Good','Fair','Poor'];
/* artwork: his photo or the archive's scan, a sample drawing, or a plain typeset sleeve until there is one */
const wrap=(s,n)=>{const o=[''];for(const w of String(s).split(/\s+/)){if((o.at(-1)+' '+w).trim().length>n&&o.at(-1))o.push(w);else o[o.length-1]=(o.at(-1)+' '+w).trim()}return o};
const made={},artKey=(a,side)=>[a.id,side,a.title,a.artist,a.tracks?.length,a.pal?.join()].join('|');
function sleeve(a,side){const k=artKey(a,side);if(made[k])return made[k];const[bg,ink,ac]=a.pal||['#26262b','#ffffff','#ff4b2e'],T=(x,y,s,w,o='')=>`<text x="${x}" y="${y}" font-size="${s}" font-family='"Helvetica Neue",Arial,sans-serif' fill="${ink}" ${o}>${esc(w)}</text>`;let v=`<path fill="${bg}" d="M0 0h400v400H0z"/>`;
 if(side==='front')v+=`<circle cx="290" cy="290" r="170" fill="${ac}"/><circle cx="290" cy="290" r="52" fill="${bg}"/>`+wrap(a.title,13).slice(0,4).map((l,i)=>T(24,66+i*46,44,l,'font-weight="800"')).join('')+T(24,374,20,a.artist,'font-weight="700"');
 else{const t=a.tracks||[],half=a.format==='LP'?Math.ceil(t.length/2):t.length,line=(l,x,y0,off)=>l.slice(0,16).map((s,i)=>T(x,y0+i*(l.length>10?16:23),l.length>10?12:15,`${i+1+off}  ${s.length>22&&a.format==='LP'?s.slice(0,21)+'…':s}`)).join('');
  v+=`<path fill="${ac}" d="M0 0h400v12H0z"/>`+T(24,54,24,a.title.slice(0,30),'font-weight="800"')+T(24,78,15,a.artist.slice(0,44));
  v+=a.format==='LP'?T(24,122,14,t.length?'Side A':'','font-weight="800"')+line(t.slice(0,half),24,148,0)+T(212,122,14,t.length?'Side B':'','font-weight="800"')+line(t.slice(half),212,148,half):line(t,24,122,0);
  v+=T(24,376,12,[a.label,a.catno,a.year].filter(Boolean).join('   '));if(a.sample)v+=`<path fill="#fff" d="M292 318h86v62h-86z"/>`+Array.from({length:26},(_,i)=>`<path fill="#111" d="M${299+i*2.8} 325h${[1,1.9,.8,1.5][(i*7+a.title.length)%4]}v48h-2z"/>`).join('')}
 return made[k]='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="800" height="800">${v}</svg>`)}
const art=(a,side)=>a[side]&&store.art(a[side])||(/^https:\/\/(coverartarchive\.org|[\w-]+\.mzstatic\.com)\//.test(a[side]||'')&&a[side])||(side==='front'&&a.sample&&window.SAMPLE_ART?.[a.id])||sleeve(a,side);
const has=(a,side)=>!!(a[side]||a.sample);
// in the combined view a wanted album is a faded, empty sleeve with a label
const wanted=a=>ui.list==='all'&&a.list==='want';
const cover=(a,disc)=>`<span class="cov ${a.format==='CD'?'cd':'lp'}${wanted(a)?' want':''}" style="--lab:${esc((a.pal||[])[2]||'#ff4b2e')}">${disc&&!wanted(a)?'<span class="disc"></span>':''}<span class="flip"><img src="${esc(art(a,'front'))}" alt="" loading="lazy"><img src="${esc(art(a,'back'))}" alt="" loading="lazy"></span>${wanted(a)?'<span class="tag">Want</span>':''}</span>`;
const label=a=>esc(`${a.title} by ${a.artist}, ${FMT[a.format]||a.format}${wanted(a)?', wanted':''}`);
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]},ratio=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05)};
/* takes the page colours for an album from its cover */
async function palette(src){const i=new Image;await new Promise((ok,no)=>{i.onload=ok;i.onerror=no;i.src=src});const c=document.createElement('canvas');c.width=c.height=40;const g=c.getContext('2d');g.drawImage(i,0,0,40,40);const d=g.getImageData(0,0,40,40).data,b={};
 for(let k=0;k<d.length;k+=4){const p=[d[k],d[k+1],d[k+2]],id=p.map(v=>v>>5).join(),s=Math.max(...p)-Math.min(...p),e=b[id]??={n:0,w:0,s:[0,0,0]};e.n++;e.w+=1+s/70;p.forEach((v,j)=>e.s[j]+=v)}
 const l=Object.values(b).sort((x,y)=>y.w-x.w).map(e=>'#'+e.s.map(v=>Math.round(v/e.n).toString(16).padStart(2,'0')).join('')),bg=l[0],own=l.slice(0,14).find(h=>ratio(h,bg)>=6),ink=own||(ratio('#ffffff',bg)>=ratio('#111113',bg)?'#ffffff':'#111113');
 return{pal:[bg,ink,l.slice(0,10).find(h=>ratio(h,bg)>1.8&&h!==ink)||ink],flood:[bg,ink]}}
const flood=(el,a)=>{const f=a?.flood;if(f){el.style.setProperty('--bg',f[0]);el.style.setProperty('--ink',f[1])}else{el.style.removeProperty('--bg');el.style.removeProperty('--ink')}};
/* list building */
const inList=a=>ui.list==='all'||a.list===ui.list;
function picked(){const q=ui.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return store.all().filter(a=>inList(a)&&(!ui.fmt||a.format===ui.fmt)&&q.every(w=>[a.title,a.artist,a.genre,a.year,a.pressed,a.label,a.catno,a.barcode,a.place,a.loan,a.notes,...(a.tags||[]),...(a.tracks||[])].join(' ').toLowerCase().includes(w)))
 .sort((a,b)=>ui.sort==='year'?(a.year||9999)-(b.year||9999)||cmp(a.artist,b.artist):ui.sort==='rating'?(b.rating||0)-(a.rating||0)||cmp(a.artist,b.artist):ui.sort==='added'?b.added-a.added:cmp(a[ui.sort],b[ui.sort])||(a.year||0)-(b.year||0))}
function groups(l){if(!ui.group)return[['',l]];const m=new Map;for(const a of l){const k=ui.group==='decade'?a.year?Math.floor(a.year/10)*10+'s':'':ui.group==='list'?a.list==='want'?'Wanted':'Owned':ui.group==='format'?FMT[a.format]+'s':a[ui.group];for(const x of Array.isArray(k)?k.length?k:['']:[k||''])m.set(x,[...(m.get(x)||[]),a])}
 return[...m].sort((a,b)=>!a[0]-!b[0]||cmp(a[0],b[0]))}
const LIMIT=240;let shown=LIMIT,onScroll=null,current=null;
function render(){
 const l=picked(),all=store.all().filter(inList),n=f=>all.filter(a=>a.format===f).length,m=$('#main');
 $('#count').textContent=ui.list==='all'?`${all.filter(a=>a.list==='own').length} owned, ${all.filter(a=>a.list==='want').length} wanted`:ui.list==='want'?`${all.length} wanted`:`${n('LP')} record${n('LP')===1?'':'s'}, ${n('CD')} CD${n('CD')===1?'':'s'}`;
 document.body.classList.toggle('backs',ui.backs);$('#turn').setAttribute('aria-pressed',ui.backs);$('#turn').textContent=ui.backs?'Show fronts':'Show backs';
 for(const s of['fmt','view'])$$(`#${s} button`).forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===ui[s]));$$('nav [data-list]').forEach(b=>b.setAttribute('aria-current',b.dataset.list===ui.list));$('#sort').value=ui.sort;$('#group').value=ui.group;
 keepUi();onScroll=null;foot();$('#az').innerHTML='';$('#az').style.display='';document.body.classList.toggle('crate-on',ui.view==='crate'&&l.length>0);$('#az').className=ui.view==='crate'?'across':'';$('.pick:has(#group)').hidden=ui.view==='crate';
 if(!l.length){flood(document.documentElement);m.innerHTML=`<div class="none"><h2>${all.length?'Nothing matches':ui.list==='want'?'Nothing on the wishlist':'Your crate is empty'}</h2><p>${all.length?'Try fewer words, or switch back to all formats.':ui.list==='want'?editing?'Add the albums you’re still hunting for.':'Turn on Edit at the top to add one.':editing?'Scan a barcode or photograph a sleeve to add the first one.':'Turn on Edit at the top to add the first one.'}</p>${all.length||editing?`<button class="hot" id="none-go">${all.length?'Clear filters':'Add album'}</button>`:''}</div>`;if($('#none-go'))$('#none-go').onclick=()=>{if(all.length){ui.q=$('#q').value='';ui.fmt='';render()}else openAdd()};return}
 if(ui.view==='crate'){crate(l);return}
 flood(document.documentElement);const cols=Math.max(3,Math.min(8,Math.floor(innerWidth/215))),idx=['artist','title'].includes(ui.sort)&&!ui.group&&l.length>9;let left=shown;const big=new Set(l.filter(a=>a.rating===5).slice(0,Math.floor(l.length/6)).map(a=>a.id));
 m.innerHTML=`<div class="${ui.view==='wall'?'':'pad'} ${idx?'idx':''}">`+groups(l).map(([g,x])=>{const cut=x.slice(0,Math.max(0,left));left-=cut.length;if(!cut.length)return'';
  const h=ui.group?`<div class="${ui.view==='wall'?'pad':''}" style="padding-bottom:0"><h3 class="sec">${esc(g||'Not set')} <small>${x.length}</small></h3></div>`:'';
  if(ui.view==='wall')return h+`<div class="wall">${cut.map(a=>`<button data-id="${esc(a.id)}" class="${big.has(a.id)?'big':''}" aria-label="${label(a)}">${cover(a)}</button>`).join('')}</div>`;
  if(ui.view==='list')return h+`<div class="list">${cut.map(a=>`<button data-id="${esc(a.id)}">${cover(a)}<span><b>${esc(a.title)}</b>${esc(a.artist)}</span><span class="r">${wanted(a)?'<span class="tag">Want</span>':`${esc(a.year)}<br>${esc(FMT[a.format])}`}</span></button>`).join('')}</div>`;
  let o=h;for(let i=0;i<cut.length;i+=cols)o+=`<div class="ledge" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${cut.slice(i,i+cols).map(a=>`<button data-id="${esc(a.id)}" class="${a.format==='CD'?'cdb':''}" aria-label="${label(a)}">${cover(a,1)}</button>`).join('')}</div>`;return o}).join('')+(l.length>shown?`<p class="pad"><button id="more" class="hot">Show more (${l.length-shown} left)</button></p>`:'')+'</div>';
 if($('#more'))$('#more').onclick=()=>{shown+=LIMIT;render()};
 if(idx)letters(l)}
function letters(l){if(!['artist','title'].includes(ui.sort)||l.length<10||ui.group&&ui.view!=='crate'||ui.view==='wall')return;const seen=new Map;for(const a of l){let c=norm(a[ui.sort])[0]?.toUpperCase()||'#';if(!/[A-Z]/.test(c))c='#';if(!seen.has(c))seen.set(c,a.id)}
 $('#az').innerHTML=[...seen].map(([c,id])=>`<button data-to="${esc(id)}" aria-label="Jump to ${c}">${c}</button>`).join('')}
$('#az').onclick=e=>{const id=e.target.dataset.to;if(!id)return;if(!$(`main [data-id="${CSS.escape(id)}"]`)){shown=1e9;render()}$(`main [data-id="${CSS.escape(id)}"]`)?.scrollIntoView({block:'center',inline:'center',behavior:'smooth'})};
/* the crate: the sleeve in the middle colours the whole page */
function crate(l){
 const m=$('#main');m.innerHTML=`<section class="crate"><ul tabindex="0" aria-label="Flip through albums">${l.map(a=>`<li><button data-crate="${esc(a.id)}" data-id="${esc(a.id)}" aria-label="${label(a)}">${cover(a,1)}</button></li>`).join('')}</ul><div class="now" aria-live="polite"></div></section>`;
 const ul=m.querySelector('ul'),li=[...ul.children],now=m.querySelector('.now');let at=-1,tick=0;
 // size the sleeves so title, buttons and letters always clear the bottom bar, whatever the screen or text size
 const fit=()=>{const keep=now.innerHTML,az=$('#az'),nav=$('nav'),fixed=getComputedStyle(nav).position==='fixed';ul.style.setProperty('--fit','100px');
  now.style.minHeight='';now.innerHTML='<h2>A<br>B</h2><p>C</p><div class="row"><button class="line">D</button></div>';const text=now.offsetHeight;now.innerHTML=keep;now.style.minHeight=text+'px';
  az.style.display='';const letters=az.innerHTML?az.offsetHeight:0,free=(fixed?nav.getBoundingClientRect().top-10:innerHeight)-(ul.getBoundingClientRect().top+scrollY)-(ul.offsetHeight-li[0].offsetHeight-38)-text,wide=Math.min(innerWidth*.68,520);
  const show=letters&&free-letters>=Math.min(200,wide);if(!show)az.style.display='none';ul.style.setProperty('--fit',Math.max(130,Math.min(wide,free-(show?letters:0)))+'px')};
 const go=i=>li[Math.max(0,Math.min(li.length-1,i))].scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
 function show(i){if(i===at)return;li[at]?.classList.remove('on','over');at=i;const a=l[i];current=a.id;ui.at=a.id;keepUi();li[i].classList.add('on');flood(document.documentElement,wanted(a)?null:a);
  now.innerHTML=`<h2>${esc(a.title)}</h2><p>${esc([a.artist,a.year,FMT[a.format]].filter(Boolean).join(', '))}</p><div class="row"><button class="line" id="prev" aria-label="Previous album">←</button><button class="line" id="crate-flip">Turn over</button><button class="hot" id="crate-open">Open</button><button class="line" id="next" aria-label="Next album">→</button></div>`;
  }
 // one listener on the panel, because measuring in fit() rebuilds its buttons
 now.onclick=e=>{const b=e.target.closest('button')?.id;if(b==='crate-flip')li[at].classList.toggle('over');else if(b==='crate-open')open(l[at].id);else if(b==='prev')go(at-1);else if(b==='next')go(at+1)}
 const place=()=>{tick=0;const w=li[0].offsetWidth,x=ul.scrollLeft/w;li.forEach((e,i)=>{const d=i-x;if(Math.abs(d)<5){const c=Math.max(-1.6,Math.min(1.6,d));e.style.setProperty('--d',c.toFixed(3));e.style.setProperty('--a',Math.abs(c).toFixed(3));e.style.setProperty('--z',Math.round(Math.abs(d)*4))}});show(Math.max(0,Math.min(li.length-1,Math.round(x))))};
 ul.onscroll=()=>{tick||=requestAnimationFrame(place)};ul.onkeydown=e=>{const k={ArrowLeft:-1,ArrowRight:1}[e.key];if(k){e.preventDefault();go(at+k)}};
 ul.onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=li.indexOf(b.parentNode);i===at?open(l[i].id):go(i)};
 letters(l);fit();const start=l.findIndex(a=>a.id===ui.at);ul.scrollLeft=(start<0?Math.min(2,l.length-1):start)*li[0].offsetWidth;place();onScroll=()=>{fit();ul.scrollLeft=at*li[0].offsetWidth;place()}}
$('#main').onclick=e=>{const b=e.target.closest('[data-id]');if(b&&!b.dataset.crate)open(b.dataset.id)};
/* one album */
// From the Home Screen the address stays put: iPhones ask for the camera again whenever it changes.
const ICON=navigator.standalone===true;let iconAt='';
const open=id=>{if(ICON){iconAt=id;route()}else location.hash='album-'+id};
const route=()=>{const id=ICON?iconAt:location.hash.match(/^#album-(.+)$/)?.[1],a=id&&store.get(id),d=$('#album');if(a){album(a);if(!d.open)show(d);d.scrollTop=0}else if(d.open)d.close()};
const shut=()=>{if(ICON)iconAt='';else history.replaceState(null,'',location.pathname+location.search+'#');route();render()};
// Swiping right goes back, like the rest of the iPhone. Up and down still scrolls: the browser takes those drags.
{const d=$('#album');let g=null,moved=false;const rest=()=>{d.style.transition='transform .2s ease-out';d.style.transform=''};
 d.onpointerdown=e=>{moved=false;g=null;if(e.pointerType==='mouse'||!e.isPrimary)return;if(!ICON&&e.clientX<28)return; // Safari has its own swipe at the edge
  g={x:e.clientX,y:e.clientY,t:e.timeStamp,on:false}};
 d.onpointermove=e=>{if(!g||!e.isPrimary)return;const x=e.clientX-g.x,y=e.clientY-g.y;if(!g.on){if(Math.abs(x)<12&&Math.abs(y)<12)return;if(x<Math.abs(y)*1.4){g=null;return}g.on=moved=true;d.setPointerCapture(e.pointerId);d.style.transition='none'}d.style.transform=`translateX(${Math.max(0,x)}px)`};
 d.onpointerup=e=>{if(!g?.on){g=null;return}const x=e.clientX-g.x,fast=x/(e.timeStamp-g.t)>.45&&x>45;g=null;if(x<innerWidth*.3&&!fast)return rest();
  d.style.transition='transform .18s ease-out';d.style.transform='translateX(100%)';setTimeout(()=>{shut();d.style.transition='none';d.style.transform=''},180)};
 d.addEventListener('touchmove',e=>{if(g?.on&&e.cancelable)e.preventDefault()},{passive:false});
 d.onpointercancel=()=>{if(g?.on)rest();g=null};
 d.addEventListener('click',e=>{if(moved){moved=false;e.stopPropagation();e.preventDefault()}},true)}
$('#album').oncancel=e=>{e.preventDefault();shut()};addEventListener('hashchange',route);
let openId='';function album(a){openId=a.id;const d=$('#album');flood(d,a);
 const facts=[['List',a.list==='want'?'Wishlist':''],['Format',FMT[a.format]],['Released',a.year],['Pressed',a.pressed],['Genre',a.genre],['Label',a.label],['Catalog no.',a.catno],['Barcode',a.barcode],['Condition',a.condition],['Where it lives',a.place],['Loaned to',a.loan],['Tags',(a.tags||[]).join(', ')]].filter(f=>f[1]);
 d.innerHTML=`<div class="bar"><button class="line" id="a-close">Close</button><span class="row">${editing?`${a.list==='want'?'<button class="hot" id="a-got">Got it</button>':''}<button class="line" id="a-edit">Edit</button>`:''}</span></div>
 <div class="two"><div><div class="hero"><button id="a-flip" aria-label="Turn over">${cover(a,1)}</button></div><div class="sides">${['front','back'].map(s=>`<button data-side="${s}"><img src="${esc(art(a,s))}" alt=""><span>${has(a,s)||!editing?s==='front'?'Front':'Back':`Add ${s}`}</span></button>`).join('')}</div></div>
 <div><h2>${esc(a.title)}</h2><p class="by">${esc(a.artist)}</p><p class="wiki">${wikiLink(a,lookup.wikiKnown(a))}</p>${a.list==='own'&&!editing?a.rating?`<p class="stars" role="img" aria-label="Rated ${a.rating} of 5">${'★'.repeat(a.rating)+'☆'.repeat(5-a.rating)}</p>`:'':a.list==='own'?`<div class="stars" role="group" aria-label="Rating">${[1,2,3,4,5].map(n=>`<button data-star="${n}" aria-label="${n} of 5" aria-pressed="${a.rating>=n}">${a.rating>=n?'★':'☆'}</button>`).join('')}</div>`:''}
 <dl>${facts.map(f=>`<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>${a.tracks?.length?`<ol>${a.tracks.map((t,i)=>`<li><button data-song="${i}" ><span>${esc(t)}</span><i>${tail(a,t)}</i></button></li>`).join('')}</ol>`:''}${a.notes?`<p>${esc(a.notes)}</p>`:''}</div></div>`;
 const hero=d.querySelector('.hero'),mark=()=>{const back=hero.classList.contains('over')!==ui.backs;d.querySelectorAll('[data-side]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.side==='back')===back))};mark();
 $('#a-flip').onclick=()=>{hero.classList.toggle('over');mark()};d.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{if(editing&&!has(a,b.dataset.side))return form(a);hero.classList.toggle('over',(b.dataset.side==='back')!==ui.backs);mark()});
 checkSongs(a);findArtist(a);$('#a-close').onclick=shut;if($('#a-edit'))$('#a-edit').onclick=()=>form(a);
 if($('#a-got'))$('#a-got').onclick=async()=>{const n={...a,list:'own',added:Date.now()};await store.put(n);album(n);toast('Moved to the collection')};
 d.querySelectorAll('[data-song]').forEach(b=>b.onclick=()=>songPage(a,+b.dataset.song));
 d.querySelectorAll('[data-star]').forEach(b=>b.onclick=async()=>{const v=+b.dataset.star,n={...a,rating:a.rating===v?0:v};await store.put(n);album(n)})}
// The message sits inside whichever screen is on top, and redrawing that screen takes it off the page, so it's held here and never looked up.
const toastBox=$('#toast');let tt;function toast(m,undo){const t=toastBox;t.textContent=m;if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{t.className='';undo()};t.append(b)}($$('dialog').filter(d=>d.open).at(-1)||document.body).append(t);t.className='show';clearTimeout(tt);tt=setTimeout(()=>t.className='',6000)}
/* adding */
const sheet=$('#sheet');let stopCam=null,job=0,leave=null;const camOff=()=>{job++;stopCam?.();stopCam=null};
const closeSheet=()=>{camOff();draft=null;if(toastBox.parentNode===sheet)document.body.append(toastBox);sheet.close()};
// leave() is what Close does on the current page: the form asks first, picking covers goes back to the form
sheet.oncancel=e=>{e.preventDefault();(leave||closeSheet)()};
const page=(title,html,back)=>{camOff();leave=back||closeSheet;sheet.innerHTML=`<div class="head"><h2>${title}</h2><button class="line" id="s-close">Close</button></div>`+html;$('#s-close').onclick=()=>leave();if(!sheet.open)show(sheet);sheet.scrollTop=0};
const blank=()=>({id:'a'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),title:'',artist:'',format:'LP',year:'',pressed:'',genre:'',label:'',catno:'',barcode:'',condition:'',place:'',tags:[],loan:'',notes:'',tracks:[],rating:0,list:ui.list==='want'?'want':'own',added:Date.now()});
const ico=p=>`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5" aria-hidden="true">${p}</svg>`;
function openAdd(){if(!editing)return;page('Add an album',`<div class="ways"><button id="w-scan">${ico('<path d="M10 14v36M19 14v36M30 14v36M40 14v36M54 14v36"/><path d="M24 14v36M47 14v36" stroke-width="3"/>')}<b>Scan the barcode</b><span>Details and both covers fill themselves in</span></button><button id="w-photo">${ico('<path d="M8 19h12l5-8h14l5 8h12v33H8z"/><circle cx="32" cy="34" r="10"/>')}<b>Photograph the sleeve</b><span>Front and back, for records with no barcode</span></button><button id="w-title">${ico('<circle cx="28" cy="28" r="17"/><path d="M40 40l15 15"/>')}<b>Find by title</b><span>Pick the right pressing from a list</span></button><button id="w-hand">${ico('<path d="M12 52l4-14 28-28 10 10-28 28z"/>')}<b>Type it in</b><span>For anything the database has missed</span></button></div>`);
 $('#w-scan').onclick=scanPage;$('#w-photo').onclick=()=>form(blank(),1);$('#w-title').onclick=()=>titlePage();$('#w-hand').onclick=()=>form(blank())}
// says what stopped the camera and how to fix it; the error name helps when someone reports it
const IOS=/iPhone|iPad/.test(navigator.userAgent)||/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1;
const camHelp=n=>({NotAllowedError:PREVIEW?'The live camera is blocked in this preview.':IOS?'<b>The camera is turned off for Flipside.</b> On the iPhone, open Settings, Apps, Safari, Camera and choose Ask. Then swipe Flipside closed, open it again and tap Allow when it asks.':'<b>The camera is turned off for Flipside.</b> Allow it in the browser’s settings for this site, then try again.',
 NotFoundError:'<b>No camera was found on this device.</b>',NotReadableError:'<b>Something else is using the camera.</b> Close other camera apps, then try again.',AbortError:'<b>The camera stopped before it could start.</b> Close Flipside, open it and try again.'}[n]||'<b>The live camera didn’t start.</b> Close Flipside, open it and try again.')+` You can also take a photo of the barcode or type the number.${n?` <small>(${esc(n)})</small>`:''}`;
function scanPage(){page('Scan the barcode',`<div class="cam" hidden><video playsinline muted></video></div><p class="msg" id="scan-msg" role="status">Starting the camera…</p><div class="row"><label class="file line">Use a photo of the barcode<input id="scan-file" type="file" accept="image/*"></label></div><form id="scan-form" class="gap"><label class="w">Or type the number under the bars<input id="scan-num" inputmode="numeric" autocomplete="off"></label><button class="hot w">Look it up</button></form>`);
 const me=job,msg=$('#scan-msg');
 (async()=>{try{if(!navigator.mediaDevices)throw 0;const box=sheet.querySelector('.cam');box.hidden=false;const stop=await scan.live(box.querySelector('video'),c=>{navigator.vibrate?.(60);codeFound(c)});if(me!==job)return stop();stopCam=stop;msg.textContent='Hold the barcode inside the frame.'}catch(e){if(me===job){sheet.querySelector('.cam').hidden=true;msg.innerHTML=camHelp(e?.name)+'<br><button class="hot gap" id="scan-again">Try the camera again</button>';$('#scan-again').onclick=scanPage}}})();
 $('#scan-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;msg.textContent='Reading the photo…';let c=null;try{c=await scan.file(f)}catch{}if(me!==job)return;c?codeFound(c):msg.textContent='No barcode found in that photo. Fill the frame with the bars and avoid glare, or type the number.';e.target.value=''};
 $('#scan-form').onsubmit=e=>{e.preventDefault();const c=scan.good($('#scan-num').value.replace(/\D/g,''));c?codeFound(c):msg.textContent='That number has a digit missing or wrong. It should be 12 or 13 digits.'}}
const strip=c=>String(c||'').replace(/\D/g,'').replace(/^0+/,'');
async function codeFound(code){const own=store.all().find(a=>strip(a.barcode)&&strip(a.barcode)===strip(code));
 if(own)return already(own,()=>results(()=>lookup.barcode(code),{barcode:code}));results(()=>lookup.barcode(code),{barcode:code})}
function already(a,anyway){page(a.list==='own'?'You own this one':'On your wishlist',`<div class="hit" style="border:0"><img src="${esc(art(a,'front'))}" alt=""><span><b>${esc(a.title)}</b>${esc([a.artist,FMT[a.format],a.place].filter(Boolean).join(', '))}</span></div><div class="row gap"><button class="hot" id="own-open">Open it</button><button class="line" id="own-add">Add another copy</button></div>`);$('#own-open').onclick=()=>{closeSheet();open(a.id);route()};$('#own-add').onclick=anyway}
// Finds out which sides of each match have artwork, waiting a few seconds at most so matches with both can go first.
const probe=u=>new Promise(ok=>{if(!u)return ok(false);const i=new Image;i.onload=()=>ok(true);i.onerror=()=>ok(false);i.src=u});
async function sides(l,only){const all=l.map(r=>{r.sees={};return Promise.all((only?[only]:['front','back']).map(async s=>{r.sees[s]=await probe(r.thumbs?.[s])}))});await Promise.race([Promise.all(all),new Promise(r=>setTimeout(r,7000))]);
 const n=r=>(r.sees.back?2:0)+(r.sees.front?1:0);return l.map((r,i)=>[r,i]).sort((a,b)=>n(b[0])-n(a[0])||a[1]-b[1]).map(x=>x[0])}
// cover: a form draft that only wants artwork, for an album already filled in
// side: 'front' or 'back' when only that cover is being replaced
async function results(find,start,cover,side){const back=cover&&(()=>form(cover,0,1)),quit=back||undefined;
 page(side?`Finding a ${side} cover`:cover?'Finding covers':'Looking it up','<p class="msg" role="status" id="r-wait">Checking two album databases…</p>',quit);const me=job;let l,bad;try{l=await find()}catch{bad=1}if(me!==job)return;
 const hand=back||(()=>form({...blank(),...start}));
 if(bad||!l.length){page(bad?'Lookup didn’t work':'No match',`${!cover&&start.barcode?`<p>Barcode ${esc(start.barcode)}</p>`:''}<p class="msg">${bad?PREVIEW?'This preview can’t reach the album database. The version on GitHub is built to.':'Couldn’t reach the album database. Check the connection and try again.':cover?'No other covers were found. Check the spelling of the title and artist, or photograph the sleeve.':'The database doesn’t have it. Photograph the sleeve or try the title.'}</p><div class="row"><button class="hot" id="r-hand">${cover?'Back to the album':'Add it with photos'}</button>${cover?'':'<button class="line" id="r-title">Find by title</button>'}</div>`,quit);$('#r-hand').onclick=hand;if(!cover)$('#r-title').onclick=()=>titlePage(start);return}
 $('#r-wait').textContent=side?`Checking which ones have a ${side} cover…`:'Checking which ones have front and back covers…';l=await sides(l,side);if(me!==job)return;const SHOW=side?[side]:['front','back'];if(side)l=l.filter(r=>r.sees[side]!==false);
 if(!l.length){page('None found',`<p class="msg">No ${side} cover turned up online for this album. You can photograph it instead.</p><button class="hot" id="r-hand">Back to the album</button>`,quit);$('#r-hand').onclick=hand;return}
 const say=r=>r.sees.front&&r.sees.back?'Front and back':r.sees.back?'Back only':r.sees.front?r.sees.back===false?'Front only':'Front, still checking the back':r.sees.front===false&&r.sees.back===false?'No artwork':'Still checking artwork',any=l.some(r=>r.sees.back);
 page(side?`Pick the ${side} cover`:cover?'Pick the covers':'Which one is it?',`${any||side?'':'<p class="msg">None of these showed a back cover. You can photograph it after you pick one.</p>'}`+l.map((r,i)=>`<button class="hit" data-i="${i}"><span class="pair">${SHOW.map(s=>`<span>${r.sees[s]===false?`No ${s}`:`<img src="${esc(r.thumbs[s])}" alt="${s} cover">`}</span>`).join('')}</span><span><b>${esc(r.title)}</b>${esc([r.artist,r.year,r.pressed&&'pressed '+r.pressed,FMT[r.format],r.country,r.label,r.count&&r.count+' tracks'].filter(Boolean).join(', '))}${side?'':`<em>${say(r)}</em>`}</span></button>`).join('')+`<div class="row gap">${!cover&&!any?'<button class="hot" id="r-more">Look for other versions</button>':''}<button class="line" id="r-hand">${cover?'Keep what I have':'None of these'}</button></div>`,quit);
 sheet.querySelectorAll('.pair img').forEach(i=>i.onerror=()=>{i.parentNode.textContent='No '+i.alt.split(' ')[0]});$('#r-hand').onclick=hand;
 if($('#r-more'))$('#r-more').onclick=()=>results(()=>lookup.title(l[0].title.replace(/\s*[([].*$/,''),l[0].artist),start);
 sheet.querySelectorAll('[data-i]').forEach(b=>b.onclick=async()=>{const r=l[b.dataset.i];page('Getting the artwork',`<p class="msg" role="status">Fetching ${cover?'':'tracks and '}the covers…</p>`,quit);const me=job;let f=r;if(!cover)try{f=await lookup.full(r)}catch{}
  const got={},want=s=>r.sees[s]===false?'':f[s]||(r.sees[s]?r.thumbs[s].replace(/-250$/,'-500'):'');await Promise.all(SHOW.map(async s=>{const u=want(s);if(u){const d=await lookup.copy(u);if(d)got['_'+s]=d;else if(d===null)got[s]=u}}));if(me!==job)return;
  if(cover){const a={...cover};if(!SHOW.some(s=>got['_'+s]||got[s])){page('That cover didn’t load','<p class="msg">The artwork site didn’t answer. Try another one, or try again in a minute.</p><button class="hot" id="r-hand">Back to the album</button>',quit);$('#r-hand').onclick=hand;return}for(const s of['front','back'])if(got['_'+s])a['_'+s]=got['_'+s];else if(got[s]){a[s]=got[s];a['_'+s]=''}return form(a,0,1)}
  const a={...blank(),...start,...f,barcode:start.barcode||f.barcode||'',front:'',back:'',...got};for(const k of['thumbs','sees','country','count','apple'])delete a[k];form(a)})}
function titlePage(s={}){page('Find by title','<form id="t-form"><label class="w">Album title<input id="t-title" autocomplete="off"></label><label class="w">Artist<input id="t-artist" autocomplete="off"></label><button class="hot w">Find it</button></form>');
 $('#t-form').onsubmit=e=>{e.preventDefault();const t=$('#t-title').value.trim(),a=$('#t-artist').value.trim();if(t||a)results(()=>lookup.title(t,a),{title:t,artist:a,barcode:s.barcode||''})}}
/* the form, for new albums and edits */
let draft=null;
const FIELDS=['title','artist','year','pressed','genre','label','catno','barcode','condition','rating','place','loan','notes','format','list'];
function form(a,photos,touched){if(!editing)return;const isNew=!store.get(a.id),val=k=>esc(a[k]),opt=(l,v)=>l.map(([k,t])=>`<option value="${esc(k)}"${String(v??'')===String(k)?' selected':''}>${esc(t)}</option>`).join(''),known=k=>[...new Set(store.all().flatMap(x=>x[k]||[]))].sort(),inp=(k,t,c='',o='')=>`<label class="${c}">${t}<input id="f-${k}" value="${val(k)}" autocomplete="off" ${o}></label>`;
 page(isNew?photos?'Photograph the sleeve':'New album':'Edit album',`<form id="f"><div class="shot" data-s="front"></div><div class="shot" data-s="back"></div><button type="button" class="line w" id="f-find">Find covers online</button>${inp('title','Title','w','required')}${inp('artist','Artist','w','required')}
 <label>Format<select id="f-format" required>${opt([...(a.format?[]:[['','Choose…']]),['LP','Record'],['CD','CD']],a.format)}</select></label><label>Goes in<select id="f-list">${opt([['own','Collection'],['want','Wishlist']],a.list)}</select></label>${inp('year','Release year','','inputmode="numeric" maxlength="4"')}${inp('pressed','Pressing year','','inputmode="numeric" maxlength="4"')}${inp('genre','Genre','w','list="l-genre"')}
 <label>Condition<select id="f-condition">${opt([['','Not set'],...CONDS.map(c=>[c,c])],a.condition)}</select></label><label>Rating<select id="f-rating">${opt([[0,'Not rated'],...[1,2,3,4,5].map(n=>[n,n+' of 5'])],a.rating||0)}</select></label>
 ${inp('place','Where it lives','','list="l-place"')}${inp('loan','Loaned to')}<label class="w">Tags, separated by commas<input id="f-tags" value="${esc((a.tags||[]).join(', '))}" autocomplete="off"></label>${inp('label','Record label')}${inp('catno','Catalog no.')}${inp('barcode','Barcode','w','inputmode="numeric"')}
 <label class="w">Tracks, one per line<textarea id="f-tracks" rows="5">${esc((a.tracks||[]).join('\n'))}</textarea></label><label class="w">Notes<textarea id="f-notes" rows="2">${val('notes')}</textarea></label><datalist id="l-genre">${opt(known('genre').map(x=>[x,x]))}</datalist><datalist id="l-place">${opt(known('place').map(x=>[x,x]))}</datalist>${isNew?'':'<button type="button" class="line w" id="f-del">Delete this album</button>'}<div class="save w"><p class="msg" id="f-msg" role="status"></p><div class="row" id="f-sure" hidden><button type="button" class="line" id="f-keep">Keep it</button><button type="button" class="danger" id="f-gone">Delete</button></div><div class="row" id="f-ask" hidden><button type="button" class="line" id="f-drop">Discard</button><button type="button" class="line" id="f-stay">Keep editing</button></div><button class="hot" id="f-save">${isNew?'Save album':'Save changes'}</button></div></form>`,()=>{
  // Close never throws work away without asking
  if(isNew?!(touched||a.title||$('#f-title').value||$('#f-artist').value||pics.front||pics.back):!touched&&sig()===first)return closeSheet();
  sure(false);$('#f-msg').textContent=isNew?'This album isn’t saved yet.':'Your changes aren’t saved yet.';$('#f-ask').hidden=false});
 const pics={front:a._front||'',back:a._back||''};
 const read=()=>{const n={...a};for(const k of FIELDS)n[k]=$('#f-'+k).value.trim();n.year=+n.year||'';n.pressed=+n.pressed||'';n.rating=+n.rating||0;n.tags=$('#f-tags').value.split(',').map(s=>s.trim()).filter(Boolean);n.tracks=$('#f-tracks').value.split('\n').map(s=>s.trim()).filter(Boolean);return n};
 draft=()=>({...read(),_front:pics.front,_back:pics.back});
 const sure=on=>{$('#f-sure').hidden=!on;$('#f-save').hidden=on;$('#f-ask').hidden=true;$('#f-msg').textContent=on?`Delete ${a.title}? It will be removed from every phone.`:''};
 if(!isNew){$('#f-del').onclick=()=>{sure(true);$('#f-keep').focus()};$('#f-keep').onclick=()=>sure(false);
  $('#f-gone').onclick=async()=>{const old=store.get(a.id);if(old)await store.del(a.id);closeSheet();shut();toast(`Deleted ${a.title}`,old&&(async()=>{await store.put(old);render()}))}}
 const sig=()=>JSON.stringify([read(),pics]),first=sig();$('#f-drop').onclick=closeSheet;$('#f-stay').onclick=()=>{$('#f-ask').hidden=true;$('#f-msg').textContent=''};
 const online=side=>{const d=draft();if(!d.title&&!d.artist){$('#f-msg').textContent='Fill in the title or artist first.';return}results(()=>lookup.title(d.title,d.artist),{},d,side)};$('#f-find').onclick=()=>online();
 // the iPhone's own photo menu can't be added to, so this comes first
 const choose=(s,swap,photo)=>{const d=$('#pick');d.innerHTML=`<h2>${swap?'Replace':'Add'} the ${s} cover</h2><button class="hot" id="p-web">Find online</button><button class="line" id="p-photo">Take or choose a photo</button><button id="p-no">Cancel</button>`;d.onclick=e=>{if(e.target===d)d.close()};
  $('#p-no').onclick=()=>d.close();$('#p-web').onclick=()=>{d.close();online(s)};$('#p-photo').onclick=()=>{d.close();photo()};show(d)};
 const shot=s=>{const e=sheet.querySelector(`[data-s=${s}]`),src=pics[s]||(has(a,s)?art(a,s):'');e.innerHTML=(src?`<img src="${esc(src)}" alt="${s} cover">`:`<span class="empty">${s==='front'?'Front':'Back'} cover</span>`)+`<button type="button" class="hot swap" id="f-swap-${s}">${src?'Replace':'Add cover'}</button><input class="off" id="f-${s}" type="file" accept="image/*" tabindex="-1" aria-label="${s} cover photo">`;
  e.querySelector('.swap').onclick=()=>choose(s,!!src,()=>e.querySelector('input').click());
  e.querySelector('input').onchange=async v=>{const f=v.target.files[0];if(!f)return;try{const r=await straighten(f,s+' cover');if(r){pics[s]=r;shot(s)}}catch{$('#f-msg').textContent='That photo couldn’t be opened. Try taking a new one.'}v.target.value=''}};shot('front');shot('back');
 let warned=false;
 $('#f').onsubmit=async e=>{e.preventDefault();const n=read(),b=$('#f-save');
  const twin=store.all().find(x=>x.id!==n.id&&x.list==='own'&&norm(x.title)===norm(n.title)&&norm(x.artist)===norm(n.artist)&&x.format===n.format);
  if(isNew&&twin&&!warned){warned=true;$('#f-msg').textContent=`You already own this on ${twin.format==='CD'?'CD':'record'}. Save again to add another copy.`;$('#f-ask').hidden=true;return}
  b.disabled=true;try{for(const s of['front','back'])if(pics[s])n[s]=await store.addArt(n.id,s,pics[s]);if(pics.front)try{Object.assign(n,await palette(pics.front))}catch{}
   delete n._front;delete n._back;await store.put(n);if(ui.list!=='all')ui.list=n.list;ui.at=n.id;if(isNew){ui.q=$('#q').value='';ui.fmt=''}closeSheet();render();if($('#album').open)album(n);toast(isNew?`Added ${n.title}`:'Saved')}
  catch{b.disabled=false;$('#f-msg').textContent='That didn’t save. The phone may be out of storage. Your entries are still here.'}}}
/* saving and syncing */
const SAY={local:'Saved on this device only.',busy:'Syncing…',ok:'Saved to GitHub.',offline:'Offline. Changes will sync later.',key:'GitHub refused the key.',write:'The key can’t write to the repository.',missing:'The repository wasn’t found.',limit:'GitHub asked us to wait. Retrying soon.',conflict:'Still syncing.',name:'Write the repository as owner/name.',public:'That repository is public. Use a private one.'};
function foot(){const s=store.state,smp=store.all().some(a=>a.sample);$('#foot').innerHTML=`${smp?'<span>These albums are invented samples.</span>'+(editing?'<button id="clr">Clear samples</button>':''):''}<span id="st">${esc(!s.durable?'This browser won’t keep changes.':SAY[s.code]||'')}${s.pending&&s.code!=='local'?` ${s.pending} waiting.`:''}</span>${PREVIEW?'':'<button id="set">Sync settings</button>'}`;
 if($('#clr'))$('#clr').onclick=async()=>{const old=store.all().filter(a=>a.sample);await store.clearSamples();render();toast('Samples cleared',async()=>{for(const a of old)await store.put(a);render()})};if($('#set'))$('#set').onclick=settings}
// on <owner>.github.io the data repository is assumed to be <owner>/flipside-data
const OWNER=location.hostname.match(/^(.+)\.github\.io$/)?.[1]||'',HOME=OWNER&&OWNER+'/flipside-data',KEYURL='https://github.com/settings/personal-access-tokens/new?name=Flipside+phone&description=Lets+Flipside+save+albums&expires_in=none&contents=write'+(OWNER&&'&target_name='+OWNER);
function settings(){page('Sync settings',store.connected()?`<p>Albums and photos are kept in ${esc(store.repo())}.</p><div class="row gap"><button class="hot" id="k-now">Sync now</button><button class="line" id="k-off">Disconnect this device</button></div>`:`<p>Keeps the collection in a private GitHub repository, so it survives a lost phone. It needs an <a href="${KEYURL}" target="_blank" rel="noopener">access key from GitHub</a>.</p><form id="k" class="gap"><label class="w">Repository<input id="k-repo" value="${esc(store.repo()||HOME)}" placeholder="owner/name" autocapitalize="off" autocomplete="off" required></label><label class="w">Access key<input id="k-key" type="password" autocomplete="off" required></label><p class="msg w" id="k-msg" role="status"></p><button class="hot w">Connect</button></form>`);
 if(store.connected()){$('#k-now').onclick=()=>{closeSheet();store.sync()};$('#k-off').onclick=async()=>{await store.disconnect();closeSheet()}}
 else $('#k').onsubmit=async e=>{e.preventDefault();$('#k-msg').textContent='Checking…';try{await store.connect($('#k-repo').value,$('#k-key').value);closeSheet();toast('Connected')}catch(x){$('#k-msg').textContent=SAY[x.code]||'That didn’t work.'}}}
/* controls */
const setMode=on=>{editing=on;lastUse=on?Date.now():0;editStamp(lastUse);showMode();render();foot();if($('#album').open)route()};
$('#mode').onclick=()=>{setMode(!editing);splitYears()};
// any touch or typing counts as use; an open form is never closed, however long it has been left
const using=()=>{if(editing&&Date.now()-lastUse>15e3){lastUse=Date.now();editStamp(lastUse)}},idle=()=>{if(editing&&!document.hidden&&Date.now()-lastUse>HOUR&&!$$('#sheet,#pick,#crop').some(d=>d.open))setMode(false)};
for(const e of['pointerdown','input'])addEventListener(e,()=>{idle();using()},true);document.addEventListener('visibilitychange',idle);setInterval(idle,6e4);
$('#filt').onclick=()=>$('#filt').setAttribute('aria-expanded',$('.tools').classList.toggle('open')),onScroll?.();
$('#q').oninput=e=>{ui.q=e.target.value;shown=LIMIT;render()};
for(const s of['fmt','view'])$('#'+s).onclick=e=>{const b=e.target.closest('button');if(b){ui[s]=b.dataset.v;shown=LIMIT;render()}};
$('#sort').onchange=e=>{ui.sort=e.target.value;render()};$('#group').onchange=e=>{ui.group=e.target.value;render()};
$('#turn').onclick=()=>{ui.backs=!ui.backs;document.body.classList.toggle('backs',ui.backs);$('#turn').setAttribute('aria-pressed',ui.backs);$('#turn').textContent=ui.backs?'Show fronts':'Show backs';keepUi()};
$$('nav [data-list]').forEach(b=>b.onclick=()=>{ui.list=b.dataset.list;render();scrollTo(0,0)});$('#add').onclick=openAdd;$('#home').onclick=()=>{ui.view='crate';ui.list='own';ui.q=$('#q').value='';ui.fmt='';render()};
// a height change is refitted too, except while the keyboard is up
let rw=innerWidth,rt;addEventListener('resize',()=>{if(innerWidth===rw){if(document.activeElement!==$('#q'))onScroll?.();return}rw=innerWidth;clearTimeout(rt);rt=setTimeout(render,120)});
// Albums saved before there were two years hold only one, which for a database match is the pressing year. This moves it across
// and looks up the release year. A year that doesn't match the database was typed in, so it stays as it is.
const tried=new Set;let dating=false;
async function splitYears(){if(!editing||dating||PREVIEW||!navigator.onLine)return;dating=true;let hit=false;const busy=()=>sheet.open||document.hidden;
 try{for(const{id}of store.all().filter(a=>a.mbid&&!('pressed'in a)&&!tried.has(a.id))){if(busy())break;let y;tried.add(id);try{y=await lookup.years(store.get(id))}catch{continue}
  const a=store.get(id);if(!a||'pressed'in a)continue;if(busy()){tried.delete(id);break}
  const n=!a.year||+a.year===y.pressed?y:{pressed:+a.year===y.year?y.pressed:''};await store.put({...a,...n});hit=true}}
 finally{dating=false}if(hit&&!sheet.open){render();if($('#album').open)route()}}
const TAIL={none:'Not found',instrumental:'Instrumental'},tail=(a,t)=>TAIL[lookup.known(t,a.artist)]||'Lyrics';
// Looks for each song's words while the album is open, one at a time, so the list can say which ones are missing
let checking=0;async function checkSongs(a){const me=++checking,d=$('#album');if(PREVIEW||a.sample)return;await null; // the page is filled in just before it opens
 for(const t of a.tracks||[]){if(lookup.known(t,a.artist))continue;if(me!==checking||!d.open||!navigator.onLine)return;
  try{await lookup.lyrics(t,a.artist,a.title)}catch{return}if(me===checking&&d.open)d.querySelectorAll('[data-song]').forEach(b=>b.querySelector('i').textContent=tail(a,a.tracks[b.dataset.song]))}}
// Goes to the album's own page once that is certain, or the artist's when the album has none, and to a Wikipedia search until then
const wikiLink=(a,w)=>w?.url?`<a href="${esc(w.url)}" target="_blank" rel="noopener">About ${w.kind==='album'?'this album':esc(w.name)} on Wikipedia</a>`:`<a href="https://en.wikipedia.org/w/index.php?fulltext=1&search=${encodeURIComponent(`${a.title} ${a.artist} album`)}" target="_blank" rel="noopener">Search Wikipedia for this album</a>`;
async function findArtist(a){if(PREVIEW||a.sample||!a.artist||!navigator.onLine||!$('#album .wiki')||lookup.wikiKnown(a))return;let w;try{w=await lookup.wiki(a)}catch{return}const e=$('#album .wiki');if(e&&$('#album').open&&openId===a.id)e.innerHTML=wikiLink(a,w)}
async function songPage(a,i){const t=a.tracks[i],web='https://www.google.com/search?q='+encodeURIComponent(`${t} ${a.artist} lyrics`),link=`<a class="line" href="${web}" target="_blank" rel="noopener">Search the web</a>`,FROM='<p class="msg">From LRCLIB, which volunteers fill in, so a line may be off.</p>',
 draw=h=>{page(esc(t),`<p class="by">${esc(a.artist)}</p>${h}<div class="row gap">${i?'<button class="line" id="l-prev">Previous song</button>':''}${i<a.tracks.length-1?'<button class="line" id="l-next">Next song</button>':''}</div>`);if(i)$('#l-prev').onclick=()=>songPage(a,i-1);if($('#l-next'))$('#l-next').onclick=()=>songPage(a,i+1);if($('#l-again'))$('#l-again').onclick=()=>songPage(a,i)};
 draw('<p class="msg" role="status">Finding the lyrics…</p>');let me=job,w;const lost=()=>draw(`<p class="msg">Couldn’t reach the lyrics database. Check the connection and try again.</p><div class="row"><button class="hot" id="l-again">Try again</button>${link}</div>`);
 try{w=await lookup.lyrics(t,a.artist,a.title)}catch{if(me===job)lost();return}
 document.querySelectorAll(`#album [data-song="${i}"] i`).forEach(e=>e.textContent=tail(a,t));if(me!==job)return;
 if(w)return draw(w.text?`<div class="words">${esc(w.text)}</div>${FROM}`:`<p class="msg">This one is listed as an instrumental.</p>${link}`);
 draw('<p class="msg" role="status">Not found for this artist. Looking for other versions…</p>');me=job;let l;try{l=await lookup.versions(t,a.artist)}catch{if(me===job)lost();return}if(me!==job)return;
 const list=()=>{draw(l.length?`<p class="msg">Not found for this artist. These artists have a song with the same title. It’s usually the same song, but not always.</p><div class="vers">${l.map((v,n)=>`<button data-v="${n}">${esc(v.artist)}</button>`).join('')}</div>${link}`:`<p class="msg">Not found for this artist or any other.</p>${link}`);
  sheet.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{const v=l[b.dataset.v];draw(`<p class="msg">These are the lyrics from the version by <b>${esc(v.artist)}</b>.</p><div class="words">${esc(v.text)}</div>${FROM}<button class="line" id="l-vers">Other versions</button>`);$('#l-vers').onclick=list})};list()}
const boot=async data=>{document.fonts?.ready.then(()=>onScroll?.());await store.start(()=>{render();if($('#album').open&&!sheet.open)route()},s=>{foot();if(s.code==='ok')splitYears()});render();route();splitYears();if(data?.draft)form(data.draft)};
window.claude?.hot?.snapshot?.(()=>({draft:draft?.()||null}));
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data);
if(!PREVIEW&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
