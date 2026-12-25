// Cache only public, same-origin application files. No searches, images from providers or streams.
const version='lintv-shell-v1';
const paths=['./','index.html','style.css','site.js','feed.js','app.webmanifest','icons/180.png','icons/192.png','icons/512.png','icons/scene0.webp','icons/scene1.webp','icons/scene2.webp','vendor/hls.light.min.js'];
const allowed=new Set(paths.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(paths))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('lintv-shell-')&&k!==version)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin)return;
  if(e.request.mode==='navigate')url.search='';
  if(!allowed.has(url.href))return;
  e.respondWith((async()=>{
    const c=await caches.open(version);
    try{const r=await fetch(url.href,{cache:'no-cache'});if(r.ok){await c.put(url.href,r.clone());return r}return (await c.match(url.href))||r}
    catch{return (await c.match(url.href))||Response.error()}
  })());
});
