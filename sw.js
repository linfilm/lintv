// Cache only public, same-origin application files. No searches, images from providers or streams.
const version='lintv-shell-v29';
const decoder=new URL('vendor/hls.light.min.js',self.registration.scope).href;
// Carry only an identical decoder across shell updates. A miss loads normally on demand.
async function keepDecoder(cache){
  try{
    const prior=await caches.match(decoder);
    if(!prior?.ok)return;
    const digest=await crypto.subtle.digest('SHA-256',await prior.clone().arrayBuffer());
    const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    if(hex==='f7e2119b620b9e46b765e9fb85c4ef8a6295b07cf29b87907425103d76518a7f')await cache.put(decoder,prior);
  }catch{}
}
const paths=['./','index.html','style.css','player.css','site.js','player.js','feed.js','catalog.js','search.js','app.webmanifest','icons/linema.svg?linema2','icons/sun.svg?linema2','icons/180.png?linema2','icons/192.png?linema2','icons/512.png?linema2','icons/maskable.png','icons/scene0.webp','icons/scene1.webp','icons/scene2.webp','vendor/hls.light.min.js'];
paths.push('profile.css','profile.js','line-test.js');
paths.push('icons/joy-of-life-2.webp','icons/nirvana-in-fire.webp','icons/blossoms-shanghai.webp');
paths.push('install.html','install.js','install.css','icons/install-qr.png');
const allowed=new Set(paths.map(p=>new URL(p,self.registration.scope).href));
// GitHub Pages serves atomic releases. Bump version when changing any shell file.
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(version);
  const updating=!!self.registration.active;
  // Later slides and secondary artwork are stored the first time they are used.
  const core=paths.filter(p=>p!=='index.html'&&!p.includes('vendor/')&&
    (!p.endsWith('.webp')||p==='icons/joy-of-life-2.webp'));
  await Promise.all([
    c.addAll(core.map(p=>new Request(new URL(p,self.registration.scope),{cache:updating?'reload':'default'}))),
    updating&&keepDecoder(c)
  ]);
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('lintv-shell-')&&k!==version)await caches.delete(k);
  await self.clients.claim();
})()));
// Recover the first uncontrolled load from the browser's HTTP cache. Share any
// in-flight request with a reload, even if the browser has disabled HTTP caching.
let filling;
async function playerResponse(cache){
  const hit=await cache.match(decoder);
  if(hit)return hit;
  if(!filling){
    filling=(async()=>{
      const response=await fetch(decoder,{cache:'force-cache'});
      if(response.ok)await cache.put(decoder,response.clone()).catch(()=>{});
      return response;
    })().finally(()=>{filling=null});
  }
  return (await filling).clone();
}
self.addEventListener('message',e=>{
  if(e.data==='keep-player')e.waitUntil(caches.open(version).then(playerResponse).catch(()=>{}));
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin)return;
  if(e.request.mode==='navigate'){
    url.search='';
    if(url.href===new URL('index.html',self.registration.scope).href)url.href=self.registration.scope;
  }
  if(!allowed.has(url.href))return;
  if(url.href===decoder){
    e.respondWith(caches.open(version).then(playerResponse));
    return;
  }
  const result=(async()=>{
    const c=await caches.open(version);
    const local=await c.match(url.href);
    if(local)return {response:local};
    const response=await fetch(url.href);
    const stored=response.ok?c.put(url.href,response.clone()).catch(()=>{}):null;
    return {response,stored};
  })();
  e.respondWith(result.then(r=>r.response));
  e.waitUntil(result.then(r=>r.stored));
});
