// Album lookup, with no key needed. MusicBrainz knows the exact pressing and the Cover Art Archive has front and back
// artwork, but both are often too busy to answer. Apple's catalog is quick and reliable, with front covers only.
// Both are asked at once, and Apple's answer stands in when MusicBrainz doesn't reply.
{
const MB='https://musicbrainz.org/ws/2/',CAA='https://coverartarchive.org/release/';
let last=0;
async function get(path,tries=5){
 const wait=last+1100-Date.now();if(wait>0)await new Promise(r=>setTimeout(r,wait)); // MusicBrainz asks for at most one request a second
 last=Date.now();const c=new AbortController,t=setTimeout(()=>c.abort(),12000);
 try{const r=await fetch(MB+path+'&fmt=json',{signal:c.signal});if(!r.ok)throw Object.assign(Error('lookup '+r.status),{final:r.status<500&&r.status!==429});return await r.json()}
 catch(e){if(e.final||tries<2||!navigator.onLine)throw e}finally{clearTimeout(t)}
 await new Promise(r=>setTimeout(r,1500));return get(path,tries-1); // the free service is often busy, so try again
}
const who=r=>(r['artist-credit']||[]).map(a=>(a.name||a.artist?.name||'')+(a.joinphrase||'')).join('');
const kind=r=>/cd/i.test((r.media||[]).map(m=>m.format).join())?'CD':/vinyl/i.test((r.media||[]).map(m=>m.format).join())?'LP':'';
const yr=d=>+(d||'').slice(0,4)||'';
// A match's date is when that copy was pressed. The year the album first came out is kept apart, and stays blank when nobody knows it.
const lite=r=>({mbid:r.id,title:r.title,artist:who(r),year:'',pressed:yr(r.date),format:kind(r),country:r.country||'',barcode:r.barcode||'',label:r['label-info']?.[0]?.label?.name||'',catno:r['label-info']?.[0]?.['catalog-number']||'',thumbs:{front:CAA+r.id+'/front-250',back:CAA+r.id+'/back-250'}});
const APPLE='https://itunes.apple.com/';
async function apple(path){const c=new AbortController,t=setTimeout(()=>c.abort(),12000);try{const r=await fetch(APPLE+path+'&country=US',{signal:c.signal});if(!r.ok)throw Error('apple '+r.status);return(await r.json()).results||[]}finally{clearTimeout(t)}}
const songs=(l,id)=>l.filter(x=>x.wrapperType==='track'&&x.kind==='song'&&x.collectionId===id).sort((a,b)=>a.discNumber-b.discNumber||a.trackNumber-b.trackNumber).map(x=>x.trackName);
const fromApple=l=>l.filter(x=>x.wrapperType==='collection').map(x=>({apple:x.collectionId,title:x.collectionName,artist:x.artistName,year:+(x.releaseDate||'').slice(0,4)||'',format:'',genre:x.primaryGenreName||'',label:'',catno:'',country:'',count:x.trackCount,thumbs:{front:(x.artworkUrl100||'').replace('100x100bb','250x250bb'),back:''},front:(x.artworkUrl100||'').replace(/\/100x100bb\.\w+$/,'/1000x1000bb.jpg'),back:'',tracks:songs(l,x.collectionId)})).sort((a,b)=>a.count-b.count).slice(0,8);
// Waits for both, but gives MusicBrainz only a few seconds more once Apple has found something.
async function both(mb,ap){let m=null,a=null;const pm=mb.then(r=>m=r,()=>{}),pa=ap.then(r=>a=r,()=>{});await pa;
 await(a?.length?Promise.race([pm,new Promise(r=>setTimeout(r,6000))]):pm);if(!m&&!a)throw Error('lookup');return[...(m||[]),...(a||[])]}
const q=s=>'"'+s.replace(/["\\]/g,' ')+'"';
// Copies a cover so it can be saved with the album; null if the archive can't be reached.
async function copy(u,tries=2){const c=new AbortController,t=setTimeout(()=>c.abort(),25000);try{const x=await fetch(u,{signal:c.signal});if(x.status===404)return'';if(!x.ok)throw 0;const b=await x.blob();
  return await new Promise((ok,no)=>{const o=URL.createObjectURL(b),i=new Image;i.onload=()=>{const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);URL.revokeObjectURL(o);ok(c.toDataURL('image/jpeg',.86))};i.onerror=no;i.src=o})}
 catch{return tries>1?copy(u,tries-1):null}finally{clearTimeout(t)}}
// The year an album first came out: from its MusicBrainz release group, or Apple's date for the same title and artist.
const plain=s=>String(s||'').toLowerCase().replace(/\s[([].*$/,'').replace(/^the /,'').replace(/[^\p{L}\p{N}]/gu,'');
async function first(r,title,artist){const y=yr(r?.['release-group']?.['first-release-date']);if(y)return y;const p=yr(r?.date),l=fromApple(await apple('search?entity=album&limit=10&term='+encodeURIComponent((title+' '+artist).trim()))).filter(x=>x.year&&(!p||x.year<=p)&&plain(x.title)===plain(title)&&plain(x.artist)===plain(artist)).map(x=>x.year);return l.length?Math.min(...l):''}
// Song words come from LRCLIB, a free database that volunteers fill in. They are shown, never saved with the collection.
const words=new Map;
const name=x=>String(x.trackName||'').split('\x1f')[0],bare=s=>s.replace(/\s+[([].*$|\s+-\s+.*$/,'').trim();
async function lrc(o,tries=2){const c=new AbortController,h=setTimeout(()=>c.abort(),12000);let r;
 try{r=await fetch('https://lrclib.net/api/search?'+new URLSearchParams(o),{signal:c.signal});if(r.ok)return await r.json()}catch(e){if(tries<2)throw e}finally{clearTimeout(h)}
 if(tries<2)throw Error('lyrics');await new Promise(ok=>setTimeout(ok,1200));return lrc(o,tries-1)}
// What was found for each song, so that opening an album again doesn't ask again. A song that wasn't there is asked for again after a month.
const MONTH=2592e6,KEY='disc-lyrics';let seen={};try{seen=JSON.parse(localStorage[KEY]||'{}')}catch{}
const note=(k,v)=>{seen[k]=[v,Date.now()];try{localStorage[KEY]=JSON.stringify(seen)}catch{}},key=(song,artist)=>plain(song)+'|'+plain(artist);
const known=(song,artist)=>{const e=seen[key(song,artist)];return e&&(e[0]!=='none'||Date.now()-e[1]<MONTH)?e[0]:''};
async function lyrics(song,artist,album){const k=[song,artist,album].join('|');if(words.has(k))return words.get(k);
 const mine=plain(artist),near=x=>{const a=plain(x.artistName);return a&&mine&&(a.includes(mine)||mine.includes(a))},short=bare(song),ask=t=>lrc({track_name:t,artist_name:artist});
 const pick=l=>l.filter(x=>near(x)&&(x.plainLyrics||x.instrumental)&&plain(bare(name(x)))===plain(short)).map((x,i)=>[(plain(name(x))===plain(song)?1:0)+(plain(x.albumName)===plain(album)?2:0)+(x.plainLyrics?4:0),i,x]).sort((a,b)=>b[0]-a[0]||a[1]-b[1])[0]?.[2];
 let x=pick(await ask(song));if(!x&&short&&short!==song)x=pick(await ask(short));
 const out=x?{text:x.plainLyrics||'',instrumental:!x.plainLyrics}:null;words.set(k,out);note(key(song,artist),!out?'none':out.text?'words':'instrumental');return out}
// The same title by other artists, the one with the most entries first. It can still be a different song that shares the title.
async function versions(song,artist){const m=new Map,mine=plain(artist);for(const x of await lrc({track_name:bare(song)||song})){
  if(!x.plainLyrics||plain(bare(name(x)))!==plain(bare(song))||plain(x.artistName)===mine||/^various/i.test(x.artistName))continue;
  const k=x.artistName.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').filter(w=>w!=='the'&&w!=='and').sort().join(' '),v=m.get(k);if(v)v.n++;else m.set(k,{artist:x.artistName,text:x.plainLyrics,n:1})}
 return[...m.values()].sort((a,b)=>b.n-a.n).slice(0,4)}
// The album's own Wikipedia page, or the artist's when the album has none. MusicBrainz says exactly which album and artist this is, and Wikidata
// knows which page goes with each, so nothing is guessed from a title that other albums may share. '' means there is no sure answer, and it throws when a database can't be reached.
const WIKI='disc-wiki2',wikis=()=>{try{return JSON.parse(localStorage[WIKI]||'{}')}catch{return{}}};
const alike=(a,b)=>{const words=s=>String(s||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').split(/[^\p{L}\p{N}]+/u).filter(w=>w&&!['the','and','his','her'].includes(w)),x=words(a),y=words(b);return x.length>0&&y.length>0&&(x.every(w=>y.includes(w))||y.every(w=>x.includes(w)))};
const wikiKnown=a=>{const e=wikis()[a.id];return e&&e.artist===a.artist&&e.title===a.title&&(e.kind==='album'||Date.now()-e.t<MONTH)?e:null};
const wikidata=async(q,again=true)=>{const c=new AbortController,h=setTimeout(()=>c.abort(),12000);try{const r=await fetch('https://www.wikidata.org/w/api.php?'+new URLSearchParams({format:'json',origin:'*',...q}),{signal:c.signal});if(r.status===429&&again){clearTimeout(h);await new Promise(ok=>setTimeout(ok,Math.min(30,+r.headers.get('retry-after')||10)*1000));return await wikidata(q,false)}if(!r.ok)throw Error('wikidata '+r.status);const j=await r.json();if(j.error)throw Error('wikidata');return j}
 // when it's busy the refusal can arrive as a plain failure, so that gets one more try too
 catch(e){if(!again||!navigator.onLine||e.name!=='TypeError')throw e;await new Promise(ok=>setTimeout(ok,8000));return await wikidata(q,false)}finally{clearTimeout(h)}};
// The English page for the Wikidata entry holding this MusicBrainz id: P436 is an album, P434 an artist
async function wikiPage(prop,id){const l=id?((await wikidata({action:'query',list:'search',srsearch:`haswbstatement:${prop}=${id}`,srlimit:2})).query?.search||[]).map(x=>x.title):[];if(!l.length)return'';
 const e=(await wikidata({action:'wbgetentities',ids:l.join('|'),props:'sitelinks/urls',sitefilter:'enwiki'})).entities||{};return l.map(i=>e[i]?.sitelinks?.enwiki?.url||'').find(u=>/^https:\/\/en\.wikipedia\.org\/wiki\//.test(u))||''}
async function wiki(a){const had=wikiKnown(a);if(had)return had;
 const r=a.mbid?await get('release/'+encodeURIComponent(a.mbid)+'?inc=artist-credits+release-groups',3)
  :((await get('release/?limit=10&query='+encodeURIComponent('release:'+q(a.title)+' AND artist:'+q(a.artist)),3)).releases||[]).find(r=>plain(r.title)===plain(a.title)&&alike(who(r),a.artist));
 const credit=r?.['artist-credit']?.[0],one=credit?.artist,out={artist:a.artist,title:a.title,name:'',url:'',kind:'',t:Date.now()};
 if(one?.id&&alike(credit.name||one.name,a.artist)){let url=alike(r.title,a.title)?await wikiPage('P436',r['release-group']?.id):'';
  if(url)Object.assign(out,{name:a.title,url,kind:'album'});else if(!/^various/i.test(one.name)&&(url=await wikiPage('P434',one.id)))Object.assign(out,{name:one.name,url,kind:'artist'})}
 try{localStorage[WIKI]=JSON.stringify({...wikis(),[a.id]:out})}catch{}return out}
window.lookup={copy,wiki,wikiKnown,lyrics,known,versions,
 // for albums saved before the two years were kept apart
 async years(a){const r=await get('release/'+encodeURIComponent(a.mbid)+'?inc=release-groups',2);return{pressed:yr(r.date),year:await first(r,a.title,a.artist)}},
 // the same code may be stored as 12 digits (UPC) or 13 with a leading zero (EAN)
 async barcode(c){return both(this.mbBarcode(c),apple('lookup?entity=song&upc='+c).then(l=>l.length||c.length!==13||c[0]!=='0'?l:apple('lookup?entity=song&upc='+c.slice(1))).then(fromApple))},
 async title(t,a){return both(this.mbTitle(t,a),apple('search?entity=album&limit=10&term='+encodeURIComponent((t+' '+a).trim())).then(fromApple))},
 async mbBarcode(c){const b=c.replace(/^0+/,''),all=[...new Set([c,b,b.padStart(12,'0'),b.padStart(13,'0')])];
  return((await get('release/?limit=12&query='+encodeURIComponent(all.map(x=>'barcode:'+x).join(' OR ')))).releases||[]).map(lite)},
 async mbTitle(title,artist){return((await get('release/?limit=20&query='+encodeURIComponent([title&&'release:'+q(title),artist&&'artist:'+q(artist)].filter(Boolean).join(' AND ')))).releases||[]).map(lite)},
 async full(a){
  if(a.apple)return a.tracks.length?a:{...a,tracks:songs(await apple('lookup?entity=song&id='+a.apple),a.apple)};
  const guess={...a,tracks:[],front:CAA+a.mbid+'/front-500',back:CAA+a.mbid+'/back-500'};let r;try{r=await get('release/'+encodeURIComponent(a.mbid)+'?inc=recordings+labels+artist-credits+genres+release-groups')}catch{return{...guess,year:await first({date:String(a.pressed||'')},a.title,a.artist).catch(()=>'')}} // the covers may still answer when the details don't
 
  const g=[...(r.genres||[]),...(r['release-group']?.genres||[])].sort((x,y)=>y.count-x.count)[0]?.name||'';
  return{...a,...lite(r),year:await first(r,r.title,who(r)).catch(()=>''),format:kind(r)||a.format,genre:g&&g[0].toUpperCase()+g.slice(1),tracks:(r.media||[]).flatMap(m=>(m.tracks||[]).map(t=>t.title)),
   front:r['cover-art-archive']?.front?CAA+r.id+'/front-500':'',back:r['cover-art-archive']?.back?CAA+r.id+'/back-500':''}}
};
}
