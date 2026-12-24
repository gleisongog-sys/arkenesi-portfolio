/* Arkenesi • cache de uma única instalação. Não tocar caches legados
   compartilhados ou caches pertencentes a outros escopos. */
const SCOPE=new URL(self.registration.scope);
const CACHE_PREFIX='arkenesi:sw:v2:'+encodeURIComponent(SCOPE.pathname)+':';
const CACHE=CACHE_PREFIX+'clean-start-2';
const ARQUIVOS=['./','./index.html','./style.css','./app.js','./licenca.js','./storage-scope.js','./loja.js','./cardapio-publico.html','./publico.js','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARQUIVOS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const res=await fetch(e.request,{cache:'no-store'});
      if(res&&res.ok){
        try{await cache.put(e.request,res.clone());}catch(_){/* quota não impede uso online */}
        return res;
      }
      return (await cache.match(e.request,{ignoreSearch:true}))||res;
    }catch(err){
      const guardado=await cache.match(e.request,{ignoreSearch:true});
      if(guardado)return guardado;
      if(e.request.mode==='navigate'&&(url.pathname===SCOPE.pathname||url.pathname===SCOPE.pathname+'index.html')){
        const inicio=await cache.match('./index.html');
        if(inicio)return inicio;
      }
      throw err;
    }
  })());
});
