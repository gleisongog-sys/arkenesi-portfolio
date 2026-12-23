const CACHE='acompanhamento-gestacional-v6';
const ARQUIVOS=['./','./index.html','./style.css','./app.js','./licenca.js','./loja.js','./gestante.html','./gestante.js','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARQUIVOS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const url=new URL(e.request.url);
  if(url.origin!==self.location.origin) return;
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const res=await fetch(e.request,{cache:'no-store'});
      if(res&&res.ok){
        await cache.put(e.request,res.clone());
        return res;
      }
      const guardado=await cache.match(e.request,{ignoreSearch:true});
      return guardado||res;
    }catch(err){
      const guardado=await cache.match(e.request,{ignoreSearch:true});
      if(guardado) return guardado;
      if(e.request.mode==='navigate'){
        const inicio=await cache.match('./index.html');
        if(inicio) return inicio;
      }
      throw err;
    }
  })());
});
