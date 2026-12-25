// Cache only public, same-origin application files. No searches, images from providers or streams.
const version='lintv-shell-v17';
const paths=['./','index.html','style.css','player.css','site.js','player.js','feed.js','catalog.js','search.js','app.webmanifest','icons/linema.svg?linema2','icons/sun.svg?linema2','icons/180.png?linema2','icons/192.png?linema2','icons/512.png?linema2','icons/maskable.png','icons/scene0.webp','icons/scene1.webp','icons/scene2.webp','vendor/hls.light.min.js'];
paths.push('profile.css','profile.js');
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
  await c.addAll(core.map(p=>new Request(new URL(p,self.registration.scope),{cache:updating?'reload':'default'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('lintv-shell-')&&k!==version)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin)return;
  if(e.request.mode==='navigate'){
    url.search='';
    if(url.href===new URL('index.html',self.registration.scope).href)url.href=self.registration.scope;
  }
  if(!allowed.has(url.href))return;
  e.respondWith((async()=>{
    const c=await caches.open(version);
    const local=await c.match(url.href);
    if(local)return local;
    const response=await fetch(url.href);
    if(response.ok)try{await c.put(url.href,response.clone())}catch{}
    return response;
  })());
});
