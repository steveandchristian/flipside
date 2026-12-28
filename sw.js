// Opens the app without a connection. Tries the network first so updates arrive on the next launch.
const C='flipside-1',FILES=['./','index.html','app.css','samples.js','store.js','lookup.js','photo.js','app.js','lib/quagga.min.js','manifest.webmanifest','icon-180.png?2','icon-192.png?2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('flipside-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin&&!/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return;
 e.respondWith((async()=>{const c=await caches.open(C);try{const s=new AbortController,t=setTimeout(()=>s.abort(),4000),r=await fetch(e.request,u.origin===location.origin?{cache:'no-cache',signal:s.signal}:{signal:s.signal});clearTimeout(t);if(r.ok)c.put(e.request,r.clone());return r}catch{return await c.match(e.request,{ignoreSearch:true})||Response.error()}})())});
