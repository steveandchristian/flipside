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
const lite=r=>({mbid:r.id,title:r.title,artist:who(r),year:+(r.date||'').slice(0,4)||'',format:kind(r),country:r.country||'',barcode:r.barcode||'',label:r['label-info']?.[0]?.label?.name||'',catno:r['label-info']?.[0]?.['catalog-number']||'',thumbs:{front:CAA+r.id+'/front-250',back:CAA+r.id+'/back-250'}});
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
window.lookup={copy,
 // the same code may be stored as 12 digits (UPC) or 13 with a leading zero (EAN)
 async barcode(c){return both(this.mbBarcode(c),apple('lookup?entity=song&upc='+c).then(l=>l.length||c.length!==13||c[0]!=='0'?l:apple('lookup?entity=song&upc='+c.slice(1))).then(fromApple))},
 async title(t,a){return both(this.mbTitle(t,a),apple('search?entity=album&limit=10&term='+encodeURIComponent((t+' '+a).trim())).then(fromApple))},
 async mbBarcode(c){const b=c.replace(/^0+/,''),all=[...new Set([c,b,b.padStart(12,'0'),b.padStart(13,'0')])];
  return((await get('release/?limit=12&query='+encodeURIComponent(all.map(x=>'barcode:'+x).join(' OR ')))).releases||[]).map(lite)},
 async mbTitle(title,artist){return((await get('release/?limit=20&query='+encodeURIComponent([title&&'release:'+q(title),artist&&'artist:'+q(artist)].filter(Boolean).join(' AND ')))).releases||[]).map(lite)},
 async full(a){
  if(a.apple)return a.tracks.length?a:{...a,tracks:songs(await apple('lookup?entity=song&id='+a.apple),a.apple)};
  const guess={...a,tracks:[],front:CAA+a.mbid+'/front-500',back:CAA+a.mbid+'/back-500'};let r;try{r=await get('release/'+encodeURIComponent(a.mbid)+'?inc=recordings+labels+artist-credits+genres+release-groups')}catch{return guess} // the covers may still answer when the details don't
 
  const g=[...(r.genres||[]),...(r['release-group']?.genres||[])].sort((x,y)=>y.count-x.count)[0]?.name||'';
  return{...a,...lite(r),format:kind(r)||a.format,genre:g&&g[0].toUpperCase()+g.slice(1),tracks:(r.media||[]).flatMap(m=>(m.tracks||[]).map(t=>t.title)),
   front:r['cover-art-archive']?.front?CAA+r.id+'/front-500':'',back:r['cover-art-archive']?.back?CAA+r.id+'/back-500':''}}
};
}
