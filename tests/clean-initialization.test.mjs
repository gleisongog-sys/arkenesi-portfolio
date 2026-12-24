import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dirs=fs.readdirSync(path.join(root,'apps')).filter(d=>fs.existsSync(path.join(root,'apps',d,'licenca.js')));
const read=(d,f)=>fs.readFileSync(path.join(root,'apps',d,f),'utf8');
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
function mount(d,route,local=mem()){
  const location=new URL('https://example.invalid'+route+'index.html');
  const document={currentScript:{src:new URL('storage-scope.js',location).href},addEventListener(){}};
  const ctx={URL,location,document,localStorage:local,sessionStorage:mem()}; ctx.window=ctx; vm.createContext(ctx);
  vm.runInContext(read(d,'storage-scope.js'),ctx);
  if(d.startsWith('financeiro')){
    const source=read(d,'app.js');const end=source.indexOf('function toast(');assert.ok(end>0);
    const deslocar=source.match(/^function deslocarMes\(.*$/m);assert.ok(deslocar);
    vm.runInContext(source.slice(0,end)+'\n'+deslocar[0],ctx);
  } else vm.runInContext(read(d,'loja.js'),ctx);
  const run=s=>vm.runInContext(s,ctx);
  const primary=d.startsWith('financeiro')?'load();db':d==='meu-peso'?'LojaDB.carregar()':d.startsWith('agenda-')||d.startsWith('catalogo-')||d.startsWith('caixa-')?'LojaDB.getAdminDb()':'LojaDB.getDb()';
  const keys=JSON.parse(read(d,'licenca.js').match(/var LIC_CHAVES = (\[.*?\]);/)[1]);
  return {ctx,run,keys,read:()=>JSON.parse(JSON.stringify(run(primary))),raw:k=>ctx.ArkStorage.local.getItem(k),write:(k,o)=>ctx.ArkStorage.local.setItem(k,JSON.stringify(o))};
}
const rules=d=>d.startsWith('agenda-')?{empty:['services','pros','clients','appointments','caixa','fechamentos'],sample:'clients'}:
d.startsWith('catalogo-')?{empty:['items','orders'],sample:'items'}:
d.startsWith('caixa-')?{empty:['products','sales','cash','suppliers','clients','purchases','payables','receivables'],sample:'products'}:
d.startsWith('financeiro')?{empty:['lancamentos','contas','metas','orcamentos'],sample:'lancamentos'}:
d==='acompanhamento-bebe'?{empty:['bebes','consultas','marcos'],sample:'bebes'}:
d==='acompanhamento-gestacional'?{empty:['gestantes','consultas','marcos'],sample:'gestantes'}:
d.startsWith('acompanhamento')?{empty:['people','records','goals'],sample:'people'}:
d==='meu-bebe'?{empty:['medidas','consultas','registros','momentos'],sample:'registros'}:
d==='meu-pre-natal'?{empty:['consultas','ultrassons','orientacoes','exames','contracoes'],sample:'consultas'}:
{empty:['pesos','medidas','conquistasVistas'],sample:'pesos'};

test('all 28 miniapps keep demo examples but paid installations initialize without fictitious records',()=>{
  assert.equal(dirs.length,28);
  for(const d of dirs){
    const demo=mount(d,'/apps/'+d+'/');
    const client=mount(d,'/c/1234567890abcdef/');
    assert.equal(demo.ctx.ArkStorage.isDemo,true);
    assert.equal(client.ctx.ArkStorage.isDemo,false);
    const r=rules(d), a=demo.read(), b=client.read();
    assert.ok(a[r.sample].length>0,d);
    for(const k of r.empty)assert.deepEqual(b[k],[],d+' '+k);
    if(d.startsWith('catalogo-')){assert.equal(b.biz.whatsapp,'');assert.equal(b.biz.taxa,0);assert.deepEqual(b.cart,{});}
    if(d.startsWith('acompanhamento')&&b.metrics)assert.ok(b.metrics.length>0,d+' templates');
    if(d==='meu-bebe'||d==='meu-pre-natal'){assert.equal(b.perfil[d==='meu-bebe'?'nascimento':'dum'],'');assert.ok(b.marcos.length>0);assert.ok(b.marcos.every(m=>!m.feito&&!m.dataFeito));}
    if(d==='meu-peso'){assert.equal(b.perfil.pesoInicial,null);assert.equal(b.perfil.meta,null);assert.deepEqual(b.habitos,{});assert.deepEqual(b.cardapio,{});assert.ok(client.run('LojaDB.conquistas(LojaDB.carregar()).every(c=>!c.ok)'));assert.equal(client.run('LojaDB.progresso(LojaDB.carregar()).perdido'),null);}
  }
});
test('public state never seeds orders or appointments after a real first product or service is created',()=>{
  for(const d of dirs.filter(d=>d.startsWith('agenda-')||d.startsWith('catalogo-'))){
    const scope='/c/1234567890abcdef/', local=mem(), c=mount(d,scope,local);
    const db=c.read();
    if(d.startsWith('agenda-')){db.services.push({id:'s1',nome:'Serviço QA',dur:30,preco:10});db.pros.push({id:'p1',nome:'Profissional QA'});}
    else db.items.push({id:'i1',nome:'Produto QA',categoria:'Teste',preco:10,disponivel:true});
    c.write(c.keys[0],db);assert.equal(c.raw(c.keys[1]),null);
    const p=mount(d,scope,local), state=JSON.parse(JSON.stringify(p.run('LojaDB.getLoja()')));
    if(d.startsWith('agenda-'))assert.deepEqual(state.solicitacoes,[]);
    else {assert.deepEqual(state.pedidos,[]);assert.deepEqual(state.clientes,[]);assert.equal(state.seq,0);}
    assert.throws(()=>p.run('LojaDB.resetLoja()'),/indisponível/);
  }
});
test('existing paid records persist and malformed JSON never silently gets overwritten',()=>{
  for(const d of dirs){
    const local=mem(),scope='/c/1234567890abcdef/';
    let c=mount(d,scope,local);const db=c.read();if(db.biz)db.biz.nome='Empresa QA';else db.perfil.nome='Empresa QA';c.write(c.keys[0],db);
    c=mount(d,scope,local);const restored=c.read();
    assert.equal(restored.biz?.nome??restored.perfil.nome,'Empresa QA',d);
    c.ctx.ArkStorage.local.setItem(c.keys[0],'{malformed');
    c=mount(d,scope,local);
    assert.throws(()=>c.read(),/não puderam ser lidos/,d);
    assert.equal(c.raw(c.keys[0]),'{malformed',d);
  }
});
test('unknown directory is never considered a demonstration and client demo reset is blocked',()=>{
  for(const d of dirs){
    const c=mount(d,'/other/'+d+'/');assert.equal(c.ctx.ArkStorage.isDemo,false);const db=c.read();
    for(const k of rules(d).empty)assert.deepEqual(db[k],[],d);
    if(d.startsWith('caixa-'))assert.throws(()=>c.run('LojaDB.restaurarDemonstracao()'),/indisponível/);
  }
});

