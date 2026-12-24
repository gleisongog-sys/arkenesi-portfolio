import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dirs=fs.readdirSync(path.join(root,'apps')).filter(d=>fs.existsSync(path.join(root,'apps',d,'licenca.js')));
const read=(dir,name)=>fs.readFileSync(path.join(root,'apps',dir,name),'utf8');
const memory=()=>{const data=new Map();return {data,getItem:k=>data.get(String(k))??null,setItem:(k,v)=>data.set(String(k),String(v)),removeItem:k=>data.delete(String(k))};};
const locationFor=(base,page='index.html')=>new URL('https://example.invalid'+base+page);
function instance(dir,base,local,session,page='index.html'){
  const location=locationFor(base,page);const document={currentScript:{src:'https://example.invalid'+base+'storage-scope.js'},addEventListener(){}};
  const ctx={URL,location,document,localStorage:local,sessionStorage:session};ctx.window=ctx;
  vm.createContext(ctx);vm.runInContext(read(dir,'storage-scope.js'),ctx);return ctx;
}
test('28 installations and each page load a local scope helper before storage or app logic',()=>{
  assert.equal(dirs.length,28);
  let pages=0;
  for(const dir of dirs){
    for(const file of fs.readdirSync(path.join(root,'apps',dir))){
      if(file.endsWith('.html')){
        const s=read(dir,file);const idx=s.indexOf('<script src="storage-scope.js"></script>');
        assert.ok(idx>=0,dir+'/'+file);
        assert.ok(s.indexOf('<script')===idx,dir+'/'+file);pages++;
        if(file==='index.html')assert.ok(s.indexOf('src="licenca.js"')>s.indexOf('<body'),dir);
      }
      if(/\.(js|html)$/.test(file)&&file!=='storage-scope.js'){
        const s=read(dir,file);
        assert.doesNotMatch(s,/\b(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem|clear)\s*\(/,dir+'/'+file);
        assert.doesNotMatch(s,/\be\.key\s*===\s*LojaDB\./,dir+'/'+file);
        if(file.endsWith('.js'))new vm.Script(s,{filename:dir+'/'+file});
      }
    }
  }
  assert.equal(pages,45);
});
test('scoped demo reset never touches old unscoped records, other demos or paid copies; page pairs share exact scope',()=>{
  const local=memory(),session=memory();
  for(const dir of dirs){
    const keys=JSON.parse(read(dir,'licenca.js').match(/var LIC_CHAVES = (\[.*?\]);/)[1]);
    const demo=instance(dir,'/apps/'+dir+'/',local,session);
    const clientA=instance(dir,'/c/0000000000000001/',local,session);
    const clientB=instance(dir,'/c/0000000000000002/',local,session,'index.html?x=1');
    const other=instance(dir,'/apps/other/',local,session);
    for(const k of keys){
      local.setItem(k,'legacy');demo.ArkStorage.local.setItem(k,'demo');
      clientA.ArkStorage.local.setItem(k,'clientA');clientB.ArkStorage.local.setItem(k,'clientB');
      other.ArkStorage.local.setItem(k,'other');
    }
    clientA.ArkStorage.local.setItem('arkenesi_licenca_test','key-A');
    clientB.ArkStorage.local.setItem('arkenesi_licenca_test','key-B');
    clientA.ArkStorage.session.setItem('login','A');clientB.ArkStorage.session.setItem('login','B');
    vm.runInContext(read(dir,'licenca.js'),demo);
    const sub=instance(dir,'/c/0000000000000001/',local,session,'publico.html');
    for(const k of keys){
      assert.equal(demo.ArkStorage.local.getItem(k),null);
      assert.equal(sub.ArkStorage.local.getItem(k),'clientA');
      assert.equal(clientB.ArkStorage.local.getItem(k),'clientB');
      assert.equal(other.ArkStorage.local.getItem(k),'other');
      assert.equal(local.getItem(k),'legacy');
      demo.ArkStorage.local.setItem(k,'new demo');
    }
    vm.runInContext(read(dir,'licenca.js'),demo);
    for(const k of keys)assert.equal(demo.ArkStorage.local.getItem(k),'new demo');
    assert.equal(sub.ArkStorage.local.getItem('arkenesi_licenca_test'),'key-A');
    assert.equal(clientB.ArkStorage.local.getItem('arkenesi_licenca_test'),'key-B');
    assert.equal(sub.ArkStorage.session.getItem('login'),'A');
    assert.equal(clientB.ArkStorage.session.getItem('login'),'B');
  }
});
test('all workers precache existing assets, never delete unrelated caches or intercept other installation requests',async()=>{
  for(const dir of dirs){
    const scope='https://example.invalid/apps/'+dir+'/';
    const prefix='arkenesi:sw:v2:'+encodeURIComponent('/apps/'+dir+'/')+':';
    const names=[prefix+'old','legacy-cache','arkenesi:sw:v2:%2Fc%2Fother%2F:isolation-1'];
    const deleted=[],handlers={},opened=[],assets=[];
    const cache={addAll:async files=>assets.push(...files),match:async()=>null,put:async()=>{}};
    const caches={open:async name=>{opened.push(name);return cache;},keys:async()=>names,delete:async name=>deleted.push(name)};
    const self={registration:{scope},skipWaiting:async()=>{},clients:{claim:async()=>{}},addEventListener:(n,fn)=>handlers[n]=fn};
    const ctx={URL,self,caches,fetch:async()=>({ok:true,clone(){return this;}})};
    vm.runInNewContext(read(dir,'sw.js'),ctx);
    const run=async(name)=>{let done;handlers[name]({waitUntil:p=>{done=p;}});await done;};
    await run('install');await run('activate');
    assert.ok(assets.includes('./storage-scope.js'));assert.ok(assets.every(f=>fs.existsSync(path.join(root,'apps',dir,f))),dir);
    assert.deepEqual(deleted,[prefix+'old']);assert.ok(opened.every(n=>n.startsWith(prefix)));
    let reply;const call=(url,method='GET')=>{reply=undefined;handlers.fetch({request:{url,method,mode:'navigate'},respondWith:p=>{reply=p;}});return reply;};
    assert.equal(call('https://example.invalid/c/other/index.html'),undefined);
    assert.equal(call('https://external.invalid/index.html'),undefined);
    assert.equal(call(scope+'index.html','POST'),undefined);
    assert.ok((await call(scope+'index.html')).ok);
  }
});
